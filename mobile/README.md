# Школьный Табель — мобильное приложение (Flutter)

Приложение для учителей и администрации: отметка «Пришел / Ушел» с проверкой геозоны,
защитой от подмены GPS и биометрией, личная история посещаемости.

## Первый запуск

В репозитории лежит только Dart-код (`lib/`, `pubspec.yaml`). Платформенные папки
`android/` и `ios/` генерируются командой:

```bash
cd mobile
flutter create . --org ru.school --project-name classcheck --platforms android,ios
flutter pub get
```

Затем внесите настройки платформ ниже.

### Android

`android/app/src/main/AndroidManifest.xml` — внутри `<manifest>`:

```xml
<uses-permission android:name="android.permission.INTERNET"/>
<uses-permission android:name="android.permission.ACCESS_FINE_LOCATION"/>
<uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION"/>
<uses-permission android:name="android.permission.USE_BIOMETRIC"/>
```

`android/app/src/main/kotlin/.../MainActivity.kt` — для `local_auth` Activity должна наследоваться от `FlutterFragmentActivity`:

```kotlin
import io.flutter.embedding.android.FlutterFragmentActivity
class MainActivity : FlutterFragmentActivity()
```

`android/app/build.gradle(.kts)` — `minSdk = 28` (Android 9.0, требование ТЗ).

В теме `LaunchTheme`/`NormalTheme` (`styles.xml`) родитель должен быть `Theme.AppCompat…` (требование `local_auth`).

### iOS

`ios/Runner/Info.plist`:

```xml
<key>NSLocationWhenInUseUsageDescription</key>
<string>Геолокация нужна для проверки, что вы находитесь в школе</string>
<key>NSFaceIDUsageDescription</key>
<string>Face ID нужен для подтверждения отметки прихода и ухода</string>
```

Минимальная версия iOS — 14.0 (`ios/Podfile`: `platform :ios, '14.0'`).

## Запуск

```bash
flutter run \
  --dart-define=SUPABASE_URL=https://YOUR_PROJECT.supabase.co \
  --dart-define=SUPABASE_ANON_KEY=YOUR_ANON_KEY
```

## Как это работает

| Требование ТЗ | Реализация |
| --- | --- |
| 3.1.2 Высокая точность GPS | `LocationAccuracy.best` |
| 3.1.3–3.1.4 Блокировка кнопок и статус | `home_screen.dart`, дистанция считается на устройстве и повторно на сервере |
| 3.1.5 Anti-spoofing | `Position.isMocked`, при обнаружении отметка блокируется; флаг также отправляется на сервер |
| 3.2 Биометрия | `local_auth`, `biometricOnly: false` (отпечаток, лицо или пароль устройства), отправка только после успеха |
| 3.3 Серверное время | RPC `register_attendance`, время ставит PostgreSQL |
| 4.3.1 Нестабильный GPS | до 3 замеров за 5 с, берётся лучшая точность |
| 4.3.2 Нет сети | сообщение «Отметка невозможна: отсутствует подключение к сети», офлайн-кэша нет |

Время в истории показывается в часовом поясе устройства.
