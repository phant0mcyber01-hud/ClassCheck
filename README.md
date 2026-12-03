# Школьный Табель (ClassCheck)

Автоматизированная система учёта рабочего времени сотрудников школы с геофенсингом, защитой от подмены GPS и биометрическим подтверждением.

- **Живой сайт (HTTPS):** https://classcheck-school.netlify.app
- **Подробная инструкция (iPhone, Android, ПК, импорт из Excel/Word/Google Sheets, рассылка в ТГ):** [`docs/INSTRUCTIONS.md`](docs/INSTRUCTIONS.md)

## Структура репозитория

```
ClassCheck/
├── docs/INSTRUCTIONS.md         # Подробная инструкция для учителей, завучей и рассылки в ТГ
├── .agents/skills/              # Скилл frontend-css-qa (CSS-специфичность, iOS/mobile QA)
├── supabase/
│   ├── migrations/              # SQL-схема, RLS-политики, RPC-функции и Realtime
│   ├── functions/admin-users/   # Edge Function для управления и массового импорта сотрудников
│   ├── tests/                   # Автотесты SQL-логики и RLS (PGlite + node:test)
│   ├── config.toml
│   └── seed.sql                 # Начальная настройка школы и первого завуча
├── mobile/                      # Мобильное приложение Flutter (iOS / Android)
├── web/                         # Веб-панель завуча и PWA (React + TypeScript + Vite)
├── netlify.toml                 # Конфигурация деплоя, SPA-редиректов и заголовков безопасности
└── .github/workflows/           # CI: тесты БД/web, сборка web, flutter analyze и Android APK
```

---

## Быстрое развёртывание

### 1. База данных и серверная часть (Supabase)

1. Создайте проект на [supabase.com](https://supabase.com) (или поднимите локально через `supabase start`).
2. Примените все миграции из `supabase/migrations/` (включая `init_schema`, `dev_telemetry_and_role`, `security_pii_hardening` и `review_security_fixes`):
   - Через CLI: `supabase db push`
   - Либо последовательным выполнением SQL-файлов в **SQL Editor** в панели Supabase.
3. Отключите самостоятельную регистрацию в **Authentication → Providers → Email** (`Enable Signups = OFF`), чтобы учётные записи создавались только завучем.
4. Задеплойте Edge Function управления сотрудниками:
   ```bash
   supabase functions deploy admin-users
   ```
5. Создайте первого завуча:
   - В **Authentication → Users** добавьте пользователя (email + пароль, отметьте `Auto Confirm User`).
   - Подставьте его UUID, название, координаты и часовой пояс школы в `supabase/seed.sql` и выполните скрипт в **SQL Editor**.

Проверка SQL-тестов локально:

```bash
cd supabase/tests
npm install
npm test
```

---

### 2. Веб-панель завуча (`web/`)

```bash
cd web
cp .env.example .env
# Укажите VITE_SUPABASE_URL и VITE_SUPABASE_ANON_KEY
npm install
npm run dev
```

Сборка для публикации (Vercel, Netlify, Nginx, Cloudflare Pages):

```bash
npm run build   # результат в web/dist/
```

---

### 3. Мобильное приложение (`mobile/`)

См. подробную инструкцию по настройке Android/iOS в [`mobile/README.md`](mobile/README.md):

```bash
cd mobile
flutter create . --org ru.school --project-name classcheck --platforms android,ios
flutter pub get
flutter run \
  --dart-define=SUPABASE_URL=https://YOUR_PROJECT.supabase.co \
  --dart-define=SUPABASE_ANON_KEY=YOUR_ANON_KEY
```

---

## Чек-лист этапов 4–5 (внедрение в школе)

### Этап 4. Полевое тестирование в здании школы
- [ ] Снять точные координаты центра здания с 2–3 смартфонов и задать в **Настройках школы**.
- [ ] Проверить срабатывание геозоны на крайних точках здания (вход, дальние кабинеты, двор за воротами) и откалибровать радиус (`50–150` м, по умолчанию `80` м).
- [ ] Проверить работу на Android 9+ (сканер отпечатка / Face Unlock Class 3) и iOS 14+ (Face ID / Touch ID), убедиться в блокировке при Mock Location и отсутствии сети.

### Этап 5. Опытная эксплуатация
- [ ] Завести учётные записи пилотной группы учителей через раздел **Сотрудники**.
- [ ] Провести обучение завуча: монитор присутствия, ручная корректировка с причиной, экспорт табеля в `.xlsx`.
- [ ] Сравнить электронный табель с бумажным за первую неделю работы.
