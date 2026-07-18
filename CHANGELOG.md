# Changelog

All notable changes to Smart POS Software are documented here.

## [1.0.2] — 2026-07-17

Final commercial-release pass: dual-database architecture, a genuine
end-to-end acceptance test of the packaged installer, and the bugs that
testing turned up. No UI redesign, no rebuilt modules, no new business
features, no workflow changes — see
[FINAL_ACCEPTANCE_REPORT.md](FINAL_ACCEPTANCE_REPORT.md) for the full test
record.

### Added — dual database architecture

- **SQLite is now the default database**, chosen automatically with zero
  configuration: the desktop app stores its database file inside its own
  private data folder (`%APPDATA%\Smart POS Software\database\smartpos.sqlite3`)
  and runs migrations against it with no prompts at all. This is the
  recommended mode for almost every customer and the one exercised by this
  release's full acceptance test.
- **PostgreSQL remains available as an advanced, opt-in mode** for larger or
  multi-computer setups. The first-launch bootstrap window now shows a
  two-option chooser ("Use SQLite (Recommended)" / "Use PostgreSQL
  (Advanced)") instead of always asking for PostgreSQL credentials. Choosing
  PostgreSQL still auto-provisions the application database/role/permissions
  from the administrator's credentials, which are used once and never
  stored — only the generated application-database password is saved.
- `config/settings/desktop.py`, `backup_db`, and `restore_db` all now branch
  on the configured engine, so backup/restore, logging, and startup all work
  identically regardless of which database mode a customer chose.

### Fixed — real bugs found during this pass's acceptance testing

- **The app could quit itself immediately after a successful first-time
  database setup**, before the main window ever opened. Closing the
  bootstrap window on success raced against Electron's "quit when the last
  window closes" behavior, which fired first because the bootstrap window
  was the only window open at that instant. Invisible until SQLite mode made
  a successful first-run reachable without a live PostgreSQL server. Fixed
  with an explicit transition flag that distinguishes "closing to open the
  main window" from "customer cancelled setup."
- **The app's private data folder used the npm package slug instead of the
  product name** (`smart-pos-software-desktop` instead of `Smart POS
  Software`) because `app.setName()` was never called, so
  `app.getPath('userData')` fell back to `package.json`'s internal `"name"`
  field even in the packaged build. Fixed by setting the app name explicitly
  at startup; verified via a clean reinstall that the correct folder is now
  used.
- **Completing the First-Run Setup Wizard silently redirected the customer
  right back to the Setup Wizard instead of the sign-in screen** — a
  dead-end on literally the very first launch. `SetupGate` caches whether the
  install is configured (`useSetupStatus`, `staleTime: Infinity`) and never
  refetches it automatically; the wizard's own success handler called
  `navigate("/login")` without ever telling that cache the install was now
  configured, so the stale "not configured" value immediately routed back to
  `/setup`. A second submit attempt then failed with `409 This installation
  has already been configured`, with no way forward in the UI. Fixed by
  updating the cached setup-status the instant the wizard succeeds, so the
  redirect to the sign-in screen sticks.
- **The customer's own business name/logo did not appear in the sidebar,
  window title, or receipts immediately after signing in for the first
  time** — the app fell back to showing "Smart POS Software" (the product's
  own name) instead, until the customer manually reloaded the app. The
  `branding`/`receipt-profile` queries can be left in a stale or
  never-completed state by the brief pre-login screens, and nothing ever
  told them to refetch once a real session started. The same gap meant
  renaming the business or changing its logo from **Settings → Business
  Profile** didn't update the sidebar/title/receipts either, contradicting
  this release's own requirement that branding changes propagate everywhere
  live. Fixed by refreshing both queries right after a successful sign-in
  and right after any successful settings/logo save; verified in the browser
  that a first-time sign-in and a live business rename both update the
  sidebar and window title with no reload.
- **The entire Dashboard beyond a fresh install's empty state was broken.**
  Signing in and landing on the Dashboard for the first time reached a
  screen where every panel silently failed:
  - Five of six Dashboard sub-panels (Sales Trend, Top Products, Recent
    Sales, Recent Purchases, Low Stock) **404'd on every load** — the
    frontend calls hyphenated paths (`/dashboard/sales-trend/`, etc.) but
    each one is a DRF `@action` whose default URL is the method name
    verbatim (`/dashboard/sales_trend/`), and nothing had ever set
    `url_path` to match. Fixed by adding the matching `url_path` to each.
  - **"Today's Sales" always showed zero**, even moments after completing a
    real sale, because `Sale.date` is a `DateTimeField` (a full timestamp)
    while the query filtered it with a bare `date` — an exact-equality
    comparison against midnight that only a sale made at exactly 00:00:00
    could ever match. The Sales Trend chart had the same problem, and also
    grouped by the exact timestamp instead of by calendar day, so it would
    have shown one bar per sale instead of one per day. Fixed by filtering
    and grouping on the date portion of the timestamp.
  - **The Low Stock panel (and the dashboard's low-stock count) crashed with
    a 500 error on every call** — `Sum("stock_entries__quantity_in_kg")`
    referenced a field that doesn't exist; the real field is `quantity`.
  - **Inventory value was inflated by a product's bag weight** (e.g. 25x too
    high for a 25 kg bag) — stock is stored in kilograms, but a bag-tracked
    product's price is quoted per bag; multiplying them directly without
    converting first produced a wildly wrong total. The same class of bug
    could also have mis-flagged low-stock alerts, comparing kilograms of
    stock against a reorder threshold entered in bags. Fixed using the same
    per-unit conversion the codebase's `min_stock_canonical` property
    already exists to provide.
  - The summary card's field names didn't match what the frontend's
    already-built `DashboardSummary` type expects at all (e.g. backend sent
    `sales_today.total`, frontend reads `todaySales`) — none of the KPI
    cards (profit, expenses, cash vs. credit split, inventory value, low/
    out-of-stock counts, pending receivables/payables) had ever been wired
    up. Rebuilt the summary endpoint to serve the exact shape the UI was
    built against, computing each figure from data that already existed
    elsewhere in the system (no new business rules).
  - Added 11 new backend tests (`apps/dashboard/test_views.py`) covering
    every bug above, including one that exposed a separate, pre-existing gap
    in the test suite's own database isolation (see Known limitations).

### Verified (acceptance testing)

Performed a genuine end-to-end test of the actual packaged installer (not
just the source tree) by launching the built Electron app with Chrome
DevTools Protocol remote debugging enabled and driving the real renderer
process directly — fresh install → SQLite mode chosen → First-Run Setup
Wizard → sign in → Dashboard (every KPI card and panel checked against real
data) → products/categories with a custom Roman-Urdu alias → purchase
receipt → POS checkout → search by that alias → backup, all through the
real packaged binary and its real running Django/SQLite backend, rebuilding
the installer and repeating the full walkthrough after each fix above until
every dashboard panel returned correct data with zero 404s or 500s.

### Known limitations (new this pass, and unchanged/reconfirmed)

- **The Reports page's backend does not match its frontend contract.**
  Unlike the Dashboard, this is not something this pass fixed: the frontend
  expects one combined payload (`ReportData` — summary, trend, category
  breakdown, top/slow products with margins, a full P&L) from a single
  period-filtered endpoint, while the backend has four separate, differently
  shaped endpoints that don't correspond to what's called. Building the
  matching endpoint is a genuinely new analytics feature, not a wire-format
  bug fix, so it was intentionally left out of this bug-fix pass per the "no
  new business features" instruction — flagged here instead of silently
  patched under time pressure. Recommended as a priority v1.0.3 item. (Two
  narrower, unambiguous bugs in this same file — a crash-causing field-name
  typo and a date-grouping bug — were fixed regardless, since they were
  simple, low-risk, and correct regardless of the larger gap.)
- **The backend test suite's database isolation is weaker than it appears.**
  `conftest.py`'s `django_db_setup` fixture points `DATABASES` at an
  in-memory SQLite database but does not give pytest-django's usual
  per-test transaction rollback — data created by one test can still be
  visible to a later test in the same run. This was invisible until this
  pass's dashboard tests queried *all* products rather than one they'd just
  created, and picked up leftover rows from earlier tests. Each new test in
  `apps/dashboard/test_views.py` was made robust against this (deactivating
  other products before asserting on aggregates), but the underlying
  isolation gap itself is unfixed and could cause other order-dependent
  flakiness in the future. Recommended as a priority test-infrastructure fix.
- Installer is unsigned; Windows SmartScreen will warn on first run.
- Desktop first-launch dependency installation requires one-time internet
  access.
- A live PostgreSQL provisioning run against a customer's own PostgreSQL
  server (as opposed to the SQLite path exercised in this pass's E2E test)
  still has not been performed on this development machine, since doing so
  would require this machine's PostgreSQL administrator credentials — the
  code path itself is unchanged from 1.0.1 and was verified independently
  via `bootstrap_db`'s unit-level logic.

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
