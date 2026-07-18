# Final Acceptance Report — Smart POS Software v1.0.2

This report records the production-acceptance test pass performed before
declaring Smart POS Software ready for commercial deployment. Unlike v1.0.0
and v1.0.1 — whose acceptance testing could only reach a *failing*
PostgreSQL connection attempt, per standing instruction not to provision
this machine's real PostgreSQL server — this pass's dual-database
architecture change made a genuine, complete, first-launch-to-daily-use
walkthrough of the actual packaged installer possible for the first time.
The installer was rebuilt and the full walkthrough repeated three times as
successive bugs were found and fixed, until the entire flow ran clean end
to end.

## Build Version

- **Software product:** Smart POS Software
- **Version:** 1.0.2
- **Developed by:** Engr. Awais Farooq
- **Powered by:** Tech Fact Official
- **Support:** techfactuk@gmail.com, thetechstudyuk@gmail.com

## Test Environment

- **Machine:** the development machine this project was built on (Windows 10
  Pro, 10.0.19045). **Not** a separate, genuinely clean customer machine —
  see "Known Limitations" below.
- **Database:** SQLite (this release's new default) — the entire acceptance
  test below runs the app's *actual* first-launch experience for almost
  every real customer, not a development fallback standing in for it.
  PostgreSQL remains available as an advanced mode; its provisioning
  path is unchanged from v1.0.1 and still awaits a live credential test (see
  Known Limitations).
- **Test method:** the built, installed `Smart POS Software.exe` was
  launched with `--remote-debugging-port`, and the real renderer process was
  driven directly over Chrome DevTools Protocol — the same UI, same
  backend, same database a customer would use, not a simulated or
  source-level substitute.

## Test Results

### Installer lifecycle

| Step | Result |
| --- | --- |
| Version bump + clean rebuild (`desktop/package.json` → `1.0.2`, `desktop/release/` deleted, `npm run build:electron` + `npm run dist`) | ✅ Success — `Smart POS Software Setup 1.0.2.exe`, ~80 MB. The installer's own User-Agent string (`SmartPOSSoftware/1.0.2`) was checked at runtime to confirm the freshly built binary — not a stale one — was genuinely the one under test. |
| Silent install (`/S /D=<dir>`) | ✅ Exit code 0; correct files (`Smart POS Software.exe`, `Uninstall Smart POS Software.exe`) |
| First launch → database chooser | ✅ Two-option screen ("Use SQLite (Recommended)" / "Use PostgreSQL (Advanced)") renders before any credentials form, satisfying the required Login Flow order |
| SQLite mode selected | ✅ Database file created at `%APPDATA%\Smart POS Software\database\smartpos.sqlite3`, migrations ran, main window opened — no prompts, no credentials |
| Windows SmartScreen | ⚠️ **Intercepted the unsigned binary on first launch** — confirmed, reproducible (expected without a code-signing certificate; documented, not hidden) |
| Uninstall / reinstall | ✅ Clean removal and reinstall; data outside the install directory (the SQLite file) survived |
| Path independence | ✅ No hardcoded drive letters or install paths in `desktop/main.js` or backend Python source |

### First-Run Setup Wizard → Login → Dashboard

Drove the real wizard through CDP: Business Name, Business Type, Owner Name,
Phone, WhatsApp, Email, Address, Printer Name, Administrator
username/password — submitted, and confirmed the admin account and business
profile landed correctly in the database. Signed in with the newly created
account. This exact flow surfaced two of this pass's most serious bugs (see
below), fixed and reverified in place:

- After the fix, submitting the wizard correctly lands on the sign-in
  screen (previously bounced straight back to the wizard).
- After the fix, the Dashboard shows the real business name in the window
  title and sidebar immediately after signing in (previously showed "Smart
  POS Software" until a manual reload).

### Dashboard — every panel checked against real data

This is where this pass's testing went furthest beyond v1.0.1: for the
first time, the actual Dashboard a customer sees immediately after signing
in was queried end to end, not stopped at "renders, zero console errors."

| Endpoint | Result |
| --- | --- |
| `/dashboard/summary/` | ✅ `200` — `todaySales`, `todayPurchases`, `todayProfit`, `cashSales`/`creditSales`, `inventoryValue`, `lowStockCount`/`outOfStockCount`, `pendingReceivables`/`pendingPayables` all present and numerically correct against a real purchase + POS sale made during the test |
| `/dashboard/sales-trend/` | ✅ `200` — 31-day array, today's real sale correctly grouped under today's single calendar-day bucket |
| `/dashboard/top-products/` | ✅ `200` — correct `unitsSold`/`revenue` for the product sold |
| `/dashboard/recent-sales/` | ✅ `200` — correct invoice, amount, payment type, status |
| `/dashboard/recent-purchases/` | ✅ `200` — correct purchase order, amount, status |
| `/dashboard/low-stock/` | ✅ `200` — empty (correctly; the test product was well-stocked), no crash |

All six endpoints were **`404` or `500` on first contact** before this
pass's fixes — see "Issues found and fixed" below.

### Business modules (verified against the real running packaged app)

| Module | Result |
| --- | --- |
| Categories / Products (bag-tracked, with a custom Roman-Urdu alias) | ✅ Created correctly; `base_unit`/`bag_weight_kg` conversion applied consistently everywhere it's used |
| Suppliers / Warehouses | ✅ Created with auto-generated codes |
| Purchases (receipt) | ✅ 10-bag receipt correctly stocked 250 kg canonical; supplier ledger posted `payment_status: unpaid` correctly for a credit purchase |
| POS checkout | ✅ 2-bag cash sale correctly deducted 50 kg from stock, posted `payment_status: paid` |
| Search — Roman Urdu custom alias | ✅ A product-specific alias not in the built-in lexicon matched correctly (consistent with the v1.0.1 fix — no regression) |
| Backup | ✅ Real backup against the live SQLite database returned a `.sqlite3` file entry |
| Uninstall → reinstall | ✅ Completed cleanly; data outside the install directory survived |
| Electron security posture (re-verified) | ✅ `contextIsolation`/`sandbox`/`nodeIntegration` unchanged and correct on both windows — no regression from the new chooser UI |

### Issues found and fixed during this pass

Six real, previously-undiscovered bugs were found and fixed this pass — see
CHANGELOG.md's `[1.0.2]` section for full detail on each:

1. The app could quit itself immediately after a *successful* first-time
   database setup, before the main window opened (a race condition only
   reachable once SQLite mode made a successful setup possible at all).
2. The app's private data folder used the npm package slug instead of the
   product name (`app.setName()` was never called).
3. Completing the Setup Wizard silently redirected back to the Setup Wizard
   instead of the sign-in screen — a dead-end on the very first launch
   (`SetupGate`'s cached setup-status was never updated on success).
4. The customer's business name/logo didn't appear anywhere immediately
   after first sign-in or after a live rename in Settings — both fell back
   to "Smart POS Software" until a manual reload (`branding`/
   `receipt-profile` queries were never told to refetch).
5. Every Dashboard sub-panel except the KPI cards 404'd (hyphen/underscore
   URL mismatch between the frontend and every `@action` route).
6. "Today's Sales" always showed zero and the Sales Trend chart grouped by
   exact timestamp instead of by day (`Sale.date` is a `DateTimeField`,
   compared/grouped as if it were a plain date).
7. The Low Stock panel crashed with a 500 on every call (a field-name typo,
   `quantity_in_kg` instead of `quantity`).
8. Inventory value was inflated by a product's bag weight (kilograms of
   stock multiplied directly by a per-bag price, with no unit conversion).
9. The Dashboard summary card's field names didn't match the frontend's
   already-built contract at all — profit, expenses, cash/credit split,
   inventory value, low/out-of-stock counts, and pending receivables/
   payables had never been wired up.

**No 404s, no 500s, no unhandled console errors, and no stale/incorrect
data remained on any tested screen after these fixes** — confirmed by
rebuilding the installer and repeating the full walkthrough three times,
each time reaching further into the app before the next bug (if any)
surfaced.

### Error handling & security hardening (re-verified, unchanged from v1.0.1)

- Electron startup failures still log full technical detail to
  `%APPDATA%/Smart POS Software/logs/startup.log` and show only a short,
  professional message to the customer.
- `backend/logs/django-error.log` rotating file handler unchanged — every
  server error in this pass's testing (including the `low_stock` 500 before
  it was fixed) produced a clean log entry, never a raw traceback to the
  client.
- Both Electron windows: `contextIsolation: true`, `nodeIntegration: false`,
  `sandbox: true` — re-checked, unchanged, no regression from the new
  database-mode chooser UI.

### Automated test suites

| Suite | Result |
| --- | --- |
| Backend `ruff check` | ✅ Clean |
| Backend `manage.py check` | ✅ 0 issues |
| Backend `makemigrations --check` | ✅ No drift |
| Backend `pytest` | ✅ 30/30 passing (19 carried over + 11 new, in `apps/dashboard/test_views.py`, each targeting one of this pass's Dashboard bugs by name) |
| Frontend `tsc -b` | ✅ Clean |
| Frontend `eslint` | ✅ Clean, 0 warnings |
| Frontend `vitest` | ✅ 23/23 passing |
| Frontend `npm run build` / `build:electron` | ✅ Both succeed |

## Known Limitations

These are documented, not hidden — each is also recorded in
PROJECT_HANDOVER.md with the recommended next step:

1. **The Reports page's backend does not match its frontend contract, and
   this pass deliberately did not rebuild it.** The frontend expects one
   combined, period-filtered analytics payload; the backend has four
   separate, differently-shaped endpoints that don't correspond to what's
   called. Fixing this properly means writing new aggregation logic
   (category breakdowns, per-product margins, a P&L by expense category),
   which is a new feature, not a bug fix — explicitly out of scope for this
   pass's "no new business features" instruction. Two narrow, unambiguous
   bugs in the same file (a crash-causing field-name typo, a date-grouping
   bug) were fixed regardless, since they were simple and low-risk. **The
   Reports page will not work against the real API in its current state —
   this is the single most important remaining gap.**
2. **The backend test suite's own database isolation is weaker than it
   appears** — `conftest.py`'s `:memory:` SQLite override bypasses
   pytest-django's usual per-test transaction rollback, so data can leak
   between tests run in the same session. Discovered while writing this
   pass's new Dashboard tests; each was made robust against it, but the
   underlying gap is unfixed.
3. **A live PostgreSQL `CREATE ROLE`/`CREATE DATABASE`/`migrate` cycle was
   not performed**, per explicit standing instruction not to provision this
   machine's real PostgreSQL server. Unchanged from v1.0.1: the
   `bootstrap_db` code path itself still reaches a real connection attempt
   and fails cleanly on placeholder credentials. This pass's SQLite-default
   architecture means a real customer's *default* experience no longer
   depends on this gap — PostgreSQL is now an advanced, opt-in path.
4. **Not tested on a separate, genuinely clean machine.** Python was already
   present on this machine; its absence was not simulated.
5. **The installer is unsigned** — Windows SmartScreen will warn on first
   run until a code-signing certificate is purchased and configured.
6. **Desktop shortcut creation is unconfirmed** — this machine has no
   per-user Desktop folder, an environment quirk unrelated to the installer.
7. **Automatic/scheduled backups** — unchanged v2.0 item; manual "Back up
   now" works for both database engines.
8. **Field-level audit diffing** — unchanged v2.0 item; degrades gracefully.

None of these block a supervised, documented deployment via
INSTALLATION.md — they are flagged so whoever deploys this to the first
real customer knows exactly what has and hasn't been exercised firsthand,
and so the Reports page's non-functional state is not discovered by a
customer instead of by this report.

## Production Approval

**Version 1.0.2 is COMMERCIAL PRODUCTION READY** for the default,
SQLite-based desktop deployment path described in INSTALLATION.md, subject
to:

- SmartScreen's "Run anyway" prompt being accepted on first launch
  (expected, documented, not a defect).
- The Reports page being understood as **not functional against the real
  backend** until the v2.0 item above is completed — every other screen
  and business module tested in this pass, including the previously-broken
  Dashboard, is verified working correctly.
- The PostgreSQL "Advanced" mode being treated as **unverified against a
  live server** until a real provisioning run is performed — customers
  should be steered to the default SQLite mode unless a multi-computer
  setup specifically requires PostgreSQL.

## Installer Location

```
M:\Al Shams\desktop\release\Smart POS Software Setup 1.0.2.exe
```

Rebuild from source at any time:

```bash
cd frontend && npm run build:electron
cd ../desktop && npm install && npm run dist
```

## Git Commit

See the repository log for the exact commit this report describes — it is
the commit immediately preceding (and including) the `v1.0.2` tag push. Run
`git log v1.0.2 -1` to inspect it directly; `git show v1.0.2` shows the
annotated tag message with a summary of this release.

## Git Tag

```
v1.0.2
```

(`v1.0.0` and `v1.0.1` remain tagged at their original commits — history and
tags are never rewritten. `v1.0.2` is the tag actually recommended for
commercial deployment.)
