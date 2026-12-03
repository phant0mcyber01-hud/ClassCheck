import 'package:flutter/material.dart';

import '../config.dart';
import '../services/update_service.dart';

class UpdateBanner extends StatefulWidget {
  const UpdateBanner({super.key});

  @override
  State<UpdateBanner> createState() => _UpdateBannerState();
}

class _UpdateBannerState extends State<UpdateBanner> {
  AppUpdateInfo? _update;
  bool _dismissed = false;

  @override
  void initState() {
    super.initState();
    _check();
  }

  Future<void> _check() async {
    final info = await UpdateService.instance.checkForUpdate();
    if (!mounted || info == null) return;
    setState(() => _update = info);
    if (info.mandatory) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) _showMandatoryDialog(info);
      });
    }
  }

  Future<void> _download(AppUpdateInfo info) async {
    final ok = await UpdateService.instance.openDownloadUrl(info.apkUrl);
    if (!ok && mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Откройте в браузере: ${info.apkUrl}')),
      );
    }
  }

  void _showMandatoryDialog(AppUpdateInfo info) {
    showDialog<void>(
      context: context,
      barrierDismissible: false,
      builder: (ctx) => PopScope(
        canPop: false,
        child: AlertDialog(
          title: Text('Нужно обновить до v${info.version}'),
          content: Text(
            info.notes.isNotEmpty
                ? info.notes
                : 'Вышла новая версия ClassCheck (текущая: v${AppConfig.appVersion}). Пожалуйста, скачайте обновлённый APK.',
          ),
          actions: [
            FilledButton.icon(
              onPressed: () => _download(info),
              icon: const Icon(Icons.system_update),
              label: const Text('Скачать обновление'),
            ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final info = _update;
    if (info == null || (_dismissed && !info.mandatory)) return const SizedBox.shrink();

    return Card(
      color: const Color(0xFFFFFBEB),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(12),
        side: const BorderSide(color: Color(0xFFF59E0B)),
      ),
      margin: const EdgeInsets.only(bottom: 16),
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                const Icon(Icons.system_update, color: Color(0xFFB45309)),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    'Доступно обновление v${info.version} (у вас v${AppConfig.appVersion})',
                    style: const TextStyle(fontWeight: FontWeight.w700, color: Color(0xFF78350F)),
                  ),
                ),
                if (!info.mandatory)
                  IconButton(
                    icon: const Icon(Icons.close, size: 18, color: Color(0xFF92400E)),
                    onPressed: () => setState(() => _dismissed = true),
                    tooltip: 'Скрыть',
                  ),
              ],
            ),
            if (info.notes.isNotEmpty) ...[
              const SizedBox(height: 6),
              Text(info.notes, style: const TextStyle(fontSize: 13, color: Color(0xFF92400E))),
            ],
            const SizedBox(height: 10),
            FilledButton.icon(
              onPressed: () => _download(info),
              icon: const Icon(Icons.download),
              label: const Text('Обновить APK'),
            ),
          ],
        ),
      ),
    );
  }
}
