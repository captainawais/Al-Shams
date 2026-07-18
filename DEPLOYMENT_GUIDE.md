# Deployment Guide

Two deployment models are supported. Pick the one that matches the customer:

1. **Desktop app** — a single shopkeeper/back-office computer. This is the
   primary, supported path for v1.0.
2. **Server deployment** — the backend and frontend run on a server and
   multiple computers connect to it over a LAN or the internet. The code
   supports this (Django + Gunicorn + Nginx, exactly as `prod.py` assumes),
   but it is not packaged as a one-click installer — it follows the standard
   Django deployment pattern described below.

---

## Model 1 — Desktop app (recommended)

See [INSTALLATION.md](INSTALLATION.md) for the customer-facing steps. This
section documents what happens *inside* the installer, for whoever maintains
it.

### What's bundled

The Windows installer (`desktop/release/*.exe`, built by `electron-builder`)
contains:

- The built frontend (`frontend/dist`, built with `npm run build:electron` —
  relative asset paths via `base: "./"`, mocks disabled, API base URL fixed
  to `http://127.0.0.1:8000/api/v1`).
- The backend **source** (not a pre-built binary, and not `.venv` —
  `desktop/package.json`'s `extraResources` filter explicitly excludes it).
- Electron's main process (`desktop/main.js`), which is the actual
  orchestrator described below.

### What happens on first launch

`desktop/main.js` runs, in order:

1. **`ensureVirtualEnvironment()`** — if `backend/.venv` doesn't exist yet,
   finds a system Python (`py` then `python` on Windows), creates a venv
   inside the installed backend folder, and `pip install`s
   `requirements/prod.txt` into it. This is the one step that needs internet
   access, and the one step that takes noticeable time (a few minutes).
2. **`isDatabaseProvisioned()`** — checks `backend/.env` for either a
   configured SQLite path or a PostgreSQL `DATABASE_URL`. If neither exists
   yet (fresh install), a small native window
   (`desktop/bootstrap/bootstrap.html`) shows a two-option chooser:

   - **Use SQLite (Recommended)** → `chooseSqliteMode()` in `main.js`
     computes a path inside `app.getPath("userData")`
     (`.../Smart POS Software/database/smartpos.sqlite3`), writes
     `USE_SQLITE=True` + `SQLITE_DB_PATH=<path>` (+ a generated
     `DJANGO_SECRET_KEY` if one isn't set yet) to `backend/.env`, and runs
     `migrate`. No PostgreSQL, no admin credentials, nothing to type.
   - **Use PostgreSQL (Advanced)** → reveals a credentials form; submitting
     it calls `python manage.py bootstrap_db --pg-admin-user ...
     --pg-admin-password ... --json` (see
     `apps/core/management/commands/bootstrap_db.py`), which connects to the
     `postgres` maintenance database directly via `psycopg` (never touches
     `pg_hba.conf` or any server-level auth setting), creates an
     `alshams_app` role with a freshly generated password and an `alshams`
     database owned by it if they don't already exist, and writes the
     resulting `DATABASE_URL` to `backend/.env`. The administrator password
     is used once and never stored — only the generated application-role
     password is saved.

3. `python manage.py migrate` runs against whichever database was just
   configured.
4. The Django backend starts (`python manage.py runserver 127.0.0.1:8000`,
   under `DJANGO_SETTINGS_MODULE=config.settings.desktop`, which accepts
   either database engine — see that module) and Electron polls
   `GET /health/` until it responds `200`.
5. The main window loads `frontend/dist/index.html`. Because the database is
   empty, the frontend's `SetupGate` immediately shows the **First-Run Setup
   Wizard** — this is the React app talking to the now-live API, not a
   separate native screen.

Every subsequent launch skips straight to step 3 (migrate is idempotent, so
running it again on an already-migrated database is a safe no-op) — steps 1
and 2 only ever run once, whether the customer reinstalls the app or not,
because `backend/.venv` and `backend/.env` are recreated fresh in the install
directory but the SQLite data file itself lives in `userData`, untouched by
install/uninstall.

### A startup race condition found and fixed during acceptance testing

Closing the bootstrap window after successful setup (`bootstrapWindow.close()`
in `boot()`) used to race against Electron's default "quit when the last
window closes" behavior: `window-all-closed` would fire the instant the
bootstrap window closed — since it was the *only* window open at that
moment — and quit the entire app before `createMainWindow()` ever ran. This
was invisible until SQLite mode made a successful first-run setup reachable
without a live PostgreSQL server. Fixed with an explicit
`isTransitioningToMainWindow` flag, set only around that specific
close-then-reopen transition; the customer closing the setup window
themselves to cancel still quits immediately, as expected.

### Why `config.settings.desktop` exists

`prod.py` assumes a reverse proxy terminates TLS in front of Django and
enables HSTS/secure-cookie/SSL-redirect settings that would break a plain
`http://127.0.0.1` server with no proxy in front of it. `desktop.py` is
production-like (`DEBUG=False`, PostgreSQL-only) without those assumptions,
and sets `CORS_ALLOW_ALL_ORIGINS=True` — safe here specifically because the
server only ever binds to loopback and the renderer's `file://` origin (which
Chromium reports as the literal origin `null`) is the only possible client.

### Rebuilding the installer

```bash
cd frontend && npm run build:electron
cd ../desktop && npm install && npm run dist
```

Output: `desktop/release/Smart POS Software Setup <version>.exe` (NSIS,
~85 MB — most of it is the Chromium/Electron runtime, not application code).

### Troubleshooting logs

Two log files exist purely for support/debugging — the customer is never
shown their contents, only a clean summary message:

- `%APPDATA%/Smart POS Software/logs/startup.log` — Electron main-process
  failures (missing Python, PostgreSQL auth failures, migration errors,
  backend server not starting).
- `backend/logs/django-error.log` (inside the install directory) — any
  unhandled 500 from the Django backend while the app is running.

### Known gaps in the installer (documented, not hidden)

- **Unsigned binary — confirmed reproducible.** `signtool.exe` runs during
  the build but has no certificate configured. During this release's
  acceptance testing, Windows SmartScreen actually intercepted the freshly
  built, freshly installed `Smart POS Software.exe` on its first launch (a
  new binary hash has no reputation yet, so this recurs on every rebuild
  until it's signed). The customer must click "More info" → "Run anyway" the
  first time. Fix: purchase a code-signing certificate and set
  `CSC_LINK`/`CSC_KEY_PASSWORD` (electron-builder's standard mechanism)
  before running `npm run dist`.
- **First launch needs internet** for the one-time `pip install` step. A
  fully offline installer would need to vendor Python wheels for every
  dependency in `requirements/prod.txt` — not done for v1.0.
- **Tested via silent install (`/S`), launch, uninstall, and reinstall on
  this build machine** — all four completed without error — but not on a
  separate, genuinely clean customer machine. See PROJECT_HANDOVER.md for
  exactly what was and wasn't possible to verify in this environment.

---

## Model 2 — Server deployment (multi-user, LAN or hosted)

Standard Django production deployment; nothing desktop-specific here.

1. **Database**: PostgreSQL 14+, its own dedicated instance/server.
2. **Backend**: `pip install -r requirements/prod.txt`, set real environment
   variables (`DJANGO_SECRET_KEY`, `DJANGO_ALLOWED_HOSTS`,
   `CORS_ALLOWED_ORIGINS`, `DATABASE_URL`, `CSRF_TRUSTED_ORIGINS`, and
   optionally `SENTRY_DSN`), run under `DJANGO_SETTINGS_MODULE=config.settings.prod`
   with Gunicorn:
   ```bash
   gunicorn config.wsgi:application --bind 0.0.0.0:8000 --workers 4
   ```
3. **Static/media**: `python manage.py collectstatic`; Whitenoise serves
   static files, or point Nginx at `staticfiles/`/`mediafiles/` directly.
4. **Reverse proxy**: Nginx (or equivalent) in front of Gunicorn, terminating
   TLS — `prod.py` trusts `X-Forwarded-Proto` from it
   (`SECURE_PROXY_SSL_HEADER`).
5. **Frontend**: `npm run build` (the default web build, `base: "./"` works
   equally well served from a subpath or domain root), served as static files
   by Nginx or any static host, with `VITE_API_BASE_URL` pointed at the
   deployed backend's public URL.
6. **First run**: identical to the desktop app from the database's
   perspective — an empty database shows the First-Run Setup Wizard the first
   time anyone loads the frontend. Run `bootstrap_db` and `migrate` by hand
   once (there is no Electron process to automate it here).

## Backups (both models)

```bash
python manage.py backup_db     # writes backend/backups/<db>_<timestamp>.dump
python manage.py restore_db backend/backups/<file>.dump
```

For the desktop app, trigger a backup from **Settings → Backups** in the UI
(`POST settings/backups/`), which calls the same management command.
Schedule `backup_db` via Windows Task Scheduler / cron for unattended
periodic backups in either model.
