/// Параметры подключения и версии приложения передаются при сборке:
/// flutter run --dart-define=SUPABASE_URL=https://xxx.supabase.co --dart-define=SUPABASE_ANON_KEY=xxx
class AppConfig {
  static const supabaseUrl = String.fromEnvironment('SUPABASE_URL');
  static const supabaseAnonKey = String.fromEnvironment('SUPABASE_ANON_KEY');
  static const appVersion = String.fromEnvironment('APP_VERSION', defaultValue: '1.0.2');
  static const appBuild = int.fromEnvironment('APP_BUILD', defaultValue: 3);
  static const versionCheckUrl = String.fromEnvironment(
    'VERSION_CHECK_URL',
    defaultValue: 'https://phant0mcyber01-hud.github.io/ClassCheck/app-version.json',
  );

  static bool get isConfigured => supabaseUrl.isNotEmpty && supabaseAnonKey.isNotEmpty;
}
