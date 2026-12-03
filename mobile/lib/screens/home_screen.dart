import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import '../models.dart';
import '../services/attendance_service.dart';
import '../widgets/update_banner.dart';
import 'history_screen.dart';

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

enum _Phase { loading, ready, error }

class _HomeScreenState extends State<HomeScreen> with WidgetsBindingObserver {
  final _svc = AttendanceService.instance;

  _Phase _phase = _Phase.loading;
  String? _fatalError;
  School? _school;
  TodayState _today = TodayState();

  bool _locating = false;
  LocationFix? _fix;
  double? _distance;
  String? _locationError;
  bool _submitting = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _init();
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed && _phase == _Phase.ready) _refreshLocation();
  }

  Future<void> _init() async {
    setState(() => _phase = _Phase.loading);
    try {
      final school = await _svc.loadSchool();
      final today = await _svc.loadToday();
      if (!mounted) return;
      setState(() {
        _school = school;
        _today = today;
        _phase = _Phase.ready;
      });
      _refreshLocation();
    } on AppException catch (e) {
      if (!mounted) return;
      setState(() {
        _fatalError = e.message;
        _phase = _Phase.error;
      });
    } catch (e) {
      await _svc.logTelemetry('error', 'mobile.init_unexpected', e.toString());
      if (!mounted) return;
      setState(() {
        _fatalError = 'Непредвиденная ошибка запуска приложения';
        _phase = _Phase.error;
      });
    }
  }

  /// Замер при открытии главного экрана (п. 3.1.2 ТЗ).
  Future<void> _refreshLocation() async {
    if (_locating || _school == null) return;
    setState(() {
      _locating = true;
      _locationError = null;
    });
    try {
      final fix = await _svc.measureLocation();
      if (!mounted) return;
      setState(() {
        _fix = fix;
        _distance = _svc.distanceTo(fix, _school!);
      });
    } on AppException catch (e) {
      if (!mounted) return;
      setState(() {
        _fix = null;
        _distance = null;
        _locationError = e.message;
      });
    } catch (e) {
      await _svc.logTelemetry('error', 'mobile.location_unexpected', e.toString());
      if (!mounted) return;
      setState(() {
        _fix = null;
        _distance = null;
        _locationError = 'Ошибка определения местоположения';
      });
    } finally {
      if (mounted) setState(() => _locating = false);
    }
  }

  bool get _inZone {
    if (_distance == null || _school == null) return false;
    return _school!.hasPolygon ? _distance! <= 0 : _distance! <= _school!.radiusMeters;
  }
  bool get _mocked => _fix?.isMocked ?? false;
  bool get _canAct => _inZone && !_mocked && !_locating && !_submitting;

  Future<void> _mark(String eventType) async {
    final isIn = eventType == 'check_in';
    setState(() => _submitting = true);
    try {
      // 1) свежий замер перед отметкой
      final fix = await _svc.measureLocation();
      final dist = _svc.distanceTo(fix, _school!);
      if (mounted) {
        setState(() {
          _fix = fix;
          _distance = dist;
        });
      }
      if (fix.isMocked) throw AppException('Обнаружена подмена GPS. Отметка заблокирована');
      if (!_inZone) {
        throw AppException(
          _school!.hasPolygon
              ? 'Вы вне контура школы (дистанция ${dist.round()} м)'
              : 'Вы вне территории школы (дистанция ${dist.round()} м)',
        );
      }

      // 2) биометрия (отпечаток / лицо / пароль)
      await _svc.authenticateBiometric(isIn ? 'Подтвердите приход на работу' : 'Подтвердите уход с работы');

      // 3) отправка на сервер, время ставит сервер
      await _svc.submit(eventType: eventType, fix: fix);

      final today = await _svc.loadToday();
      if (!mounted) return;
      setState(() => _today = today);
      _snack(isIn ? 'Приход отмечен' : 'Уход отмечен');
    } on AppException catch (e) {
      _snack(e.message, error: true);
    } catch (e) {
      await _svc.logTelemetry('error', 'mobile.mark_unexpected', e.toString(), {'event_type': eventType});
      _snack('Произошла ошибка при отметке. Попробуйте ещё раз', error: true);
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  void _snack(String msg, {bool error = false}) {
    if (!mounted) return;
    final scheme = Theme.of(context).colorScheme;
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(SnackBar(
        content: Text(msg),
        backgroundColor: error ? scheme.error : null,
      ));
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Text(_school?.name ?? 'Школьный Табель'),
        actions: [
          IconButton(
            tooltip: 'История',
            icon: const Icon(Icons.history),
            onPressed: _phase == _Phase.ready
                ? () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => const HistoryScreen()))
                : null,
          ),
          IconButton(
            tooltip: 'Выйти',
            icon: const Icon(Icons.logout),
            onPressed: () => Supabase.instance.client.auth.signOut(),
          ),
        ],
      ),
      body: switch (_phase) {
        _Phase.loading => const Center(child: CircularProgressIndicator()),
        _Phase.error => _buildError(),
        _Phase.ready => _buildReady(),
      },
    );
  }

  Widget _buildError() => Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            Text(_fatalError ?? 'Ошибка', textAlign: TextAlign.center),
            const SizedBox(height: 16),
            FilledButton(onPressed: _init, child: const Text('Повторить')),
          ]),
        ),
      );

  Widget _buildReady() {
    final scheme = Theme.of(context).colorScheme;
    final timeFmt = DateFormat('HH:mm');

    final (Color color, IconData icon, String text) = () {
      if (_locating && _fix == null) return (scheme.outline, Icons.gps_not_fixed, 'Определяем местоположение…');
      if (_locationError != null) return (scheme.error, Icons.location_off, _locationError!);
      if (_mocked) {
        return (scheme.error, Icons.gpp_bad, 'Обнаружена подмена GPS. Отметка заблокирована');
      }
      if (_distance == null) return (scheme.outline, Icons.gps_not_fixed, 'Местоположение неизвестно');
      final d = _distance!.round();
      return _inZone
          ? (Colors.green.shade700, Icons.check_circle,
              _school!.hasPolygon ? 'Вы на территории школы (внутри контура)' : 'Вы находитесь в школе (дистанция $d м)')
          : (scheme.error, Icons.cancel,
              _school!.hasPolygon ? 'Вы вне контура школы (дистанция $d м)' : 'Вы вне территории школы (дистанция $d м)');
    }();

    final isInside = _today.isInside;

    return RefreshIndicator(
      onRefresh: () async {
        final today = await _svc.loadToday().catchError((_) => _today);
        if (mounted) setState(() => _today = today);
        await _refreshLocation();
      },
      child: ListView(
        padding: const EdgeInsets.all(20),
        children: [
          const UpdateBanner(),
          Card(
            color: color.withValues(alpha: 0.1),
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Row(children: [
                Icon(icon, color: color, size: 32),
                const SizedBox(width: 12),
                Expanded(child: Text(text, style: TextStyle(color: color, fontSize: 16, fontWeight: FontWeight.w600))),
                IconButton(
                  tooltip: 'Обновить',
                  onPressed: _locating ? null : _refreshLocation,
                  icon: _locating
                      ? const SizedBox(height: 20, width: 20, child: CircularProgressIndicator(strokeWidth: 2))
                      : const Icon(Icons.refresh),
                ),
              ]),
            ),
          ),
          const SizedBox(height: 16),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text('Сегодня', style: Theme.of(context).textTheme.titleMedium),
                const SizedBox(height: 8),
                Text(_today.lastEvent == null
                    ? 'Отметок пока нет'
                    : isInside
                        ? 'На работе с ${timeFmt.format(_today.firstIn ?? _today.lastTimestamp!)}'
                        : 'Смена завершена в ${timeFmt.format(_today.lastTimestamp!)}'),
              ]),
            ),
          ),
          const SizedBox(height: 24),
          SizedBox(
            height: 64,
            child: FilledButton.icon(
              onPressed: _canAct && !isInside ? () => _mark('check_in') : null,
              icon: const Icon(Icons.login),
              label: const Text('Пришел на работу', style: TextStyle(fontSize: 18)),
            ),
          ),
          const SizedBox(height: 12),
          SizedBox(
            height: 64,
            child: FilledButton.tonalIcon(
              onPressed: _canAct && isInside ? () => _mark('check_out') : null,
              icon: const Icon(Icons.logout),
              label: const Text('Ушел с работы', style: TextStyle(fontSize: 18)),
            ),
          ),
          if (_submitting) ...[
            const SizedBox(height: 16),
            const Center(child: CircularProgressIndicator()),
          ],
          const SizedBox(height: 24),
          Text(
            'Время отметки фиксируется сервером. Для подтверждения используется отпечаток пальца, распознавание лица (Face ID) или пароль устройства.',
            textAlign: TextAlign.center,
            style: Theme.of(context).textTheme.bodySmall,
          ),
        ],
      ),
    );
  }
}
