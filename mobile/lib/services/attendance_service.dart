import 'dart:async';
import 'dart:io';
import 'dart:math' as math;

import 'package:flutter/services.dart';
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

  // -------------------------------------------------------------- телеметрия

  static const _sensitiveKeys = {
    'lat',
    'lng',
    'latitude',
    'longitude',
    'client_lat',
    'client_lng',
    'password',
    'passwd',
    'secret',
    'token',
    'access_token',
    'refresh_token',
    'apikey',
    'authorization',
  };

  Map<String, dynamic> _sanitizeMeta(Map<String, dynamic>? meta) {
    if (meta == null || meta.isEmpty) return <String, dynamic>{};
    final clean = <String, dynamic>{};
    meta.forEach((key, value) {
      if (_sensitiveKeys.contains(key.toLowerCase())) return;
      if (value is Map<String, dynamic>) {
        clean[key] = _sanitizeMeta(value);
      } else {
        clean[key] = value;
      }
    });
    return clean;
  }

  Future<void> logTelemetry(
    String level,
    String event,
    String message, [
    Map<String, dynamic>? meta,
  ]) async {
    try {
      if (_client.auth.currentSession == null) return;
      final platform = Platform.isIOS
          ? 'iPhone (iOS)'
          : Platform.isAndroid
              ? 'Android (Flutter)'
              : Platform.operatingSystem;
      await _client.rpc('log_telemetry', params: {
        'p_level': level,
        'p_event_name': event,
        'p_message': message,
        'p_platform': platform,
        'p_device_info': '${Platform.operatingSystem} ${Platform.operatingSystemVersion}',
        'p_route': 'mobile',
        'p_metadata': _sanitizeMeta(meta),
      });
    } catch (_) {
      // Телеметрия не должна блокировать работу приложения
    }
  }

  // ---------------------------------------------------------------- профиль

  Future<School> loadSchool() async {
    final uid = _client.auth.currentUser!.id;
    try {
      final user = await _client.from('users').select('school_id, is_active').eq('id', uid).single();
      if (user['is_active'] != true || user['school_id'] == null) {
        await logTelemetry('warn', 'mobile.access_denied', 'Учётная запись не привязана к школе или деактивирована');
        throw AppException('Учётная запись не привязана к школе или деактивирована');
      }
      final school = await _client.from('schools').select().eq('id', user['school_id']).single();
      final parsed = School.fromJson(school);
      await logTelemetry('info', 'mobile.app_open', 'Открытие мобильного приложения', {'school': parsed.name});
      return parsed;
    } on SocketException {
      throw AppException('Отсутствует подключение к сети');
    } on PostgrestException catch (e) {
      await logTelemetry('error', 'mobile.load_school_error', e.message);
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
          locationSettings: const LocationSettings(accuracy: LocationAccuracy.best),
        ).timeout(remaining > const Duration(seconds: 2) ? remaining : const Duration(seconds: 2));
        fixes.add(pos);
      } on TimeoutException {
        break;
      }
      if (fixes.length < 3) await Future<void>.delayed(const Duration(milliseconds: 800));
    }
    if (fixes.isEmpty) {
      await logTelemetry('warn', 'mobile.gps_empty', 'Не удалось определить местоположение (таймаут GPS)');
      throw AppException('Не удалось определить местоположение. Выйдите ближе к окну и повторите');
    }

    final mocked = fixes.any((p) => p.isMocked);
    if (mocked) {
      await logTelemetry('warn', 'mobile.gps_mocked', 'Обнаружена подмена GPS (isMocked = true)');
    }
    fixes.sort((a, b) => a.accuracy.compareTo(b.accuracy));
    final best = fixes.first;
    return LocationFix(best.latitude, best.longitude, best.accuracy, mocked);
  }

  bool isPointInPolygon(double lat, double lng, List<List<double>> poly) {
    if (poly.length < 3) return false;
    var inside = false;
    for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      final latI = poly[i][0];
      final lngI = poly[i][1];
      final latJ = poly[j][0];
      final lngJ = poly[j][1];
      final intersect = (latI > lat) != (latJ > lat) &&
          lng < (lngJ - lngI) * (lat - latI) / ((latJ - latI) == 0 ? 1e-12 : (latJ - latI)) + lngI;
      if (intersect) inside = !inside;
    }
    return inside;
  }

  double distanceToPolygonMeters(double lat, double lng, List<List<double>> poly) {
    if (poly.length < 3) return double.infinity;
    if (isPointInPolygon(lat, lng, poly)) return 0.0;

    final kx = 111320.0 * math.cos(lat * math.pi / 180.0);
    const ky = 110540.0;
    var minDist = double.infinity;

    for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      final ax = (poly[j][1] - lng) * kx;
      final ay = (poly[j][0] - lat) * ky;
      final bx = (poly[i][1] - lng) * kx;
      final by = (poly[i][0] - lat) * ky;

      final dx = bx - ax;
      final dy = by - ay;
      final segLenSq = dx * dx + dy * dy;
      final double dist;
      if (segLenSq == 0) {
        dist = math.sqrt(ax * ax + ay * ay);
      } else {
        final t = (-(ax * dx + ay * dy) / segLenSq).clamp(0.0, 1.0);
        final px = ax + t * dx;
        final py = ay + t * dy;
        dist = math.sqrt(px * px + py * py);
      }
      if (dist < minDist) minDist = dist;
    }
    return minDist;
  }

  double distanceTo(LocationFix fix, School school) {
    if (school.hasPolygon) {
      return distanceToPolygonMeters(fix.lat, fix.lng, school.geofencePolygon!);
    }
    return Geolocator.distanceBetween(fix.lat, fix.lng, school.latitude, school.longitude);
  }

  bool isInsideZone(LocationFix fix, School school) {
    final dist = distanceTo(fix, school);
    return school.hasPolygon ? dist <= 0 : dist <= school.radiusMeters;
  }

  // -------------------------------------------------------------- биометрия

  /// Биометрия (отпечаток, распознавание лица, Face ID) или пароль устройства.
  Future<void> authenticateBiometric(String reason) async {
    try {
      final supported = await _auth.isDeviceSupported();
      final canBio = await _auth.canCheckBiometrics;
      if (!supported && !canBio) {
        await logTelemetry('warn', 'mobile.biometric_unavailable', 'Не настроена защита экрана на устройстве');
        throw AppException(
            'На устройстве не настроена защита экрана (отпечаток, лицо или пароль). Настройте её в системных настройках');
      }
      final available = await _auth.getAvailableBiometrics();
      final ok = await _auth.authenticate(
        localizedReason: reason,
        options: const AuthenticationOptions(biometricOnly: false, stickyAuth: true, useErrorDialogs: true),
      );
      if (!ok) {
        await logTelemetry('warn', 'mobile.biometric_cancelled', 'Проверка личности не пройдена', {
          'available': available.map((b) => b.name).toList(),
        });
        throw AppException('Проверка личности не пройдена');
      }
      await logTelemetry('action', 'mobile.biometric_ok', 'Личность подтверждена', {
        'available': available.map((b) => b.name).toList(),
      });
    } on PlatformException catch (e) {
      await logTelemetry('warn', 'mobile.biometric_platform_error', e.message ?? e.code, {'code': e.code});
      final code = e.code.toLowerCase();
      if (code.contains('lockedout') || code.contains('locked_out')) {
        throw AppException('Слишком много попыток. Разблокируйте телефон паролем и повторите');
      }
      if (code.contains('notavailable') || code.contains('notenrolled') || code.contains('passcodenotset')) {
        throw AppException(
            'На устройстве не настроена биометрия или пароль экрана. Включите их в настройках телефона');
      }
      throw AppException('Ошибка проверки биометрии: ${e.message ?? e.code}');
    }
  }

  // ---------------------------------------------------------------- отметка

  /// Отправка на сервер — только после успешной проверки личности.
  /// Время фиксируется на сервере.
  Future<void> submit({required String eventType, required LocationFix fix}) async {
    try {
      await _client.rpc('register_attendance', params: {
        'p_event_type': eventType,
        'p_lat': fix.lat,
        'p_lng': fix.lng,
        'p_is_mocked': fix.isMocked,
      });
      await logTelemetry('action', 'mobile.attendance_$eventType', 'Отметка отправлена на сервер', {
        'accuracy': fix.accuracy,
        'is_mocked': fix.isMocked,
      });
    } on SocketException {
      throw AppException('Отметка невозможна: отсутствует подключение к сети');
    } on PostgrestException catch (e) {
      await logTelemetry('error', 'mobile.submit_rpc_error', e.message, {'event_type': eventType});
      throw AppException(_serverMessage(e.message));
    } on AppException {
      rethrow;
    } catch (e) {
      await logTelemetry('error', 'mobile.submit_network_error', e.toString(), {'event_type': eventType});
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
    if (m.contains('BIOMETRIC_DEVICE_BOUND')) {
      return 'К вашему аккаунту привязан веб-ключ WebAuthn. Отмечайтесь через браузер (Safari / Chrome) или попросите завуча сбросить привязку';
    }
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
