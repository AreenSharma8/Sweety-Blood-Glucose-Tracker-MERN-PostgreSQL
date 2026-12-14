# Sweety – Blood Glucose Tracker

<p align="center"><img src="docs/brand/sweety-logo.webp" alt="Sweety – Your Daily Glucose Companion" width="480" /></p>

Sweety is a small web app where a diabetes patient records up to four blood glucose readings a day
(Morning (fasting), After breakfast, After lunch, After dinner) and views daily, weekly, month-to-date
and monthly reports with trend charts.

**Highlights**

- Split-screen sign-up and login with inline validation, a password visibility toggle and a working
  "Remember me".
- A Readings dashboard with daily progress, four slot cards, add / edit / delete, and toasts.
- One reusable calendar date picker (future dates disabled, keyboard support) used across the app.
- Reports with stat cards, real-data trend charts, summaries, a value distribution and an
  accessible table view.
- Responsive layouts for desktop, tablet (icon sidebar) and mobile (drawer navigation).
- A doctor role (bonus). Doctors see their assigned patients with 30-day metrics, and for each patient
  an **Overview** (7/30/90-day stats, change from the previous period, average by time slot, logging
  consistency, daily trend), the full **Reports**, and a month **Logbook** with CSV download. All of it
  is read-only.

| Layer    | Tech                                                                  |
| -------- | --------------------------------------------------------------------- |
| API      | Node.js 20+, Express 5, Prisma 6, PostgreSQL, bcrypt, JWT, Zod        |
| Frontend | React 19, Vite, React Router, Recharts, lucide-react icons, plain CSS |
| Tests    | Jest + Supertest (server), Vitest + React Testing Library (client)    |
| Infra    | Docker Compose, nginx, Redis (report cache), GitHub Actions CI        |

<p align="center"><a href="https://drive.google.com/file/d/1DqOEYr5l89nENsvEvKkQbwiE5m99HXe-/view?usp=sharing"><img src="docs/screenshots/00-video-walkthrough.png" alt="Watch the Sweety walkthrough video (2:52)" width="800" /></a><br /><sub>Click the image to watch the 2:52 walkthrough on Google Drive</sub></p>

---

## Contents

- [Quick start (Docker)](#quick-start-docker)
- [Demo logins](#demo-logins)
- [Assignment checklist](#assignment-checklist)
- [Project structure](#project-structure)
- [Local development (without Docker)](#local-development-without-docker)
  - [Prerequisites](#prerequisites) · [Install](#install) · [Database setup](#database-setup) ·
    [Run the server](#run-the-server) · [Run the client](#run-the-client)
- [Run the tests](#run-the-tests)
- [Environment variables](#environment-variables)
- [API](#api)
- [Screenshots and recording](#screenshots-and-recording)
- [Notes](#notes) (assumptions, [bonus tasks](#bonus-tasks), performance, improvements)

## Quick start (Docker)

The fastest way to run everything (PostgreSQL, Redis, the API and the web app) is Docker. You
only need [Docker Desktop](https://www.docker.com/products/docker-desktop/) and Git.

**1. Clone the repository**

```bash
git clone https://github.com/AreenSharma8/Sweety-Blood-Glucose-Tracker-MERN-PostgreSQL.git sweety
cd sweety
```

**2. Create a `.env` file in the project root** with a JWT secret and `SEED=true` (which loads
the demo accounts below).

Windows PowerShell:

```powershell
Set-Content -Path .env -Encoding ascii -Value "JWT_SECRET=$([guid]::NewGuid().ToString('N'))$([guid]::NewGuid().ToString('N'))", "SEED=true"
```

macOS / Linux / Git Bash:

```bash
printf 'JWT_SECRET=%s\nSEED=true\n' "$(openssl rand -hex 32)" > .env
```

> Don't create it with `echo … > .env` in Windows PowerShell 5.1: that writes UTF-16, and Docker
> Compose then fails with "unexpected character" when it reads the file.

**3. Build and start the stack** (the first build takes a few minutes)

```bash
docker compose up -d --build
docker compose ps        # wait until api and web show "healthy"
```

**4. Open http://localhost:8080** and log in with one of the [demo logins](#demo-logins).

| Command | What it does |
| ------- | ------------ |
| `docker compose logs -f api` | Follow the API logs |
| `docker compose down` | Stop everything; the database is kept |
| `docker compose down -v` | Stop and delete the database (next start re-creates it) |

With `SEED=true` the demo accounts and their readings are reloaded on every start. Set
`SEED=false` in `.env` after the first run if you want your own changes to the demo accounts to
survive a restart. Ports used: 8080 (web), 5434 (PostgreSQL), 6379 (Redis).

## Demo logins

Created by the seed script (`server/prisma/seed.js`), both in Docker (`SEED=true`) and locally
(`npm run db:seed`). All names are fictional.

| Role | Email | Password | What you'll see |
| ---- | ----- | -------- | --------------- |
| Patient | **demo@sweety.test** (Ananya Iyer) | **Demo@12345** | 45 days of steady readings |
| Patient | rahul.verma@sweety.test (Rahul Verma) | Demo@12345 | 60 days, higher after meals |
| Patient | meera.nair@sweety.test (Meera Nair) | Demo@12345 | 30 days, lower values, irregular logging |
| Patient | firstname.lastname@sweety.test, e.g. aarav.sharma@sweety.test | Demo@12345 | 50 more patients: 21–90 days in six patterns; 6 stopped logging about a week ago, 2 have no readings yet |
| Doctor | **doctor@sweety.test** (Dr. Kavita Rao) | **Doctor@12345** | All 53 patients assigned (read-only) |

That is 53 patients and about 7,500 readings. Readings stop at yesterday, so today is free for
adding a reading live. You can also sign up with any email: new accounts are always patients.

## Assignment checklist

How each point in the brief maps to the code and tests.

| Brief | Where | Verified by |
| ----- | ----- | ----------- |
| Register with name, email, password; log in | `server/src/routes/auth.js`, `client/src/pages/RegisterPage.jsx`, `LoginPage.jsx` | `server/tests/auth.test.js` |
| Passwords hashed with bcrypt, never plain text | `server/src/services/authService.js` (cost 10) | `auth.test.js` checks the stored `$2b$10$…` hash |
| Users only see their own readings | every query scoped to `req.user.id`; other users' IDs → 404 | `readings.test.js` (ownership) |
| Add, view, edit, delete readings (date, slot, mg/dl) | `server/src/services/readingService.js`, `client/src/pages/ReadingsPage.jsx` | `readings.test.js` |
| "Please enter a glucose value." | server + form | `readings.test.js`, `ReadingForm.test.jsx` |
| "Value must be between 40 and 600 mg/dl." (whole numbers) | server + form; DB `CHECK` constraint | `readings.test.js`, `ReadingForm.test.jsx` |
| "You already have an After lunch reading for this date." | server + DB `UNIQUE(user_id, reading_date, slot)`; shown next to the slot field | `readings.test.js` (all 4 slots), `ReadingForm.test.jsx` |
| "You can add only 4 readings per day." | server (defensive check) and shown on the Readings page when a day is full | `maxPerDay.test.js`, `ReadingsPage.test.jsx` |
| "Date cannot be in the future." | server (in `TZ`); the date picker also disables future days | `readings.test.js`, `DatePicker.test.jsx` |
| Reports: highest, lowest, average (1 decimal), count | `server/src/services/reportService.js` (SQL aggregates) | `reports.test.js` |
| Daily / Month-to-date / Monthly (previous month) ranges | same; 15 Oct 2026 → 15 Oct, 1–15 Oct, 1–30 Sep | `reports.test.js` (incl. January and leap year) |
| Friendly empty state | Reports page empty state | `reports.test.js` (`stats: null`) |
| Daily report lists each reading with its slot | Daily tab "Readings for …" list | `reports.test.js` (slot order) |
| Bonus: pagination, charts, Docker, RTL form tests, Redis caching, doctor role | see [Bonus tasks](#bonus-tasks) | `pagination.test.js`, `doctor.test.js`, `cache.test.js`, client tests |
| Public repo with regular commits | [GitHub](https://github.com/AreenSharma8/Sweety-Blood-Glucose-Tracker-MERN-PostgreSQL), 40+ commits | CI runs both test suites and builds the Docker images on every push |
| README, `.env.example`, seed script, screenshots, Notes | this file, [`.env.example`](.env.example), `server/prisma/seed.js`, [screenshots](#screenshots-and-recording), [Notes](#notes) | |

## Project structure

```
.
├── .github/workflows/ci.yml   CI: server tests (PostgreSQL + Redis), client tests and build, Docker builds
├── client/                    React + Vite frontend; Dockerfile + nginx.conf for the production image
│   └── src/
│       ├── auth/              AuthContext (session from /api/auth/me)
│       ├── components/
│       │   ├── doctor/        SlotAverageChart, ChangeNote
│       │   ├── auth/          AuthLayout, LoginForm, RegisterForm, PasswordInput, SVG illustrations
│       │   ├── date/          Calendar, DatePicker, DateNavigator (+ tests)
│       │   ├── layout/        DashboardLayout, Sidebar, PageHeader
│       │   ├── readings/      ProgressCard, ReadingCard, ReadingForm (+ tests), SlotIcon
│       │   ├── reports/       ReportTabs, StatCards, TrendChart, DistributionBars, InsightsList, …
│       │   └── ui/            Brand, ConfirmDialog, EmptyState, Toast
│       ├── lib/               api wrapper, dates, slots, validation, report periods, CSV export
│       ├── pages/             LoginPage, RegisterPage, ReadingsPage, ReportsPage, PatientsPage
│       │   └── doctor/        PatientLayout, PatientOverviewPage, PatientReportsTab, PatientLogbookPage
│       └── styles/            tokens, base, auth, calendar, dashboard, reports, responsive
├── server/                    Express API; Dockerfile (multi-stage, non-root)
│   ├── bench/                 benchmark dataset and load-test harness
│   ├── prisma/                schema.prisma, migrations, seed.js
│   ├── scripts/               setup-test-db.js, assign-patient.js
│   ├── src/
│   │   ├── lib/               dates, slots, messages, validation helpers, HttpError, Redis cache
│   │   ├── middleware/        requireAuth, requireRole, errorHandler
│   │   ├── routes/            auth, readings, reports, doctor
│   │   └── services/          authService, readingService, reportService, doctorService
│   └── tests/                 Jest + Supertest suites
├── docker/                    init script that creates the test database
├── docs/brand/                logo
├── docs/screenshots/          README screenshots
├── docker-compose.yml         PostgreSQL, Redis, migration job, API and web (bonus)
└── .env.example               every environment variable, documented
```

Routes stay thin. Validation and business rules live in `server/src/services`, and every query
is scoped to `req.user.id`.

## Local development (without Docker)

Use this to run the API and the React dev server on your machine with hot reload. The database can
still come from Docker ([Option B](#option-b-docker-bonus)).

### Prerequisites

- Node.js 20 or newer (tested on Node 24)
- PostgreSQL 14 or newer, installed locally **or** run through Docker (see below)
- Redis is optional (it turns on the report cache)

### Install

```bash
git clone https://github.com/AreenSharma8/Sweety-Blood-Glucose-Tracker-MERN-PostgreSQL.git sweety
cd sweety

cd server
npm install
cd ../client
npm install
cd ..
```

> npm 11 may report that install scripts are blocked. The approved packages (`prisma`,
> `@prisma/client`, `@prisma/engines`) are listed under `allowScripts` in `server/package.json`.
> bcrypt ships prebuilt binaries, so it does not need its build script.

Create the server's env file from the example, then set `DATABASE_URL` and `TEST_DATABASE_URL`
(the other values work as they are):

```bash
cp .env.example server/.env          # PowerShell: Copy-Item .env.example server/.env
```

### Database setup

#### Option A: local PostgreSQL

```bash
createdb -U postgres sweety
createdb -U postgres sweety_test
```

Then set `DATABASE_URL` and `TEST_DATABASE_URL` in `server/.env` to point at them.

#### Option B: Docker (bonus)

**Full stack**: see [Quick start (Docker)](#quick-start-docker). nginx serves the React build and
proxies `/api` to the API. The API image runs production dependencies only, as a non-root user, with a health check on
`/api/ready` and graceful shutdown. It runs `WEB_CONCURRENCY` worker processes (2 by default)
with a 384 MB heap each, inside a 1.5 GB container limit; Redis is capped at 512 MB (640 MB container). Migrations run once in a separate `migrate` job before the
API starts.

**Backing services only** (for `npm run dev` on your machine):

```bash
docker compose up -d db redis
```

This starts PostgreSQL 17 on **localhost:5434** with user/password `sweety`/`sweety`, and Redis on
**localhost:6379**. It creates both `sweety` and `sweety_test`. Use these URLs in `server/.env`
(add `REDIS_URL=redis://localhost:6379` to turn on caching):

```
DATABASE_URL="postgresql://sweety:sweety@localhost:5434/sweety?schema=public"
TEST_DATABASE_URL="postgresql://sweety:sweety@localhost:5434/sweety_test?schema=public"
```

#### Migrate and seed

```bash
cd server
npx prisma migrate deploy     # create tables (use `npx prisma migrate dev` while developing)
npm run db:seed               # demo patients, demo doctor and their readings
npm run test:db:setup         # apply migrations to the test database
```

The seed creates the [demo logins](#demo-logins).

Readings are realistic and follow a different pattern for each patient, with at most one reading
per slot per day and some missed slots. Each reading gets a realistic logged time for its slot (around 7:45 am, 10:15 am,
2:15 pm and 8:45 pm India time). The seed is idempotent: re-running it resets these accounts'
passwords and replaces only their readings.

Doctor accounts aren't self-service (sign-up always creates a patient). To make an existing account
a doctor, or to assign or remove a patient:

```bash
cd server
npm run doctor:assign -- doctor@sweety.test someone@example.com            # assign a patient
npm run doctor:assign -- doctor@sweety.test someone@example.com --remove   # unassign
npm run doctor:assign -- new.doctor@example.com someone@example.com --promote  # make the first account a doctor, then assign
```

### Run the server

```bash
cd server
npm run dev        # http://localhost:4000 (restarts on change)
# or
npm start
```

Health check: `GET http://localhost:4000/api/health`.

### Run the client

```bash
cd client
npm run dev        # http://localhost:5173
```

Vite proxies `/api` to `http://localhost:4000`, so the auth cookie is same-origin. If the API runs
elsewhere, set `VITE_API_PROXY` before starting Vite.

Open http://localhost:5173 and log in with one of the [demo logins](#demo-logins), or create a new account.

## Run the tests

```bash
cd server
npm run test:db:setup   # once, or after adding a migration
npm test                # Jest + Supertest against TEST_DATABASE_URL

cd ../client
npm test                # Vitest + React Testing Library
```

48 server tests and 24 client tests. One server test uses a real Redis and runs only when
`REDIS_TEST_URL` is set (CI sets it). What the tests cover:

| Area           | Tests                                                                                              |
| -------------- | -------------------------------------------------------------------------------------------------- |
| Auth           | bcrypt hash stored (cost ≥ 10), duplicate email → 409, HTTP-only cookie on login, wrong password → 401, "Remember me" → 30-day cookie vs. session cookie, protected route without session → 401 |
| Validation     | table-driven: every rule returns its exact message (missing/empty value, <40, >600, decimal, non-numeric, missing/impossible date, future date, unknown slot, duplicate for each of the 4 slots); "max 4 per day" unit test |
| Editing        | editing into an occupied slot fails; editing a reading in its own slot succeeds                    |
| Ownership      | user B gets 404 when reading, editing or deleting user A's reading                                 |
| Reports        | daily stats with 1-decimal rounding and slot order; empty → `count 0`, `stats null`; month-to-date range; previous month for 15 Jan → 1–31 Dec, plus leap-year February; weekly 7-day window with per-day averages, highest/lowest reading day and distribution bands |
| Pagination     | page/limit/total/totalPages, newest first, limit capped at 100, other users excluded               |
| Doctor role    | sign-up ignores a role in the body; a doctor lists only assigned patients (with reading totals and last date); assigned patient reports work; overview (period and previous-period stats, change, per-slot stats, logging consistency, daily averages, 7/30/90 only); logbook (per-day slot values, month and slot stats, month validation); 30-day metrics on the patient list; unassigned, unknown or malformed patient IDs → 404; doctors get 403 on readings and own reports; patients get 403 on doctor routes |
| Client         | reading form: empty value shows "Please enter a glucose value."; out-of-range / decimal / non-numeric values show the range message; server duplicate-slot error renders next to the slot field; Clear and edit mode. Date picker: future days disabled, select + confirm, month navigation, keyboard, Today / Clear / Escape. Mobile drawer: button order, focus, Escape, scroll lock. Role routing: doctors and patients are redirected to their own area. Patients page: 30-day metrics, search by name or email, sorting, and empty states. Doctor overview: stats, change note, per-slot table, consistency, period switch. CSV: quoting and logbook layout |

## Environment variables

All variables are listed in [`.env.example`](.env.example). The server reads `server/.env`.

| Variable            | Purpose                                                                 |
| ------------------- | ----------------------------------------------------------------------- |
| `DATABASE_URL`      | PostgreSQL connection string for the app                                |
| `TEST_DATABASE_URL` | Separate database for the server tests (wiped between tests)            |
| `JWT_SECRET`        | Secret for signing the session token (required in production)           |
| `PORT`              | API port (default 4000)                                                 |
| `CLIENT_ORIGIN`     | Frontend origin allowed by CORS (default `http://localhost:5173`)       |
| `TZ`                | Time zone that defines "today" (default `Asia/Kolkata`)                 |
| `NODE_ENV`          | `development`, `test` or `production` (production sets a Secure cookie) |
| `REDIS_URL`         | Redis for the report cache; empty = no cache (default)                  |
| `CACHE_TTL_SECONDS` | Longest time a cached report lives (default 300)                        |
| `COOKIE_SECURE`     | Override the Secure cookie flag (e.g. `false` for plain http)            |
| `TRUST_PROXY`       | Number of reverse proxies in front of the API (1 behind nginx)          |
| `WEB_CONCURRENCY`   | Number of API worker processes (default 1; Docker uses 2)               |

## API

All endpoints except register/login/logout need the session cookie. Readings and `/api/reports` are patient-only; `/api/doctor/*` is doctor-only (403 otherwise). Errors look like
`{ "errors": { "<field>": "<message>" } }`, with HTTP 400 for validation, 401 when not logged in,
404 for readings that don't exist or belong to another user, and 409 for a duplicate email.

| Method | Path                                         | Body / query                    | Response |
| ------ | -------------------------------------------- | ------------------------------- | -------- |
| POST   | `/api/auth/register`                         | `{ name, email, password }`     | `201 { user }` + cookie |
| POST   | `/api/auth/login`                            | `{ email, password, rememberMe? }` | `200 { user }` + cookie |
| POST   | `/api/auth/logout`                           |                                 | `204` |
| GET    | `/api/auth/me`                               |                                 | `{ user }` |
| GET    | `/api/readings?date=YYYY-MM-DD`              |                                 | `{ data: Reading[] }` in slot order |
| GET    | `/api/readings?page=1&limit=20`              | bonus                           | `{ data, page, limit, total, totalPages }` |
| POST   | `/api/readings`                              | `{ date, slot, value }`         | `201 { reading }` |
| PUT    | `/api/readings/:id`                          | `{ date, slot, value }`         | `{ reading }` |
| DELETE | `/api/readings/:id`                          |                                 | `204` |
| GET    | `/api/reports/daily?date=YYYY-MM-DD`         |                                 | Report |
| GET    | `/api/reports/weekly?date=YYYY-MM-DD`        | the 7 days ending on the date   | Report |
| GET    | `/api/reports/month-to-date?date=YYYY-MM-DD` |                                 | Report |
| GET    | `/api/reports/monthly?date=YYYY-MM-DD`       | the whole previous month        | Report |
| GET    | `/api/doctor/patients`                       | doctor only                     | `{ data: [{ id, name, email, assignedAt, totalReadings, lastReadingDate, recent: { days, readings, average, loggedPercent, change } }] }` (`recent` = last 30 days) |
| GET    | `/api/doctor/patients/:id`                   | doctor only, assigned patient   | `{ patient }` |
| GET    | `/api/doctor/patients/:id/reports/:type?date=` | doctor only, assigned patient; type is daily, weekly, month-to-date or monthly | Report |
| GET    | `/api/doctor/patients/:id/summary?days=30&date=` | doctor only; days is 7, 30 or 90, ending on date (default today) | `{ range, previousRange, stats, previousStats, change, bySlot, consistency, daily }` |
| GET    | `/api/doctor/patients/:id/logbook?month=YYYY-MM` | doctor only; default this month (up to today) | `{ month, range, rows: [{ date, values: { FASTING, … }, count, average }], stats, bySlot }` |

`slot` is one of `FASTING`, `AFTER_BREAKFAST`, `AFTER_LUNCH`, `AFTER_DINNER`.
A Reading is `{ id, date, slot, slotLabel, value, createdAt, updatedAt }`.
A Report is `{ type, range: { from, to }, count, stats: { count, highest, lowest, average } | null, days, insights, distribution }`, and the daily report also has `readings` (each reading with its slot):

- `days`: one row per day with readings, `{ date, count, highest, lowest, average }`, from a SQL `GROUP BY reading_date`.
- `insights`: `{ highestReading, lowestReading, daysWithReadings, daysInRange }`. The highest/lowest reading includes its date and slot.
- `distribution`: counts in neutral value bands (under 100, 100–139, 140–179, 180 and above).

### Validation order and messages

Field checks run first and are reported together. The database checks run only when the fields
are valid.

| # | Rule                                        | Field     | Message |
|---|---------------------------------------------|-----------|---------|
| 1 | value missing or empty                      | `value`   | Please enter a glucose value. |
| 2 | not a whole number, or outside 40–600       | `value`   | Value must be between 40 and 600 mg/dl. |
| 3 | date missing or not a real date             | `date`    | Please choose a valid date. |
| 4 | date after today (in `TZ`)                  | `date`    | Date cannot be in the future. |
| – | slot missing or unknown                     | `slot`    | Please choose a time slot. |
| 5 | slot already used that day (excluding the reading being edited) | `slot` | You already have a Morning (fasting) / an After breakfast / an After lunch / an After dinner reading for this date. |
| 6 | already 4 readings that day                 | `general` | You can add only 4 readings per day. |

Create and update run inside a transaction. The `UNIQUE(user_id, reading_date, slot)` constraint
catches races and maps to message 5. A `CHECK (value_mg_dl BETWEEN 40 AND 600)` constraint backs
up rule 2.

## Screenshots and recording

Captured from the Docker build (`http://localhost:8080`) with the seeded demo data.

| | |
|---|---|
| Sign up ![](docs/screenshots/01-sign-up.png) | Login with inline validation ![](docs/screenshots/02-login-validation.png) |
| Readings dashboard (a full day shows the 4-per-day message) ![](docs/screenshots/03-readings-dashboard.png) | Duplicate-slot error when editing ![](docs/screenshots/04-duplicate-slot-error.png) |
| Delete confirmation ![](docs/screenshots/05-delete-dialog.png) | Custom date picker (future days disabled) ![](docs/screenshots/06-date-picker.png) |
| Daily report ![](docs/screenshots/07-report-daily.png) | Weekly report ![](docs/screenshots/08-report-weekly.png) |
| Month-to-date report ![](docs/screenshots/09-report-month-to-date.png) | Monthly report with distribution ![](docs/screenshots/10-report-monthly.png) |
| Empty state ![](docs/screenshots/11-report-empty-state.png) | Doctor: patient list with search and sort (53 patients) ![](docs/screenshots/14-doctor-patients.png) |
| Doctor: patient overview ![](docs/screenshots/15-doctor-overview.png) | Doctor: month logbook with CSV download ![](docs/screenshots/16-doctor-logbook.png) |

| Mobile: login | Mobile: readings | Mobile: reports |
|---|---|---|
| ![](docs/screenshots/17-mobile-login.png) | ![](docs/screenshots/12-mobile-readings.png) | ![](docs/screenshots/13-mobile-reports.png) |

**Screen recording (2 min 52 s, voice-over and captions):** [watch on Google Drive](https://drive.google.com/file/d/1DqOEYr5l89nENsvEvKkQbwiE5m99HXe-/view?usp=sharing)

## Notes

### Assumptions

- **Time zone.** "Today" is the current date in `TZ` (default `Asia/Kolkata`). The server enforces
  "date cannot be in the future" in that zone. The client's date picker caps at the browser's local
  date for convenience only.
- **Dates are calendar dates.** They're stored in a Postgres `DATE` column and exchanged as
  `YYYY-MM-DD`, so no time-of-day or time-zone shifting is involved.
- **Cookie auth rather than bearer tokens.** The JWT lives in an HTTP-only, `SameSite=Lax` cookie
  (Secure in production), so page scripts can't read it. After sign-up the session lasts 7 days.
  At login, "Remember me" keeps you signed in for 30 days; without it the cookie ends when the
  browser closes (and the token itself expires after a day). Logout clears the cookie. There's no
  refresh token, and no forgot-password flow (so the UI doesn't show one).
- **Slots.** The four slots are fixed, in the order Morning (fasting), After breakfast, After lunch,
  After dinner. The time of the measurement isn't stored, only the slot. The "logged" time shown on
  cards is when the reading was saved (`created_at`).
- **Editing.** Date, slot and value can all be edited, including on past dates. The same rules apply
  as when adding, and the reading being edited never conflicts with itself.
- **Slot validation.** The brief has no message for a missing slot, so I added
  "Please choose a time slot." In the UI the slot is always pre-selected, so you can only hit it
  through the API.
- **Multiple field errors.** Value, date and slot problems are returned together so the form can
  show all of them at once. The duplicate-slot and per-day checks run only after the fields are valid.
- **"Max 4 per day" can't be reached** through the API while one-reading-per-slot is enforced,
  because a fifth reading always repeats a slot and fails rule 5 first. It's kept as a defensive
  server check and covered by a unit test with a stubbed transaction. In the UI, a full day shows
  "You can add only 4 readings per day." and the Add Reading button is disabled.
- **Reports.** The `date` query parameter defaults to today. "Weekly" is the 7 days ending on the
  selected date. "Monthly" is the whole calendar month before the selected date's month
  (15 Jan → 1–31 Dec of the previous year). Month-to-date, which the brief requires, stays as its own
  tab. The average is `round(sum / count × 10) / 10`. Totals come from a single SQL
  `COUNT/MIN/MAX/SUM` query and the per-day breakdown from a `GROUP BY`.
- **Charts show real data only.** Day-based charts plot each day's average; days without readings
  are skipped rather than drawn as zero. Every chart has a table view for screen readers.
- **No clinical labels.** The distribution uses plain value ranges (under 100, 100–139, 140–179,
  180+), not "normal / high". Clinical thresholds would need a sourced configuration. It's drawn as
  ordered bars on a one-colour ramp rather than a donut, because ordered bands read more accurately
  that way.
- **Passwords.** At least 8 characters (bcrypt's 72-byte limit caps the maximum). Emails are trimmed
  and lowercased.
- **Deleting** asks for confirmation in an in-app dialog rather than `window.confirm`.
- **Doctor role.** Assignments are managed by an administrator (seed or the `doctor:assign`
  script), not by doctors themselves, so a doctor can never add a patient without that step. A
  doctor sees an assigned patient's reports read-only and can't add or change readings. Asking for
  a patient who isn't assigned returns 404, so a doctor can't probe for other users. The role is
  read from the database on each request, so changing it takes effect immediately.
- **Doctor reports are descriptive, not diagnostic.** The overview reports averages, the change from
  the previous period of the same length, per-slot statistics and how consistently readings were
  logged. It never labels values or changes as good or bad, because that would need clinically
  configured targets for each patient.
- **Illustrations** on the auth screens are hand-drawn SVGs (no stock photos or external images).
  The Inter and Nunito fonts load from Google Fonts and fall back to system fonts offline.

### Bonus tasks

Done:

1. **Pagination** on `GET /api/readings` (`?page=1&limit=20`, max 100), with a test.
2. **Docker**: production images for the API (multi-stage, non-root, health check) and the web app
   (nginx), plus a Compose stack with PostgreSQL, Redis and a migration job. CI builds the images.
3. **Charts** (added with the UI redesign): Recharts line/area charts of real readings for every
   report, plus a weekly report endpoint.
4. **Frontend tests** beyond the two required: reading-form range/Clear/edit cases and the date
   picker.
5. **Doctor role**: a `role` on users and a `doctor_patients` assignment table. Doctors get a
   searchable, sortable Patients page with 30-day metrics, and for each assigned patient an Overview, the same Reports
   patients use, and a month Logbook with CSV export. Access is enforced on the server: unassigned patients return 404, and each role gets 403 on
   the other's endpoints.

6. **Redis caching**: a read-through cache for report-style responses. Each patient's results live in
   one Redis hash, which is deleted whenever that patient's readings change; the patient lists of
   their doctors are cleared at the same time. Patient and doctor views share entries, and
   authorization is never cached. Cached values are the exact JSON sent to the client (no re-encoding),
   and monthly reports are keyed by the month they cover, so every date in a month shares one entry. Without Redis the app falls back to PostgreSQL. Responses carry
   `X-Cache: HIT | MISS | BYPASS`, and `/api/health` reports the counters.

Not attempted: BullMQ reminder job.

### Performance testing

`server/bench/` contains a repeatable benchmark: a 250k-reading dataset (200 patients, one doctor with
50 patients) and an autocannon harness for latency (1 user), load (50 users) and stress (10 → 800
users), sampling API and PostgreSQL CPU and memory:

```bash
cd server
BENCH_DATABASE_URL=postgresql://…/sweety_bench npm run bench:seed
BENCH_DATABASE_URL=… BENCH_PGDATA=<postgres data dir> npm run bench -- --label after --redis-url redis://localhost:6379 --redis-container sweety-redis
```

### What I'd improve with more time

- Clear only the cache entries a write affects (its date and month) instead of the patient's whole
  cache, so write-heavy traffic keeps a higher hit rate.
- Benchmark from a separate machine with one worker per core.
- Add a refresh-token flow (short-lived access token + rotating refresh token) and CSRF tokens for
  non-GET requests.
- Rate-limit login and registration.
- Let patients invite or approve their doctor from the app, and give doctors an admin screen to
  manage assignments (today the seed and a CLI script do this).
- Add end-to-end tests (Playwright) for the full register → add → report → logout flow.
- Self-host the font, and add a dark theme built from the same design tokens.
- Store the measurement time separately from the save time.
