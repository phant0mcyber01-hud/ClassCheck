import 'dart:convert';
import 'dart:io';

import 'package:flutter/services.dart';

import '../config.dart';

class AppUpdateInfo {
  final String version;
  final int build;
  final bool mandatory;
  final String apkUrl;
  final String notes;

  const AppUpdateInfo({
    required this.version,
    required this.build,
    required this.mandatory,
    required this.apkUrl,
    required this.notes,
  });

  bool get hasUpdate => build > AppConfig.appBuild && apkUrl.isNotEmpty;
}

class UpdateService {
  UpdateService._();
  static final instance = UpdateService._();

  static const _channel = MethodChannel('ru.school.classcheck/updater');

  static bool _isAllowedHttpsUrl(String raw) {
    final uri = Uri.tryParse(raw.trim());
    if (uri == null || uri.scheme != 'https' || uri.host.isEmpty) return false;
    return true;
  }

  /// Проверяет наличие новой версии APK на сервере. При отсутствии сети тихо возвращает null.
  Future<AppUpdateInfo?> checkForUpdate() async {
    if (!_isAllowedHttpsUrl(AppConfig.versionCheckUrl)) return null;
    final uri = Uri.parse(AppConfig.versionCheckUrl);

    final client = HttpClient()..connectionTimeout = const Duration(seconds: 4);
    try {
      final req = await client.getUrl(uri).timeout(const Duration(seconds: 4));
      req.headers.set(HttpHeaders.cacheControlHeader, 'no-cache');
      final res = await req.close().timeout(const Duration(seconds: 4));
      if (res.statusCode < 200 || res.statusCode >= 300) return null;

      final body = await res.transform(utf8.decoder).join().timeout(const Duration(seconds: 4));
      if (body.length > 65536) return null;
      final data = jsonDecode(body);
      if (data is! Map<String, dynamic>) return null;

      final rawApkUrl = (data['apkUrl'] ?? '').toString().trim();
      if (rawApkUrl.isNotEmpty && !_isAllowedHttpsUrl(rawApkUrl)) return null;

      final info = AppUpdateInfo(
        version: (data['version'] ?? '').toString(),
        build: (data['build'] is num) ? (data['build'] as num).toInt() : int.tryParse('${data['build']}') ?? 0,
        mandatory: data['mandatory'] == true,
        apkUrl: rawApkUrl,
        notes: (data['notes'] ?? '').toString(),
      );
      return info.hasUpdate ? info : null;
    } catch (_) {
      return null;
    } finally {
      client.close(force: true);
    }
  }

  /// Открывает ссылку на скачивание новой версии APK в системном браузере Android (только HTTPS).
  Future<bool> openDownloadUrl(String url) async {
    if (!_isAllowedHttpsUrl(url)) return false;
    try {
      final ok = await _channel.invokeMethod<bool>('openUrl', {'url': url.trim()});
      return ok ?? false;
    } catch (_) {
      return false;
    }
  }
}
