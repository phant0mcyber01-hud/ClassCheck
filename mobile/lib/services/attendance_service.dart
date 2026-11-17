import 'dart:async';
import 'dart:io';

import 'package:geolocator/geolocator.dart';
import 'package:local_auth/local_auth.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import '../models.dart';

/// Ошибка с текстом, готовым для показа пользователю.
class AppException implements Exception {
  final String message;
  AppException(this.message);
  @override
  String toString() => message;
}

/// Результат замера GPS.
class LocationFix {
  final double lat;
  final double lng;
  final double accuracy;
  final bool isMocked;
  LocationFix(this.lat, this.lng, this.accuracy, this.isMocked);
}

class AttendanceService {
  AttendanceService._();
  static final instance = AttendanceService._();

  final _client = Supabase.instance.client;
  final _auth = LocalAuthentication();

  // ---------------------------------------------------------------- профиль

  Future<School> loadSchool() async {
    final uid = _client.auth.currentUser!.id;
    try {
      final user = await _client.from('users').select('school_id, is_active').eq('id', uid).single();
      if (user['is_active'] != true || user['school_id'] == null) {
        throw AppException('Учётная запись не привязана к школе или деактивирована');
      }
      final school = await _client.from('schools').select().eq('id', user['school_id']).single();
      return School.fromJson(school);
    } on SocketException {
      throw AppException('Отсутствует подключение к сети');
    } on PostgrestException catch (e) {
      throw AppException('Ошибка загрузки данных: ${e.message}');
    }
  }

  Future<TodayState> loadToday() async {
    try {
      final res = await _client.rpc('get_my_today');
      final rows = res as List;
      return TodayState.fromJson(rows.isEmpty ? null : rows.first as Map<String, dynamic>);
    } on SocketException {
      throw AppException('Отсутствует подключение к сети');
    } on PostgrestException catch (e) {
      throw AppException('Ошибка загрузки данных: ${e.message}');
    }
  }

  // ------------------------------------------------------------ геолокация

  Future<void> _ensureLocationPermission() async {
    if (!await Geolocator.isLocationServiceEnabled()) {
      throw AppException('Включите геолокацию (GPS) на устройстве');
    }
    var perm = await Geolocator.checkPermission();
    if (perm == LocationPermission.denied) {
      perm = await Geolocator.requestPermission();
    }
    if (perm == LocationPermission.denied) {
      throw AppException('Нет разрешения на доступ к геолокации');
    }
    if (perm == LocationPermission.deniedForever) {
      throw AppException('Доступ к геолокации запрещён. Разрешите его в настройках приложения');
    }
  }

  /// До 3 замеров за ~5 секунд с высокой точностью (п. 4.3.1 ТЗ).
  /// Возвращает замер с лучшей точностью. Если ЛЮБОЙ замер фиктивный — isMocked = true.
  Future<LocationFix> measureLocation() async {
    await _ensureLocationPermission();

    final fixes = <Position>[];
    final deadline = DateTime.now().add(const Duration(seconds: 5));
    while (fixes.length < 3 && DateTime.now().isBefore(deadline)) {
      try {
        final remaining = deadline.difference(DateTime.now());
        final pos = await Geolocator.getCurrentPosition(
          locationSettings: AndroidSettings(accuracy: LocationAccuracy.best, forceLocationManager: false),
        ).timeout(remaining > const Duration(seconds: 2) ? remaining : const Duration(seconds: 2));
        fixes.add(pos);
      } on TimeoutException {
        break;
      }
      if (fixes.length < 3) await Future<void>.delayed(const Duration(milliseconds: 800));
    }
    if (fixes.isEmpty) {
      throw AppException('Не удалось определить местоположение. Выйдите ближе к окну и повторите');
    }

    final mocked = fixes.any((p) => p.isMocked);
    fixes.sort((a, b) => a.accuracy.compareTo(b.accuracy));
    final best = fixes.first;
    return LocationFix(best.latitude, best.longitude, best.accuracy, mocked);
  }

  double distanceTo(LocationFix fix, School school) =>
      Geolocator.distanceBetween(fix.lat, fix.lng, school.latitude, school.longitude);

  // -------------------------------------------------------------- биометрия

  /// Только биометрия, без PIN/пароля экрана блокировки (п. 3.2.2 ТЗ).
  Future<void> authenticateBiometric(String reason) async {
    final supported = await _auth.isDeviceSupported();
    final available = await _auth.getAvailableBiometrics();
    if (!supported || available.isEmpty) {
      throw AppException('На устройстве не настроена биометрия (отпечаток / Face ID). Настройте её в системных настройках');
    }
    final ok = await _auth.authenticate(
      localizedReason: reason,
      options: const AuthenticationOptions(biometricOnly: true, stickyAuth: true, useErrorDialogs: true),
    );
    if (!ok) throw AppException('Биометрическая проверка не пройдена');
  }

  // ---------------------------------------------------------------- отметка

  /// Отправка на сервер — только после успешной биометрии (п. 3.2.3 ТЗ).
  /// Время фиксируется на сервере.
  Future<void> submit({required String eventType, required LocationFix fix}) async {
    try {
      await _client.rpc('register_attendance', params: {
        'p_event_type': eventType,
        'p_lat': fix.lat,
        'p_lng': fix.lng,
        'p_is_mocked': fix.isMocked,
      });
    } on SocketException {
      throw AppException('Отметка невозможна: отсутствует подключение к сети');
    } on PostgrestException catch (e) {
      throw AppException(_serverMessage(e.message));
    } on AppException {
      rethrow;
    } catch (_) {
      // Прочие сетевые сбои (ClientException и т.п.)
      throw AppException('Отметка невозможна: отсутствует подключение к сети');
    }
  }

  String _serverMessage(String m) {
    if (m.contains('MOCK_LOCATION')) return 'Обнаружена подмена GPS. Отметка заблокирована';
    if (m.contains('OUT_OF_ZONE')) {
      final d = RegExp(r'OUT_OF_ZONE:(\d+)').firstMatch(m)?.group(1);
      return 'Вы вне территории школы${d != null ? ' (дистанция $d м)' : ''}';
    }
    if (m.contains('ALREADY_CHECKED_IN')) return 'Приход уже отмечен';
    if (m.contains('NOT_CHECKED_IN')) return 'Сначала отметьте приход';
    if (m.contains('USER_INACTIVE')) return 'Учётная запись деактивирована';
    if (m.contains('SCHOOL_NOT_SET')) return 'Учётная запись не привязана к школе';
    if (m.contains('INVALID_COORDS')) return 'Некорректные координаты. Повторите замер';
    return 'Ошибка сервера: $m';
  }

  // ---------------------------------------------------------------- история

  /// Записи за месяц (месяц задаётся любым днём внутри него), новые сверху.
  Future<List<AttendanceEntry>> loadMonth(DateTime month) async {
    final from = DateTime(month.year, month.month, 1);
    final to = DateTime(month.year, month.month + 1, 1);
    try {
      final rows = await _client
          .from('attendance_logs')
          .select('id, event_type, server_timestamp, distance_to_school, is_manual, edit_reason')
          .eq('user_id', _client.auth.currentUser!.id)
          .eq('is_annulled', false)
          .gte('server_timestamp', from.toUtc().toIso8601String())
          .lt('server_timestamp', to.toUtc().toIso8601String())
          .order('server_timestamp', ascending: false);
      return (rows as List).map((e) => AttendanceEntry.fromJson(e as Map<String, dynamic>)).toList();
    } on SocketException {
      throw AppException('Отсутствует подключение к сети');
    } on PostgrestException catch (e) {
      throw AppException('Ошибка загрузки истории: ${e.message}');
    }
  }
}
