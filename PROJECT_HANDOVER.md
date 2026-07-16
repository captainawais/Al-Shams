# Project Handover — Version 1.0.1

This document is the honest record of what was built, what was verified and
how, and what remains a manual step or a v2.0 item. Where a claim can't be
independently verified in this environment, it says so explicitly rather than
asserting it's done.

## What this software is

**Smart POS Software** (developed by Engr. Awais Farooq, powered by Tech Fact
Official) — a commercial ERP + Smart POS product: React/TypeScript frontend,
Django REST Framework backend, PostgreSQL database, packaged as a Windows
desktop application via Electron. Every business module listed in
[README.md](README.md) is implemented on both the frontend and backend and
wired together — there are no remaining mock data paths in the default build
(`VITE_USE_MOCKS=false`).

The software product's own branding is deliberately kept separate from the
customer's business identity: the customer's business name, logo, and
contact details are collected once during the First-Run Setup Wizard,
editable afterward in Company Settings, and shown everywhere in the running
app (dashboard, sidebar, login screen, receipts, reports, window title). The
product's own name and developer credit appear only in **Settings → About**.

## v1.0.1 — final acceptance-testing pass

v1.0.0 was tagged and pushed, then put through a dedicated acceptance-testing
pass simulating a customer's first experience (fresh install → first launch →
every business module → restart → uninstall/reinstall). That pass found and
fixed several real bugs that had not surfaced before because they only appear
against a real backend under real navigation — not in isolated unit tests.
**This is the version recommended for production deployment**, not v1.0.0.

### Bugs found and fixed during acceptance testing

| Bug | How it was found | Fix |
| --- | --- | --- |
| Every authenticated page crashed to the error boundary | Logged in through the real browser (not a scripted API call) and watched the console | `GET /notifications/` returned DRF's paginated `{count, results}` shape; the frontend expected a bare array and called `.filter()` on the whole response object. Disabled pagination on that endpoint. |
| "Mark all as read" silently did nothing | Read the frontend's actual fetch URL against the backend's actual URL | Frontend called `/notifications/read-all/` (hyphen); the real route is `/notifications/read_all/` (underscore, DRF's default). |
| Audit Logs tab would 404 | Traced `useAuditLogs` → `listAudit()` → `/audit-logs/`, which has no backend route | No backend audit-diff system was ever built (only the human-readable Activity Log exists) — returns an empty page instead of hitting a dead route. Real field-level audit diffing is a v2.0 item. |
| Company Settings only saved about half its fields | Filled in every Setup Wizard field, then checked what actually landed in the database | `whatsapp`, `business_type`, `receipt_header`, `receipt_footer` didn't exist on the `Company` model; printer/preferences/backup-schedule sections the frontend's Settings UI already expected didn't exist either. Extended the model and rewrote the settings endpoint to serve/accept the full `{company, printer, preferences, backup}` shape the UI was built against. |
| Setup Wizard silently dropped `business_type`; didn't collect WhatsApp/Email/Language/Currency/Receipt Header/Footer at all | Read the wizard's own serializer against the field list the release spec asked for | All six fields added to the wizard, its serializer, and the service layer; verified round-trip in the browser with real typed input. |
| A shop's own custom search alias for a product never matched | Manually set `Product.aliases = ["chawal", "chaawal"]` on a test product, searched for the second one, got zero results | `aliases` was missing from `search_fields` on Product/Category/Brand. The *built-in* English/Urdu/Roman-Urdu lexicon (rice/chawal/چاول) was already working correctly — this only affected a shop's own custom nicknames layered on top of it. |
| Password-reset emails referenced a specific unrelated business by name and domain | Code read during the rebranding pass | Hardcoded `"Al Shams Traders"` subject line and `no-reply@alshams.pk` replaced with the configured business name and a generic fallback address. |

None of these were visible in the v1.0.0 automated test suite (19 backend +
23 frontend tests, all passing both before and after) because none of them
are unit-testable in isolation — they only manifest when a real browser hits
a real, running backend end to end. This is the reason a dedicated
acceptance-testing pass — not just "the tests pass" — was worth doing before
calling this production-ready.

### What was verified in this pass, and how

| Area | How | Result |
| --- | --- | --- |
| Branding propagation | Created a business named "Karachi Grocers" through the real Setup Wizard (typed input, not scripted), then confirmed it appeared correctly in: window title, login heading/subtitle, sidebar header + copyright, receipt profile API response. Then renamed it to "Karachi Grocers Ltd" via Settings and confirmed every one of those surfaces updated without a page reload. | Verified end-to-end |
| Logo upload | Added a dedicated `POST /settings/company/logo/` endpoint (didn't exist before) and wired the Settings UI's "Change logo" button to it — previously upload-only in the Setup Wizard, with no way to change it afterward. | Verified via direct serializer test (PNG upload → `Company.logo` populated) |
| Currency/locale propagation | `formatCurrency`/`formatDate`/etc. were static formatters built once from `.env` defaults, never updated after a customer changed their currency in Settings. Rebuilt as reconfigurable formatters that update once branding data loads, with every existing call site (~50 across the app) unchanged. | Verified via typecheck + the browser walkthrough (PKR formatting throughout after Setup) |
| Every catalog unit type | Bag (with bag→kg conversion), Kilogram, Gram, Piece, Packet, Litre (bottle), Carton — created one product per unit, ran a purchase receipt across all seven in one transaction, then a POS sale — via direct service-layer calls (`apps.purchases.services.receipt`, `apps.sales.services.checkout`), which is the same code the API views call. | All 7 unit types correctly received stock; bag→kg conversion correct (10 × 40kg bags → 400kg internally) |
| Search — English / Urdu / Roman Urdu | Queried the real `/products/` endpoint with `rice`, `چاول`, `chawal`, `chaawal` against real data | Built-in lexicon terms all matched correctly; the aliases bug above was found and fixed here |
| Customers / Suppliers / Purchases / POS / ledgers | Direct service-layer walkthrough: purchase receipt (7 lines, mixed units) → supplier ledger posted correctly → POS credit sale → customer ledger posted correctly for only the unpaid remainder | Verified |
| Dashboard / Reports pages | Loaded both in the real browser after login | Render correctly, zero console errors |
| Backup listing / manual backup / graceful SQLite refusal | Clicked "Back up now" against the SQLite dev fallback | Correctly returns a clean 500 with `{"detail": "backup_db only supports PostgreSQL..."}`, no stack trace, no console error, no crash |
| Logout → login again → hard reload | Called the real logout endpoint, cleared the session, confirmed redirect to login, logged back in, then reloaded the page entirely | Session and all test data (7 products, customer, supplier) survived intact |
| Windows installer: rebuild → silent install → launch → uninstall → reinstall | Rebuilt with `npm run build:electron` + `npm run dist`, then ran the actual `.exe`/uninstaller with `/S` and inspected the filesystem before/after each step | All four steps completed with exit code 0 / correct file state; **Windows SmartScreen intercepted the unsigned binary on first launch** (see Known Limitations) |
| Electron security hardening | Added `sandbox: true` + `nodeIntegration: false` to both windows (contextIsolation was already on), restricted navigation to local files, external links now open in the OS default browser/mail app instead of inside Electron | Verified via a real launch: correct window title, working IPC round-trip to a real (failing, as expected without real credentials) PostgreSQL connection attempt, no crash |
| No raw tracebacks to the customer | Electron startup failures now log full detail to `%APPDATA%/Smart POS Software/logs/startup.log` and show a short, translated message instead; added a matching `backend/logs/django-error.log` file handler for the desktop Django settings | Verified: a real PostgreSQL auth failure during testing produced a clean log entry, not a dialog full of Python traceback |

### Repeated from v1.0.0 (unchanged, still true)

| Area | How it was verified | Result |
| --- | --- | --- |
| Backend lint / correctness / migrations | `ruff check .`, `manage.py check`, `manage.py makemigrations --check` | Clean, 0 issues, no drift |
| Backend tests | `pytest` — 19 tests (inventory, POS checkout, purchases) | 19/19 passing |
| Frontend types / lint / unit tests | `tsc -b`, `eslint`, `vitest run` | Clean / clean / 23/23 passing |
| Start Menu shortcut | Confirmed present after install | Verified |
| Desktop shortcut | Configured (`createDesktopShortcut: true`) but this dev machine has no per-user Desktop folder at all, so presence/absence can't be confirmed here | Unverified (environment limitation, not a known defect) |

## What was NOT verified, and why

1. **A live PostgreSQL `CREATE ROLE`/`CREATE DATABASE`/`migrate` cycle.** Per
   explicit instruction, this development machine's PostgreSQL instance was
   never touched — no `pg_hba.conf` changes, no trust auth, no superuser
   password requested for the purpose of provisioning a real database here.
   Every backend app was developed and tested against the project's
   documented SQLite fallback (`USE_SQLITE=True`), which exercises the same
   Django ORM code paths but not PostgreSQL-specific behavior. The
   installer's first-launch flow *did* reach the point of attempting a real
   `bootstrap_db` connection (with placeholder credentials), confirming the
   IPC/error-handling chain works — it correctly failed with a clean
   "password authentication failed" message, logged in full to
   `startup.log`.
   **Recommended next step before shipping to a real customer:** run
   `python manage.py bootstrap_db --pg-admin-user postgres --pg-admin-password
   <real password> --json` followed by `migrate` against a real, disposable
   PostgreSQL instance, and re-run the pytest suite with `DATABASE_URL`
   pointed at it.
2. **Installation on a genuinely separate clean machine.** Installed and
   launched on the same machine it was built on, including a full
   uninstall/reinstall cycle. The *presence* of Python 3.14 and PostgreSQL 18
   on this machine was not itself removed to simulate their absence.
3. **Code signing — confirmed necessary, not optional-in-practice.** Windows
   SmartScreen genuinely intercepted the freshly built, freshly installed
   `Smart POS Software.exe` on first launch during this pass (a new binary
   hash has no reputation yet — this recurs on every rebuild until signed).
   A real customer will see this exact warning and must click "More info" →
   "Run anyway." Documented in INSTALLATION.md and DEPLOYMENT_GUIDE.md.
4. **Desktop shortcut creation** — unchanged from v1.0.0, inconclusive on
   this machine (no Desktop folder), not an observed failure.
5. **Automatic/scheduled backups.** The Settings → Backup & Restore screen's
   frequency/retention fields now correctly persist to the database (fixed
   this pass), but nothing actually reads them and runs `backup_db` on a
   schedule yet — no Celery Beat job, no Windows Task Scheduler entry. Manual
   "Back up now" is fully wired and works. v2.0 item.
6. **Field-level audit diffing.** The Activity Log (human-readable action
   summaries) works; a separate structured before/after diff system the
   frontend was originally built expecting does not exist on the backend.
   Now degrades gracefully (empty list) instead of a 404. v2.0 item.

## Note on installer output location history

Two different builds have existed under `desktop/release*/` across this
project's history due to transient Windows file locks (most likely real-time
antivirus scanning a newly-written large executable) blocking a clean
`electron-builder` output-directory reset. **The current, final,
most-up-to-date build is `desktop/release/Smart POS Software Setup 1.0.0.exe`**,
produced by the last `npm run dist` run in this pass, which includes every
fix described above. Any earlier build (including anything that was ever in
`desktop/release2/`) predates these fixes and should be discarded — simply
re-run `npm run build:electron` in `frontend/` and `npm run dist` in
`desktop/` to reproduce it from source at any time.

## Recommended v2.0 items

1. Live-PostgreSQL and clean-machine verification (see above).
2. Code signing for the Windows installer.
3. A truly offline installer (vendor Python wheels for
   `requirements/prod.txt` so first launch doesn't need internet).
4. Wire the automatic-backup schedule UI to a real scheduler (Celery Beat, or
   a Windows Task Scheduler entry created by the installer).
5. Real field-level audit diffing (currently only a human-readable activity
   log exists).
6. Code-split the frontend's largest bundle (`index-*.js`, ~536 kB
   minified) — flagged by Vite's own build output as exceeding the
   recommended chunk size.
7. macOS/Linux desktop packaging, if the business ever needs it (Electron
   and the backend are both cross-platform; only `desktop/main.js`'s
   Windows-specific paths and the NSIS-only `electron-builder` config would
   need generalizing).

## Repository state at handover

All source changes described in CHANGELOG.md are committed and pushed to the
existing GitHub repository. v1.0.0 remains tagged at its original commit
(history and tags are never rewritten); this acceptance-testing pass is
tagged separately as `v1.0.1`, which is the commit actually recommended for
production deployment. See [FINAL_ACCEPTANCE_REPORT.md](FINAL_ACCEPTANCE_REPORT.md)
for the complete, itemized acceptance-test record and production approval.
