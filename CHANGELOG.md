# Changelog

All notable changes to Smart POS Software are documented here.

## [1.0.1] — 2026-07-16

Final production-acceptance pass. No new features — this release is entirely
rebranding, bug fixes found during acceptance testing, and hardening. See
[FINAL_ACCEPTANCE_REPORT.md](FINAL_ACCEPTANCE_REPORT.md) for the full test
record.

### Changed — commercial rebrand

- The software product is now branded **Smart POS Software** everywhere it
  appears as the *product* (installer, window title before setup, the Setup
  Wizard welcome screen, About Software). This is distinct from — and never
  overrides — the customer's own business name/logo, which is collected once
  during First-Run Setup and shown everywhere else (dashboard, sidebar, login
  screen, receipts, reports, window title once configured).
- Added **Settings → About**: product name, "Developed by Engr. Awais
  Farooq", "Powered by Tech Fact Official", and two clickable support email
  addresses (techfactuk@gmail.com, thetechstudyuk@gmail.com) — shown only
  here, nowhere else in the application.
- Electron `productName`/`appId`/installer name updated to match
  ("Smart POS Software Setup 1.0.0.exe").

### Fixed — real bugs found during acceptance testing

- **Notifications crashed the entire app shell.** `GET /notifications/` was
  paginated (`{count, results: [...]}`) but the frontend expected a bare
  array; every authenticated page threw `notifications?.filter is not a
  function` inside `<Topbar>`, caught only by the top-level error boundary.
  Fixed by disabling pagination on that endpoint (it's a small bell-icon
  list, not a paginated table).
- **`markAllNotificationsRead` called the wrong URL** (`/notifications/read-all/`
  with a hyphen; the real route is `read_all/` with an underscore) — every
  "mark all as read" click silently 404'd.
- **The Audit Logs tab 404'd.** The frontend has always expected a
  field-level audit-diff endpoint (`/audit-logs/`) that the backend never
  implemented (only the human-readable Activity Log exists). Now returns an
  empty result set instead of crashing; real field-level audit diffing is a
  v2.0 item.
- **Company Settings only round-tripped about half its fields.** `whatsapp`,
  `business_type`, `receipt_header`, `receipt_footer`, and the printer/
  preferences/backup-schedule sections either didn't exist on the backend
  model or weren't returned in the shape the (already-built) Settings UI
  expected. Extended the `Company` model and rebuilt the settings endpoint to
  serve/accept the full `{company, printer, preferences, backup}` document.
  Logo upload (`Settings → Business Profile → Change logo`) is now wired to a
  real endpoint — it was UI-only before.
- **The First-Run Setup Wizard silently dropped fields.** `business_type`
  was accepted by the API but never saved; `whatsapp`, `email`, `language`,
  `currency`, `receipt_header`, and `receipt_footer` weren't collected by the
  wizard at all despite being part of the intended first-run flow. All six
  now round-trip correctly.
- **Product/category/brand search ignored the per-item custom `aliases`
  field.** The built-in Roman-Urdu/Urdu lexicon (`rice`/`chawal`/`چاول` etc.)
  already worked; a shop's own custom alias for a specific product (e.g. a
  local nickname) silently never matched anything, because `aliases` was
  missing from `search_fields`. Fixed for `products/`, `categories/`, and
  `brands/`.
- **Password-reset emails hard-coded a specific business's name and domain**
  ("Al Shams Traders", `no-reply@alshams.pk`) instead of using the
  configured business name and a generic fallback address — a leftover
  from before this became a white-labelable product.
- Removed a leftover hard-coded default company name (`"Al Shams Traders"`)
  from `Company.get_instance()`'s singleton-creation fallback.

### Changed — error handling and security hardening

- Electron's startup failures (missing Python, PostgreSQL auth failure,
  failed migration, backend server not starting) now show a short,
  professional message and log full technical detail (stack traces, pip/
  Django output) to `%APPDATA%/Smart POS Software/logs/startup.log` — never
  a raw traceback in a dialog box.
- Added a rotating file handler (`backend/logs/django-error.log`) for the
  desktop settings module, mirroring the Electron-side log, so an unexpected
  server error has a persistent trail for support even though the customer
  only ever sees `{"detail": "An unexpected server error occurred.", "code":
  "server_error"}`.
- Both Electron windows now run with `sandbox: true` and `nodeIntegration:
  false` in addition to the existing `contextIsolation: true`; navigation is
  restricted to the app's own local files, and `mailto:`/`https:` links (the
  About screen's support emails) open in the OS default app instead of
  inside Electron.

### Verified (acceptance testing)

Installer rebuilt and re-verified end to end on this machine: silent
install, first launch (fresh `.venv` + dependency install), Windows
SmartScreen intercepts the unsigned binary on first run (expected, already
documented — see below), uninstall, and reinstall over an existing install
all completed without error. Full business-logic walkthrough (products
across all unit types — bag, kg, gram, piece, packet, litre/bottle, carton —
customers, suppliers, purchase receipt, POS checkout, dashboard, reports,
search in English/Urdu/Roman-Urdu, backup, logout/login, and restart
persistence) completed with zero console errors after the fixes above.

### Known limitations (unchanged from 1.0.0, reconfirmed)

- Installer is unsigned; Windows SmartScreen will warn (confirmed
  reproducible during this pass — see FINAL_ACCEPTANCE_REPORT.md).
- Desktop first-launch dependency installation requires one-time internet
  access.
- A live PostgreSQL provisioning run (`bootstrap_db` against a real
  `CREATE ROLE`/`CREATE DATABASE`) was not performed on this development
  machine — see PROJECT_HANDOVER.md.

## [1.0.0] — 2026-07-16

First production release.

### Added

**Backend — every business domain**
- `accounts` — JWT auth (access + refresh with rotation/blacklisting), role-based
  permissions (Owner, Manager, Accountant, Warehouse Manager, Cashier, Sales Staff),
  user management.
- `catalog` — products, categories, brands, units, with English/Urdu/Roman-Urdu
  names and a normalized multilingual search lexicon.
- `inventory` — warehouses, cached stock balances, an append-only stock movement
  ledger, and a single-source-of-truth bag/kg/gram conversion engine with
  negative-stock prevention on outbound movement types.
- `parties` — customers and suppliers with credit limits/payment terms and
  append-only ledgers (asymmetric debit/credit conventions for receivables vs.
  payables).
- `sales` — invoicing, POS checkout (line + order discounts, tax, split
  payments, change calculation, walk-in vs. credit-customer rules), sales returns.
- `purchases` — stock-in receipts with supplier ledger posting, purchase returns.
- `accounting` — expenses, income, cash book summary.
- `reports` / `dashboard` — sales/purchase/inventory aggregations, KPIs, trends.
- `company` — business profile, printer/receipt preferences, backup tracking.
- `activity` — notifications, activity log.
- `setup` — first-run detection and one-time initialization endpoint.
- A PostgreSQL provisioning command (`bootstrap_db`) that creates the
  application database/role from admin-supplied credentials without ever
  touching `pg_hba.conf` or requiring the customer to run SQL by hand.
- `backup_db` / `restore_db` management commands wrapping `pg_dump`/`pg_restore`.
- 19 automated tests covering inventory movements, POS checkout, and purchase
  receipts/returns.

**Frontend**
- Complete UI for every module listed above, in English and Urdu (with
  Roman-Urdu search support), RTL-aware.
- First-Run Setup Wizard: business profile, logo, printer/receipt settings,
  and administrator account creation — gates the entire app until an install
  is configured.
- Retired the mock data adapter as the default; the app now talks to the real
  Django API (`VITE_USE_MOCKS=false`).

**Desktop**
- Electron shell (`desktop/`) that packages the built frontend and the Django
  backend source into a single Windows installer.
- First-launch orchestration: detects/creates a private Python virtual
  environment, installs backend dependencies, prompts once for PostgreSQL
  administrator credentials, provisions the database, runs migrations, then
  starts the backend and loads the UI — no manual steps for the customer.
- NSIS installer with Start Menu shortcut, custom install directory, and
  uninstaller.

**Documentation**
- INSTALLATION.md, USER_MANUAL.md, ADMIN_MANUAL.md, DATABASE_SCHEMA.md,
  API_DOCUMENTATION.md, DEPLOYMENT_GUIDE.md, PROJECT_HANDOVER.md.

### Fixed
- Backend test suite was previously collecting 0 tests (files were named
  `tests.py`, but the project's pytest configuration only discovers
  `test_*.py`/`*_test.py`); renamed to match and confirmed all tests execute.
- Removed tracked build artifacts (`*.tsbuildinfo`) that should never have
  been committed.

### Known limitations (see PROJECT_HANDOVER.md for full detail)
- The Windows installer is unsigned — Windows SmartScreen will warn on first
  run until a code-signing certificate is purchased and configured.
- Desktop first-launch dependency installation requires one-time internet
  access to install Python packages; fully offline installs are a v2.0 item.
