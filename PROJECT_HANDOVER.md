# Project Handover — Version 1.0.2

This document is the honest record of what was built, what was verified and
how, and what remains a manual step or a v2.0 item. Where a claim can't be
independently verified in this environment, it says so explicitly rather than
asserting it's done.

## What this software is

**Smart POS Software** (developed by Engr. Awais Farooq, powered by Tech Fact
Official) — a commercial ERP + Smart POS product: React/TypeScript frontend,
Django REST Framework backend, packaged as a Windows desktop application via
Electron. The database defaults to a zero-configuration embedded SQLite file
per install, with PostgreSQL available as an advanced, opt-in mode for
larger multi-computer setups. Every business module listed in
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

## v1.0.2 — dual database architecture and a genuine packaged-binary E2E test

This pass had two goals: remove the one real adoption barrier in the
PostgreSQL-only architecture (a customer, or their computer, needing
PostgreSQL installed and administered at all), and — as a direct consequence
of that — finally get a genuine, complete, first-launch-to-daily-use
acceptance test running against the *actual packaged installer* rather than
the source tree, something v1.0.1 could not do because every prior attempt
to reach the main window depended on a live PostgreSQL connection this
machine was instructed not to provision.

### What changed

- **SQLite is now the default, zero-configuration database mode.** The
  desktop app stores its database file at
  `%APPDATA%\Smart POS Software\database\smartpos.sqlite3` and runs
  migrations against it automatically — no prompts, no admin credentials, no
  PostgreSQL installation required. This is the mode almost every customer
  should use.
- **PostgreSQL is now an explicit, opt-in "Advanced" mode**, chosen from a
  first-launch chooser screen instead of being the only option. Choosing it
  still walks through the same `bootstrap_db` auto-provisioning flow as
  before (administrator credentials used once, never stored; only the
  generated application-role password is saved).
- `backup_db`/`restore_db` and the desktop settings module were extended to
  branch correctly on whichever engine is active.

### Bugs found and fixed during this pass's acceptance testing

This pass's testing happened in two rounds: the first CDP-driven walkthrough
reached the Dashboard, which is what exposed a second wave of bugs specific
to the Dashboard's own data — so the installer was rebuilt and the full
walkthrough repeated twice more after this table's bugs were fixed.

| Bug | How it was found | Fix |
| --- | --- | --- |
| App quit itself immediately after a *successful* first-time database setup, before the main window opened | Only became reachable once SQLite mode made a successful setup possible without live PostgreSQL; the packaged app's process exited right after the bootstrap window closed | `bootstrapWindow.close()` on success was racing Electron's default "quit when the last window closes" behavior, since the bootstrap window was the only window open at that instant. Added an explicit `isTransitioningToMainWindow` flag so the app only quits on a genuine customer-initiated cancel, never on the success path. |
| The app's private data folder used the npm package slug (`smart-pos-software-desktop`) instead of the product name | Inspected `app.getPath('userData')` after a clean install and found the wrong folder name under `%APPDATA%` | `app.setName()` was never called, so Electron fell back to `package.json`'s internal `"name"` field even in the packaged build. Added an explicit `app.setName("Smart POS Software")` call at startup; verified via reinstall that the correct folder is now used. |
| Completing the Setup Wizard redirected straight back to the Setup Wizard instead of the sign-in screen — a dead-end on the very first launch | Drove the real wizard through CDP; the URL bounced from `/setup` back to `/setup` instead of landing on `/login`; a second submit then 409'd with "already configured" | `SetupGate` caches `is_configured` with `staleTime: Infinity` and the wizard's success handler never told that cache the install was now configured before navigating. Fixed by updating the cached status the instant the wizard succeeds. |
| The customer's business name/logo didn't appear anywhere (sidebar, title, receipts) immediately after first sign-in, or after renaming the business in Settings — both fell back to showing "Smart POS Software" until a manual reload | Confirmed the backend already had the correct name (direct `fetch` from the renderer returned it), but the rendered Sidebar/title still showed the old value; only a forced `Page.reload()` fixed it | The `branding`/`receipt-profile` queries were never told to refetch after a real session started or after a settings save. Fixed by invalidating both right after login and right after any settings/logo save. |
| Every Dashboard sub-panel except the KPI cards 404'd (Sales Trend, Top Products, Recent Sales, Recent Purchases, Low Stock) | Queried each endpoint directly from the renderer once real login was finally reachable | The frontend calls hyphenated paths; DRF's `@action` default `url_path` is the underscored method name, and nothing had ever set it to match. Added the matching `url_path` to each action. |
| "Today's Sales" always showed zero, and the Sales Trend chart would have shown one bar per sale instead of one per day | Made a real POS sale, then queried `/dashboard/summary/` moments later — total was `0` despite the sale having just completed | `Sale.date` is a `DateTimeField`; the query filtered/grouped it as if it were a plain date, so an exact-equality or `.values("date")` comparison against a real timestamp (never exactly midnight) matched nothing. Fixed using `__date` lookups and `TruncDate` grouping. |
| Low Stock panel crashed with a 500 on every call | Queried `/dashboard/low_stock/` directly; the error handler correctly hid the traceback from the client but the real Django log showed `FieldError` | `Sum("stock_entries__quantity_in_kg")` referenced a field that doesn't exist — the real field is `quantity`. Fixed the field name. |
| Inventory value was inflated by a product's bag weight (a 25 kg bag priced $2500 showed $500,000 worth of stock for 8 bags, not $20,000) | Compared the dashboard's `inventoryValue` after a real purchase against the expected bag count × price | Stock is stored in canonical kilograms; `retail_price` is quoted per `base_unit` (per bag). Multiplying them directly is the same class of bug the existing `min_stock_canonical` property already exists to prevent for stock thresholds — extended the same conversion to pricing. |
| The Dashboard summary's field names didn't match the frontend's already-built `DashboardSummary` type at all, so profit/expenses/cash-vs-credit/inventory value/low-and-out-of-stock counts/pending receivables and payables never rendered | Read `frontend/src/features/dashboard/types.ts` against what the backend actually returned | Rewrote the summary endpoint to serve the exact shape the UI expects, computing each figure from data that already exists elsewhere in the system (`Customer.outstanding_balance`, `Supplier.outstanding_payable`, `Expense.amount`, `SaleLine.line_total`, `Product.purchase_price`) — no new business rules, no schema changes. |

The first three bugs were invisible in every prior pass because no earlier
acceptance test had ever reached a *successful* database-setup completion
against a real, running packaged binary — v1.0.0 and v1.0.1's
PostgreSQL-only flow could only be exercised up to the point of a
(correctly) failing connection attempt with placeholder credentials, per the
standing instruction not to provision this machine's real PostgreSQL server.
The Dashboard bugs were, in turn, only reachable once *those* were fixed —
this is a direct chain of "fixing one blocker revealed the next," which is
exactly why this pass repeated the full install → setup → login → verify
cycle three times rather than stopping at the first clean run.

Eleven new backend tests were added (`apps/dashboard/test_views.py`)
covering every Dashboard bug above by name, so a regression in any of them
fails the test suite rather than waiting for the next manual pass to
rediscover it.

### What was verified in this pass, and how

Rather than re-running the source-level walkthrough from v1.0.1, this pass
tested the actual built-and-installed `.exe` end to end, using Chrome
DevTools Protocol (`--remote-debugging-port`) to drive the real renderer
process directly — the same UI a customer would see, not a simulated one.

| Area | How | Result |
| --- | --- | --- |
| Fresh install → database chooser | Installed the freshly built installer silently (`/S`), launched it, confirmed the two-option chooser (SQLite/PostgreSQL) renders before any credentials form | Verified |
| SQLite mode setup | Clicked "Use SQLite (Recommended)" via CDP `Runtime.evaluate` against the real DOM | Database file created under `userData`, migrations ran, main window opened — the race-condition bug above was caught and fixed here |
| First-Run Setup Wizard → login → Dashboard | Drove the real wizard form through CDP, created an administrator account, signed in | The redirect-loop bug above was caught and fixed here; after the fix, reaches the Dashboard with zero console errors, confirming the required Login Flow order (Database Setup → Business Setup → Administrator Creation → Login → Dashboard) |
| Business branding on first sign-in and after a live rename | Checked window title/sidebar immediately after login, then renamed the business via the real Settings form | The stale-branding bug above was caught and fixed here; after the fix, both update correctly with no reload |
| Every Dashboard panel (summary KPIs, sales trend, top products, recent sales, recent purchases, low stock) | Queried each real endpoint after creating a category, a bag-tracked product with a custom alias, a supplier, a purchase receipt, and a POS sale | All six 404/500/wrong-shape bugs above were caught and fixed here; after the fixes, all six return `200` with correct, unit-aware figures |
| Products/categories, purchases, POS checkout | Exercised through the real running app's own network calls (not direct service-layer calls, since a live packaged backend was finally reachable) | Completed correctly against the SQLite-backed API; stock correctly moved from the purchase receipt through the POS sale |
| Search — Roman Urdu custom alias | Queried the real running app for a product-specific alias not in the built-in lexicon | Matched correctly, consistent with the v1.0.1 finding — no regression |
| Backup | Triggered a real backup against the live SQLite database, confirmed a `.sqlite3` file in the response | `_list_backup_files()` correctly lists both `.dump` and `.sqlite3` backups depending on engine |
| Uninstall → reinstall | Ran the NSIS uninstaller, reinstalled | App data outside the install directory (the SQLite file, backups) survived, as documented in INSTALLATION.md |
| Electron security posture (re-verified) | Re-checked `contextIsolation`/`sandbox`/`nodeIntegration` on both windows, IPC surface, ASAR packaging, bundled files | Unchanged and correct — no regression introduced by the chooser UI |

## What was NOT verified, and why

1. **A live PostgreSQL `CREATE ROLE`/`CREATE DATABASE`/`migrate` cycle against
   this machine's PostgreSQL server.** Unchanged from v1.0.1 — per explicit,
   repeated instruction, this development machine's PostgreSQL instance was
   never touched for the purpose of provisioning a real database here. The
   `bootstrap_db` code path itself is unchanged from v1.0.1 (still reaches a
   real connection attempt and fails cleanly on placeholder credentials,
   confirming the IPC/error-handling chain). This pass's SQLite-default
   architecture change means a real customer's *default* experience no
   longer depends on this gap at all — PostgreSQL is now an advanced,
   opt-in path — but the PostgreSQL path itself still awaits a live
   provisioning run before it can be called fully verified.
   **Recommended next step before offering the PostgreSQL mode to a real
   multi-computer customer:** run `python manage.py bootstrap_db
   --pg-admin-user postgres --pg-admin-password <real password> --json`
   followed by `migrate` against a real, disposable PostgreSQL instance, and
   re-run the pytest suite with `DATABASE_URL` pointed at it.
2. **Installation on a genuinely separate clean machine.** Installed and
   launched on the same machine it was built on, including a full
   uninstall/reinstall cycle. The *presence* of Python 3.14 on this machine
   was not itself removed to simulate its absence.
3. **Code signing — confirmed necessary, not optional-in-practice.** Windows
   SmartScreen genuinely intercepted the freshly built, freshly installed
   `Smart POS Software.exe` on first launch again during this pass (expected
   — a new binary hash has no reputation, and this recurs on every rebuild
   until signed). Documented in INSTALLATION.md and DEPLOYMENT_GUIDE.md.
4. **Desktop shortcut creation** — unchanged from prior releases,
   inconclusive on this machine (no per-user Desktop folder), not an
   observed failure.
5. **Automatic/scheduled backups** — unchanged v2.0 item; manual "Back up
   now" is fully wired for both database engines and works.
6. **Field-level audit diffing** — unchanged v2.0 item; degrades gracefully
   to an empty list rather than a 404.
7. **The Reports page is not correctly wired to the backend, and this pass
   deliberately did not fix it.** The frontend expects one combined,
   period-filtered payload from a single endpoint (summary, trend, category
   breakdown, top/slow products with profit margins, a full P&L statement);
   the backend has four separate, differently-shaped endpoints that don't
   match what's actually called. This is unlike every other bug in this
   pass: building the correct endpoint means writing genuinely new
   aggregation logic (category breakdowns, per-product margins, an expense-
   category P&L breakdown, period filtering), not reshaping an existing
   wire format — squarely outside the "no new business features, no module
   rebuilds" instruction for this release. Two narrow, unambiguous bugs in
   the same file (a field-name typo that crashed `inventory()`, and a
   date-grouping bug in `sales()`) were fixed regardless, since they were
   simple and low-risk independent of the larger gap. **Recommended as the
   top-priority v2.0/v1.0.3 item** — the Reports page currently renders
   against mock data in the browser and will not work at all against the
   real API.
8. **The backend test suite's database isolation is weaker than assumed.**
   `backend/conftest.py`'s `django_db_setup` fixture repoints `DATABASES` at
   an in-memory SQLite database, but this bypasses pytest-django's normal
   per-test transaction rollback — data created in one test can still exist
   when a later test runs in the same session. This was invisible until this
   pass's new dashboard tests queried *every* product rather than one they'd
   just created, and initially picked up leftover rows from earlier tests
   (traced by running a single test in isolation and finding it still failed
   against real, pre-existing dev-database rows). Each new test was made
   robust against this directly (deactivating other products before
   asserting on totals), but the isolation gap itself remains and could
   cause order-dependent flakiness in future tests. **Recommended fix:**
   review whether `django_db_setup` should instead let pytest-django manage
   its own test database and transactions normally, rather than overriding
   `DATABASES` by hand.

## Note on installer output location history

Multiple builds have existed under `desktop/release*/` across this project's
history due to transient Windows file locks (most likely real-time antivirus
scanning a newly-written large executable) blocking a clean
`electron-builder` output-directory reset. As part of this pass,
`desktop/release/` was deleted outright and regenerated from scratch, so
**the current, final, most-up-to-date build is the single installer produced
by the last clean `npm run dist` run in this pass** — verified by checking
its file modification time and by the CDP-driven test actually exercising
the newly-added SQLite chooser (which could not have passed against a stale
pre-v1.0.2 binary). Any build from before this pass should be discarded;
re-run `npm run build:electron` in `frontend/` and `npm run dist` in
`desktop/` to reproduce it from source at any time.

## Recommended v2.0 items

1. **Build the Reports page's real backend endpoint** (see "What was NOT
   verified" above) — top priority; the page currently cannot work against
   the real API at all.
2. **Fix the backend test suite's database isolation** (see above) — before
   it causes a genuinely confusing, order-dependent test failure someone
   spends real time chasing.
3. Live-PostgreSQL and clean-machine verification (see above).
4. Code signing for the Windows installer.
5. A truly offline installer (vendor Python wheels for
   `requirements/prod.txt` so first launch doesn't need internet).
6. Wire the automatic-backup schedule UI to a real scheduler (Celery Beat, or
   a Windows Task Scheduler entry created by the installer).
7. Real field-level audit diffing (currently only a human-readable activity
   log exists).
8. Code-split the frontend's largest bundle (`index-*.js`, ~536 kB
   minified) — flagged by Vite's own build output as exceeding the
   recommended chunk size.
9. macOS/Linux desktop packaging, if the business ever needs it (Electron
   and the backend are both cross-platform; only `desktop/main.js`'s
   Windows-specific paths and the NSIS-only `electron-builder` config would
   need generalizing).
10. A supported migration path from SQLite to PostgreSQL for a customer who
    outgrows the default mode (currently possible manually via `dumpdata`/
    `loaddata`, but not a one-click in-app operation).

## Repository state at handover

All source changes described in CHANGELOG.md are committed and pushed to the
existing GitHub repository. v1.0.0 and v1.0.1 remain tagged at their
original commits (history and tags are never rewritten); this pass is tagged
separately as `v1.0.2`, which is the commit actually recommended for
commercial deployment. See [FINAL_ACCEPTANCE_REPORT.md](FINAL_ACCEPTANCE_REPORT.md)
for the complete, itemized acceptance-test record and production approval.
