# Changelog

All notable changes to Al Shams Traders ERP & Smart POS are documented here.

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
