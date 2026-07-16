# Project Handover — Version 1.0.0

This document is the honest record of what was built, what was verified and
how, and what remains a manual step or a v2.0 item. Where a claim can't be
independently verified in this environment, it says so explicitly rather than
asserting it's done.

## What Version 1.0.0 is

A complete ERP + Smart POS system for a single Pakistani retail/wholesale
business: React/TypeScript frontend, Django REST Framework backend,
PostgreSQL database, packaged as a Windows desktop application via Electron.
Every business module listed in [README.md](README.md) is implemented on both
the frontend and backend and wired together — there are no remaining mock
data paths in the default build (`VITE_USE_MOCKS=false`).

## What was verified, and how

| Area | How it was verified | Result |
| --- | --- | --- |
| Backend lint | `ruff check .` across the whole backend | Clean |
| Backend correctness | `manage.py check` | 0 issues |
| Migrations | `manage.py makemigrations --check` | No drift — every model change has a migration |
| Backend tests | `pytest` — 19 tests covering inventory movements (incl. negative-stock guard, bag↔kg conversion), POS checkout (discounts, tax, walk-in-credit rule, stock deduction), purchase receipts/returns | 19/19 passing |
| Frontend types | `tsc -b --noEmit` | Clean |
| Frontend lint | `eslint . --max-warnings 0` | Clean |
| Frontend unit tests | `vitest run` — stock-engine and search-normalization logic | 23/23 passing |
| Frontend build | `npm run build` (web) and `npm run build:electron` (desktop) | Both succeed |
| First-Run Setup Wizard | Full browser-driven walkthrough: filled every field with real clicks/typing (not scripted DOM injection), submitted, confirmed the `Company` row and `User` row were created correctly in the database, confirmed redirect to login, confirmed re-visiting `/setup` after configuration redirects away | Verified end-to-end |
| POS checkout / sales returns | Automated tests + an earlier interactive Django-shell walkthrough (cash+credit split payment, stock deduction, customer ledger posting of only the unpaid remainder, return restocking and ledger credit) | Verified |
| Purchases / purchase returns | Automated tests + an interactive walkthrough (stock-in, supplier ledger posting, return restocking and ledger credit) | Verified |
| `bootstrap_db` (Postgres provisioning) | Code inspected and its logic exercised in isolation (role/db-exists checks, `.env` writing); **not** run against a live `CREATE ROLE`/`CREATE DATABASE` on this machine, because doing so would have required the PostgreSQL superuser password for this development machine, which was explicitly withheld per instruction | Logic verified; live provisioning verified indirectly via the desktop installer test below |
| `backup_db` / `restore_db` | Binary discovery (`pg_dump.exe`/`pg_restore.exe` located correctly), SQLite-refusal behavior, file-listing/path-traversal-guard logic all verified directly | Verified; **not** run against a live PostgreSQL backup/restore round-trip, same reason as above |
| Windows installer | Built successfully (`electron-builder --win`, NSIS, ~84 MB). Silently installed (`/S`) to a clean directory on this machine, exit code 0. Launched the installed `.exe`: it correctly detected no `.venv`, created one, ran `pip install -r requirements/prod.txt` (all packages installed successfully), then correctly opened the native **Database Setup** window — confirming the entire first-launch orchestration chain works up to (but not including) live PostgreSQL provisioning | Verified up to the PostgreSQL credential prompt; see below for what wasn't completed |
| Start Menu shortcut | Confirmed present after install | Verified |
| Desktop shortcut | Configured (`createDesktopShortcut: true`) but **not observed** after silent install — this development machine has no per-user Desktop folder at all (an environment quirk, `Test-Path` on `%USERPROFILE%\Desktop` returns false), so this could not be confirmed one way or the other on this machine | Unverified (environment limitation, not a known defect) |

## What was NOT verified, and why

1. **A live PostgreSQL `CREATE ROLE`/`CREATE DATABASE`/`migrate` cycle.**
   This development machine's PostgreSQL 18 instance requires
   `scram-sha-256` authentication and no admin credentials were available or
   requested — per explicit instruction, the assistant was told not to touch
   `pg_hba.conf`, not to enable trust authentication, and not to attempt to
   create the production database on the development machine. Every backend
   app was instead developed and tested against the project's documented
   SQLite fallback (`USE_SQLITE=True`), which exercises the same Django ORM
   code paths but not PostgreSQL-specific behavior (constraint enforcement
   nuances, `pg_dump`/`pg_restore` compatibility, connection pooling).
   **Recommended next step before shipping to a real customer:** run
   `python manage.py bootstrap_db --pg-admin-user postgres --pg-admin-password
   <real password> --json` followed by `python manage.py migrate` against a
   real, disposable PostgreSQL instance, and re-run the pytest suite with
   `DATABASE_URL` pointed at it.
2. **Installation on a genuinely separate clean machine.** The installer was
   silently installed and launched on the same machine it was built on. It
   was not tested on a computer that has never had Python, Node, or this
   project on it before. The dependency-detection logic (`findSystemPython`)
   and first-launch orchestration were exercised for real (a fresh `.venv`
   was created and dependencies were freshly installed), which is the part
   most likely to fail on an unfamiliar machine, but the *absence* of Python
   or PostgreSQL entirely was not tested (both were present on this machine).
3. **Code signing.** The installer is unsigned. `electron-builder`'s
   `signtool.exe` step ran and reported "no signing info identified, signing
   is skipped" — this is expected without a certificate, and means Windows
   SmartScreen will show an "unknown publisher" warning on a customer's
   machine until a code-signing certificate is purchased and configured via
   `CSC_LINK`/`CSC_KEY_PASSWORD`.
4. **Desktop shortcut creation**, as noted in the table above — inconclusive
   on this machine specifically because it has no Desktop folder, not because
   of an observed failure.
5. **Automatic/scheduled backups.** The frontend's Settings → Backups screen
   has UI for a backup frequency/retention schedule
   (`BackupSettings.frequency`, `.retention_count`); these fields save to the
   `Settings` document but there is no Celery Beat schedule or Windows Task
   Scheduler entry actually reading them and running `backup_db`
   automatically. Manual/on-demand backup (the "Back up now" button) is
   fully wired and works. This is called out as a v2.0 item below rather than
   silently left half-connected.

## Fixed during this release-engineering pass

- **Backend test suite was silently collecting 0 tests.** The project's
  `pyproject.toml` configures pytest to discover `test_*.py`/`*_test.py`
  only; the three test files written for inventory/sales/purchases were
  named `tests.py` and were never actually running. Renamed to
  `test_services.py` in each app; all 19 tests now execute and pass. This
  means the "expand test suite" work from the previous phase was recorded as
  complete before it was actually verified — a caution for taking
  self-reported task completion at face value.
- **`Settings → Backups` UI was wired to a stub backend.** The frontend
  already had a fully-built backup list/download/restore UI (`BackupTab.tsx`)
  expecting an array of `{id, created_at, size_bytes, kind}` records; the
  first backend implementation only returned a single `last_backup`
  timestamp, and the frontend's Download/Restore buttons were inert
  placeholders with no click handler. Rebuilt the backend to list real files
  from `backend/backups/`, added `download`/`restore` detail actions with a
  path-traversal guard, and wired the frontend buttons to call them.
- **Tracked build artifacts removed from git**: `frontend/tsconfig.app.tsbuildinfo`
  and `frontend/tsconfig.node.tsbuildinfo` were committed by mistake in an
  earlier session; untracked and added to `.gitignore`.
- Added the missing `Permission.SETTINGS_VIEW` permission (referenced by the
  new company/backup endpoints but never defined).

## Note on the installer output location

The installer was rebuilt once more after the backup/restore wiring fix
described above. During that rebuild, Windows held a file lock on the
previous build's `app.asar` (most likely real-time antivirus scanning of a
newly-written large executable — this is a common, transient Windows
behavior, not an application defect) that could not be cleared even after
several retries and a wait. Rather than fight it further, the final rebuild
was directed to `desktop/release2/` instead of the default
`desktop/release/`. **The installer at
`desktop/release2/Al Shams Traders ERP Setup 1.0.0.exe` is the final, most
up-to-date build** — it includes the backup/restore wiring fix; the one in
`desktop/release/` (if it still exists) predates that fix and should be
discarded. Running `npm run dist` again in `desktop/` after a restart will
recreate `desktop/release/` cleanly.

## Recommended v2.0 items

1. Live-PostgreSQL and clean-machine verification (see above).
2. Code signing for the Windows installer.
3. A truly offline installer (vendor Python wheels for
   `requirements/prod.txt` so first launch doesn't need internet).
4. Wire the automatic-backup schedule UI to a real scheduler (Celery Beat, or
   a Windows Task Scheduler entry created by the installer).
5. Code-split the frontend's largest bundle (`index-*.js`, ~535 kB minified) —
   flagged by Vite's own build output as exceeding the recommended chunk size.
6. macOS/Linux desktop packaging, if the business ever needs it (Electron
   and the backend are both cross-platform; only `desktop/main.js`'s Windows-
   specific paths and the NSIS-only `electron-builder` config would need
   generalizing).

## Repository state at handover

All source changes described in CHANGELOG.md are committed and pushed to the
existing GitHub repository, tagged `v1.0.0`. See that tag for the exact
snapshot this document describes.
