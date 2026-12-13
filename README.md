# Sweety – Blood Glucose Tracker

Sweety is a small web app where a diabetes patient records up to four blood glucose readings a day
(Morning (fasting), After breakfast, After lunch, After dinner) and views daily, month-to-date and
monthly reports.

| Layer    | Tech                                                                  |
| -------- | --------------------------------------------------------------------- |
| API      | Node.js 20+, Express 5, Prisma 6, PostgreSQL, bcrypt, JWT, Zod        |
| Frontend | React 19, Vite, React Router, plain CSS                               |
| Tests    | Jest + Supertest (server), Vitest + React Testing Library (client)    |

![Readings](docs/screenshots/02-readings-day.jpg)

---

## Contents

- [Project structure](#project-structure)
- [Prerequisites](#prerequisites)
- [Install](#install)
- [Database setup](#database-setup)
- [Run the server](#run-the-server)
- [Run the client](#run-the-client)
- [Run the tests](#run-the-tests)
- [Environment variables](#environment-variables)
- [API](#api)
- [Screenshots and recording](#screenshots-and-recording)
- [Notes](#notes)

## Project structure

```
.
├── client/                    React + Vite frontend
│   └── src/
│       ├── auth/              AuthContext (session from /api/auth/me)
│       ├── components/        Layout, ProtectedRoute, Field, ReadingForm (+ test)
│       ├── lib/               api wrapper, slots, date helpers
│       └── pages/             AuthPage, ReadingsPage, ReportsPage
├── server/                    Express API
│   ├── prisma/                schema.prisma, migrations, seed.js
│   ├── scripts/               setup-test-db.js
│   ├── src/
│   │   ├── lib/               dates, slots, messages, validation helpers, HttpError
│   │   ├── middleware/        requireAuth, errorHandler
│   │   ├── routes/            auth, readings, reports
│   │   └── services/          authService, readingService, reportService
│   └── tests/                 Jest + Supertest suites
├── docs/screenshots/
├── docker-compose.yml         PostgreSQL (bonus)
└── .env.example
```

Routes stay thin. Validation and business rules live in `server/src/services`, and every query
is scoped to `req.user.id`.

## Prerequisites

- Node.js 20 or newer (tested on Node 24)
- PostgreSQL 14 or newer, installed locally **or** run through Docker (see below)

## Install

```bash
git clone <this-repo-url> sweety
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

Create the server's env file from the example and edit it:

```bash
cp .env.example server/.env          # PowerShell: Copy-Item .env.example server/.env
```

## Database setup

### Option A: local PostgreSQL

```bash
createdb -U postgres sweety
createdb -U postgres sweety_test
```

Then set `DATABASE_URL` and `TEST_DATABASE_URL` in `server/.env` to point at them.

### Option B: Docker (bonus)

```bash
docker compose up -d
```

This starts PostgreSQL 17 on **localhost:5434** with user/password `sweety`/`sweety`. It creates
both `sweety` and `sweety_test`. Use these URLs in `server/.env`:

```
DATABASE_URL="postgresql://sweety:sweety@localhost:5434/sweety?schema=public"
TEST_DATABASE_URL="postgresql://sweety:sweety@localhost:5434/sweety_test?schema=public"
```

### Migrate and seed

```bash
cd server
npx prisma migrate deploy     # create tables (use `npx prisma migrate dev` while developing)
npm run db:seed               # demo user + 45 days of readings
npm run test:db:setup         # apply migrations to the test database
```

The seed creates **demo@sweety.test / Demo@12345** ("Demo Patient"). It adds realistic readings
(78–219 mg/dl) for the previous 45 days, with at most one reading per slot per day and an occasional
missed slot. The seed is idempotent: re-running it resets the demo password and replaces only the
demo user's readings.

## Run the server

```bash
cd server
npm run dev        # http://localhost:4000 (restarts on change)
# or
npm start
```

Health check: `GET http://localhost:4000/api/health`.

## Run the client

```bash
cd client
npm run dev        # http://localhost:5173
```

Vite proxies `/api` to `http://localhost:4000`, so the auth cookie is same-origin. If the API runs
elsewhere, set `VITE_API_PROXY` before starting Vite.

Open http://localhost:5173 and log in with the demo account, or create a new one.

## Run the tests

```bash
cd server
npm run test:db:setup   # once, or after adding a migration
npm test                # Jest + Supertest against TEST_DATABASE_URL

cd ../client
npm test                # Vitest + React Testing Library
```

What the tests cover:

| Area           | Tests                                                                                              |
| -------------- | -------------------------------------------------------------------------------------------------- |
| Auth           | bcrypt hash stored (cost ≥ 10), duplicate email → 409, HTTP-only cookie on login, wrong password → 401, protected route without session → 401 |
| Validation     | table-driven: every rule returns its exact message (missing/empty value, <40, >600, decimal, non-numeric, missing/impossible date, future date, unknown slot, duplicate for each of the 4 slots); "max 4 per day" unit test |
| Editing        | editing into an occupied slot fails; editing a reading in its own slot succeeds                    |
| Ownership      | user B gets 404 when reading, editing or deleting user A's reading                                 |
| Reports        | daily stats with 1-decimal rounding and slot order; empty → `count 0`, `stats null`; month-to-date range; previous month for 15 Jan → 1–31 Dec, plus leap-year February |
| Pagination     | page/limit/total/totalPages, newest first, limit capped at 100, other users excluded               |
| Client         | empty form shows "Please enter a glucose value."; server duplicate-slot and range errors render next to their fields |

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

## API

All endpoints except register/login/logout need the session cookie. Errors look like
`{ "errors": { "<field>": "<message>" } }`, with HTTP 400 for validation, 401 when not logged in,
404 for readings that don't exist or belong to another user, and 409 for a duplicate email.

| Method | Path                                         | Body / query                    | Response |
| ------ | -------------------------------------------- | ------------------------------- | -------- |
| POST   | `/api/auth/register`                         | `{ name, email, password }`     | `201 { user }` + cookie |
| POST   | `/api/auth/login`                            | `{ email, password }`           | `200 { user }` + cookie |
| POST   | `/api/auth/logout`                           |                                 | `204` |
| GET    | `/api/auth/me`                               |                                 | `{ user }` |
| GET    | `/api/readings?date=YYYY-MM-DD`              |                                 | `{ data: Reading[] }` in slot order |
| GET    | `/api/readings?page=1&limit=20`              | bonus                           | `{ data, page, limit, total, totalPages }` |
| POST   | `/api/readings`                              | `{ date, slot, value }`         | `201 { reading }` |
| PUT    | `/api/readings/:id`                          | `{ date, slot, value }`         | `{ reading }` |
| DELETE | `/api/readings/:id`                          |                                 | `204` |
| GET    | `/api/reports/daily?date=YYYY-MM-DD`         |                                 | Report |
| GET    | `/api/reports/month-to-date?date=YYYY-MM-DD` |                                 | Report |
| GET    | `/api/reports/monthly?date=YYYY-MM-DD`       | the whole previous month        | Report |

`slot` is one of `FASTING`, `AFTER_BREAKFAST`, `AFTER_LUNCH`, `AFTER_DINNER`.
A Reading is `{ id, date, slot, slotLabel, value, createdAt, updatedAt }`.
A Report is `{ type, range: { from, to }, count, stats: { count, highest, lowest, average } | null, readings }`.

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

| | |
|---|---|
| Login ![](docs/screenshots/01-login.jpg) | Day view with all four slots ![](docs/screenshots/02-readings-day.jpg) |
| Duplicate-slot error on edit ![](docs/screenshots/03-duplicate-slot-error.jpg) | Inline delete confirmation ![](docs/screenshots/04-delete-confirm.jpg) |
| Daily report ![](docs/screenshots/05-report-daily.jpg) | Month-to-date report ![](docs/screenshots/06-report-month-to-date.jpg) |
| Monthly (previous month) report ![](docs/screenshots/07-report-monthly.jpg) | Empty state ![](docs/screenshots/08-report-empty-state.jpg) |

Screen recording (2–3 min): **_add link here_**

## Notes

### Assumptions

- **Time zone.** "Today" is the current date in `TZ` (default `Asia/Kolkata`). The server enforces
  "date cannot be in the future" in that zone. The client's date picker caps at the browser's local
  date for convenience only.
- **Dates are calendar dates.** They're stored in a Postgres `DATE` column and exchanged as
  `YYYY-MM-DD`, so no time-of-day or time-zone shifting is involved.
- **Cookie auth rather than bearer tokens.** The JWT lives in an HTTP-only, `SameSite=Lax` cookie
  (Secure in production), so page scripts can't read it. It expires after 7 days. Logout clears the
  cookie. There's no refresh token.
- **Slots.** The four slots are fixed, in the order Morning (fasting), After breakfast, After lunch,
  After dinner. The time of day isn't stored, only the slot.
- **Editing.** Date, slot and value can all be edited, including on past dates. The same rules apply
  as when adding, and the reading being edited never conflicts with itself.
- **Slot validation.** The brief has no message for a missing slot, so I added
  "Please choose a time slot." In the UI the slot is always pre-selected, so you can only hit it
  through the API.
- **Multiple field errors.** Value, date and slot problems are returned together so the form can
  show all of them at once. The duplicate-slot and per-day checks run only after the fields are valid.
- **"Max 4 per day" can't be reached** while one-reading-per-slot is enforced, because a fifth reading
  always repeats a slot and fails rule 5 first. It's kept as a defensive check and covered by a unit
  test with a stubbed transaction.
- **Reports.** The `date` query parameter defaults to today. "Monthly" is the whole calendar month
  before the selected date's month (15 Jan → 1–31 Dec of the previous year). The average is
  `round(sum / count × 10) / 10`. Aggregates come from a single SQL `COUNT/MIN/MAX/SUM` query.
- **Passwords.** At least 8 characters (bcrypt's 72-byte limit caps the maximum). Emails are trimmed
  and lowercased.
- **Deleting** uses an inline "Delete this reading? Yes / No" prompt on the card instead of
  `window.confirm`.

### Bonus tasks

Done (two, as recommended):

1. **Pagination** on `GET /api/readings` (`?page=1&limit=20`, max 100), with a test.
2. **Docker**: `docker-compose.yml` starting PostgreSQL with both databases. The file passes
   `docker compose config`. I didn't run the container on my machine; I developed against a local
   PostgreSQL.

I also added one more React Testing Library test for the reading form than required (range error).

Not attempted: Recharts chart, Redis caching, BullMQ reminder job, doctor role.

### What I'd improve with more time

- Cache report results in Redis and clear them when a reading changes.
- Add a refresh-token flow (short-lived access token + rotating refresh token) and CSRF tokens for
  non-GET requests.
- Rate-limit login and registration.
- Add a doctor role that can view reports for assigned patients.
- Add end-to-end tests (Playwright) for the full register → add → report → logout flow.
- Add a line chart of the month's readings on the Reports page.
- Add a dockerised API and client to `docker-compose.yml`, plus CI that runs both test suites.
