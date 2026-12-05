<p align="center">
  <a href="https://t.me/phant0m_BIO_channel">
    <img src=".github/banner.png" alt="ClassCheck" width="100%" />
  </a>
</p>

<p align="center">
  <a href="https://t.me/phant0m_BIO_channel"><img src="https://img.shields.io/badge/Telegram-@phant0m__BIO__channel-161b22?style=flat-square&logo=telegram&logoColor=38bdf8&labelColor=0d1117" alt="Telegram Channel" /></a>
  &nbsp;
  <a href="https://t.me/whoami_user01"><img src="https://img.shields.io/badge/Contact-@whoami__user01-161b22?style=flat-square&logo=telegram&logoColor=94a3b8&labelColor=0d1117" alt="Author" /></a>
  &nbsp;
  <a href="https://phant0mcyber01-hud.github.io"><img src="https://img.shields.io/badge/Portfolio-Live_Site-161b22?style=flat-square&logo=google-chrome&logoColor=e2e8f0&labelColor=0d1117" alt="Portfolio" /></a>
</p>

---

<div align="center">

<img src="web/public/icon.svg" alt="ClassCheck Logo" width="76" height="76" />

# Школьный Табель — ClassCheck

**Современная система учёта рабочего времени учителей и сотрудников школы**  
*GPS-геозона • Защита от подмены координат • Face ID / Отпечаток • Импорт из Excel, Word и Google Таблиц • Консоль разработчика*

<p>
  <a href="https://classcheck-school.netlify.app"><img src="https://img.shields.io/badge/Live_Demo-classcheck--school.netlify.app-1d4ed8?style=for-the-badge&logo=netlify&logoColor=white" alt="Live Demo" /></a>
  <a href="docs/INSTRUCTIONS.md"><img src="https://img.shields.io/badge/Инструкция-Android_%7C_iPhone_%7C_ПК-0f2547?style=for-the-badge&logo=bookstack&logoColor=white" alt="Инструкция" /></a>
</p>

<p>
  <img src="https://img.shields.io/badge/React_18-TypeScript-2563eb?style=flat-square&logo=react&logoColor=white" alt="React + TypeScript" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-Academic_Navy-0f2547?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS" />
  <img src="https://img.shields.io/badge/Supabase-Postgres_%2B_RLS_%2B_Edge-15803d?style=flat-square&logo=supabase&logoColor=white" alt="Supabase" />
  <img src="https://img.shields.io/badge/Flutter-Android_APK-02569B?style=flat-square&logo=flutter&logoColor=white" alt="Flutter Android" />
  <img src="https://img.shields.io/badge/PWA-iPhone_%2B_Android_%2B_ПК-1e3a8a?style=flat-square" alt="PWA" />
</p>

[Живой сайт](https://classcheck-school.netlify.app) •
[Скриншоты устройств](#-как-выглядит-на-разных-устройствах) •
[Возможности](#-ключевые-возможности) •
[Инструкция](docs/INSTRUCTIONS.md) •
[Быстрый запуск](#-быстрое-развёртывание)

</div>

---

## 📱 Как выглядит на разных устройствах

### Смартфоны: iPhone (iOS Safari PWA) и Android

| iPhone — Экран входа (Face ID / iCloud) | iPhone — GPS-отметка + Face ID / Touch ID | Android — GPS-отметка + Отпечаток / Лицо |
| :---: | :---: | :---: |
| <img src="docs/screenshots/iphone-login.png" alt="iPhone Login" width="260" /> | <img src="docs/screenshots/iphone-checkin.png" alt="iPhone GPS Check-In" width="260" /> | <img src="docs/screenshots/android-checkin.png" alt="Android GPS Check-In" width="260" /> |

---

### Компьютер (Windows / macOS / Linux) — Панель завуча и администратора

**Монитор присутствия в реальном времени** — живые статусы сотрудников, KPI-сводка, поиск и быстрая корректировка отметок:

<p align="center">
  <img src="docs/screenshots/desktop-presence.png" alt="Монитор присутствия — ПК" width="960" />
</p>

**Массовый импорт учителей из Excel (`.xlsx`), Word (`.docx`) и Google Таблиц** — достаточно вставить список имён: логины с транслитерацией и временные пароли создаются автоматически с выгрузкой таблицы доступов в `.xlsx`:

<p align="center">
  <img src="docs/screenshots/desktop-import.png" alt="Массовый импорт учителей" width="960" />
</p>

<details>
<summary><strong>Показать ещё экраны: Экран входа (ПК), Консоль разработчика (/dev) и Планшет (iPad)</strong></summary>

<br />

**Экран входа (ПК):**
<p align="center">
  <img src="docs/screenshots/desktop-login.png" alt="Экран входа на ПК" width="880" />
</p>

**Консоль разработчика и аудит багов (`/dev`)** — скрытие ПДн, платформы (`iPhone`, `Android`, `Desktop`), действия и ошибки:
<p align="center">
  <img src="docs/screenshots/desktop-dev.png" alt="Консоль разработчика" width="960" />
</p>

**Планшет (iPad) — Раздел «Приложения» (`/apps`):**
<p align="center">
  <img src="docs/screenshots/tablet-apps.png" alt="iPad — Раздел Приложения" width="640" />
</p>

</details>

---

## ✨ Ключевые возможности

| Модуль | Что умеет |
| :--- | :--- |
| **GPS-геозона и анти-спуфинг** | Серверная проверка расстояния по формуле Хаверсина (`50–150` м), 3 замера за 5 секунд с выбором лучшей точности, блокировка Mock Location и строгий порядок приход → уход |
| **Биометрия на iOS и Android** | Нативный WebAuthn (`Face ID` / `Touch ID` / код-пароль на iPhone, отпечаток / лицо / PIN на Android), Связка ключей iCloud и менеджер паролей Google |
| **Импорт из Excel, Word и Google Sheets** | Загрузка `.xlsx`, `.docx` (абзацы и таблицы), `.csv`, вставка `Ctrl+V` и публичные ссылки Google Таблиц — автогенерация логинов и паролей + выгрузка ведомости `.xlsx` |
| **Табель, журнал и аудит** | Монитор присутствия в реальном времени (Supabase Realtime), помесячный табель с экспортом в Excel, ручная правка отметок с обязательной причиной и историей изменений |
| **Безопасность и защита ПДн** | Жёсткая изоляция школ через PostgreSQL RLS, защита от эскалации ролей, маскировка ФИО/email в UI, очистка токенов/паролей и округление GPS в логах |
| **Консоль разработчика (`/dev`)** | Привилегированная роль `developer`: живая телеметрия входов, кликов, маршрутов, устройств и стек-трейсов ошибок |

---

## 📲 Поддержка платформ

| Платформа | Способ подключения | Ссылка / Действие |
| :--- | :--- | :--- |
| **iPhone / iPad (iOS)** | Safari PWA → **«Поделиться»** → **«На экран Домой»** | [classcheck-school.netlify.app](https://classcheck-school.netlify.app) *(открывать в Safari, не внутри Telegram)* |
| **Android** | Нативный **APK** или Chrome PWA (**⋮ → На гл. экран**) | [Сборка APK (GitHub Actions)](../../actions/workflows/build-android.yml) • [Веб-версия](https://classcheck-school.netlify.app) |
| **Компьютер (Win/Mac/Linux)** | Веб-панель + установка PWA (**⊕** в адресной строке) | [classcheck-school.netlify.app](https://classcheck-school.netlify.app) |

Подробная пошаговая памятка для учителей, завучей и готовое сообщение для рассылки в Telegram находятся в [**`docs/INSTRUCTIONS.md`**](docs/INSTRUCTIONS.md).

---

## 🏗 Архитектура

```mermaid
flowchart LR
  subgraph Clients["Устройства сотрудников и администрации"]
    IOS["iPhone / iPad\nSafari PWA + Face ID"]
    AND["Android\nFlutter APK / Chrome PWA"]
    PC["ПК (Завуч / Разработчик)\nReact + Vite + Tailwind"]
  end

  subgraph Hosting["Хостинг и CI/CD"]
    NET["Netlify HTTPS CDN\nSPA + Permissions-Policy"]
    GHA["GitHub Actions\nDB Tests • Web Build • APK"]
  end

  subgraph Backend["Supabase (PostgreSQL 17)"]
    AUTH["Supabase Auth\nJWT + Anti-Signup"]
    RPC["RPC + RLS Policies\nGeofence • Audit • Telemetry"]
    EF["Edge Function\nadmin-users (bulk_create)"]
  end

  IOS & AND & PC --> NET
  IOS & AND & PC --> AUTH
  IOS & AND & PC --> RPC
  PC --> EF
  GHA --> NET
```

### Структура репозитория

```text
ClassCheck/
├── docs/
│   ├── INSTRUCTIONS.md          # Подробная инструкция (iPhone, Android, ПК, импорт, ТГ-рассылка)
│   └── screenshots/             # Реальные 2x-скриншоты для iPhone, Android, iPad и ПК
├── .agents/skills/              # Скилл frontend-css-qa (CSS-специфичность, iOS/mobile QA)
├── supabase/
│   ├── migrations/              # SQL-схема, RLS, RPC-функции, защита ПДн и Realtime
│   ├── functions/admin-users/   # Edge Function управления и массового импорта сотрудников
│   ├── tests/                   # Автотесты БД и RLS (PGlite + node:test)
│   └── seed.sql                 # Начальная настройка школы и первого завуча
├── web/                         # Веб-панель и PWA (React + TypeScript + Vite + Tailwind)
├── mobile/                      # Мобильное приложение Flutter (Android / iOS)
├── netlify.toml                 # Конфигурация Netlify, SPA-редиректы и заголовки безопасности
└── .github/workflows/           # CI (тесты БД/web, flutter analyze) и сборка Android APK
```

---

## 🚀 Быстрое развёртывание

### 1. База данных и серверная часть (Supabase)
1. Примените миграции из `supabase/migrations/` (`init_schema`, `dev_telemetry_and_role`, `security_pii_hardening`, `review_security_fixes`).
2. Отключите самостоятельную регистрацию в **Authentication → Providers → Email** (`Enable Signups = OFF`).
3. Задеплойте Edge Function `admin-users` (`supabase functions deploy admin-users`).
4. Создайте первого завуча/разработчика и выполните `supabase/seed.sql`.

### 2. Веб-панель (`web/`)
```bash
cd web
cp .env.example .env   # задайте VITE_SUPABASE_URL и VITE_SUPABASE_ANON_KEY
npm install
npm test               # юнит-тесты парсера Excel/Word/Sheets, ПДн и CSS-каскада
npm run dev            # локальный запуск
npm run build          # production-сборка в web/dist/
```

### 3. Тесты базы данных (`supabase/tests/`)
```bash
cd supabase/tests
npm install
npm test               # автотесты геозоны, RLS, телеметрии и защиты от эскалации
```

### 4. Android-приложение (`mobile/`)
См. [`mobile/README.md`](mobile/README.md) или запустите workflow [`.github/workflows/build-android.yml`](.github/workflows/build-android.yml) в GitHub Actions для получения готового `ClassCheck.apk`.
