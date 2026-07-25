# Changelog

All notable changes to Smart POS Software are documented here.

## [1.0.5] — 2026-07-23

### Fixed — Setup Wizard's OTP requirement made setup impossible on a fresh install

- **A brand-new desktop install has no SMTP server configured yet, and
  cannot have one until after signing in** (Settings → Email is a
  post-login screen) — but the Setup Wizard *required* a delivered OTP
  code before it would create the Owner account, which is a genuine
  deadlock: outbound mail falls through to the console backend
  (invisible in a packaged app) until SMTP is configured, so the code
  could never actually reach anyone on a fresh install. Reproduced exactly:
  started a fresh desktop-mode backend with no SMTP configured, requested
  a code, confirmed it only ever reached the server's own log — nowhere a
  real customer could read it.
- Fixed: `otp_code` is now optional on `/setup/initialize/`. A blank code
  skips verification and completes setup with the email captured as-is;
  the Setup Wizard's own OTP field now shows a **"Finish setup without
  verifying"** link once "Send code" has been tried, explaining why the
  code might not arrive and pointing at Settings → My Account → Change
  Email to verify it properly later (that flow does still enforce OTP
  delivery, since SMTP is configurable by then). Verified end-to-end over
  real HTTP against the exact reproduced scenario: setup completed, the
  email was captured, and sign-in worked immediately with full Owner
  permissions.

### Fixed — "Create a New Database" silently reconnected to old data

- **Clicking "Create a New Database" never actually checked for a database
  already sitting at the standard location** (`%APPDATA%`, which
  uninstalling the app never touches — see "Where your data lives" below)
  — it just ran migrate against whatever was already there, which is a
  no-op on an already-migrated file. So after an uninstall/reinstall (or
  any repeat run of Setup), "Create New" silently handed back the *old*
  business's data instead of a blank one — indistinguishable from choosing
  "Connect to an existing database." Fixed: if a database already exists at
  that location, "Create New" now asks to confirm before erasing it — the
  first-ever install (nothing there yet) is completely unaffected, no
  added step. Verified directly: seeded an "old" database with a real
  business and a user, then confirmed the delete-then-migrate sequence
  this fix performs produces a genuinely empty database (0 users, blank
  business name), not the old one.
- Reconfirmed while fixing this: the installer never bundles a database
  file or a `.env` file inside the `.exe` itself — every install's data
  lives only in `%APPDATA%`, created fresh on first launch.

### Fixed — Database Setup and the sign-in screen appearing at the same time

- **The very `SETUP_COMPLETE` flag added earlier in this release (below) to
  stop an interrupted first install from retrying forever regressed an
  already-working install**: an install from before that flag existed has
  valid database config but no flag, so it was being treated as "not
  provisioned" and shown the Database Setup screen again — on top of a
  separate already-running instance still sitting at Login, since nothing
  stopped the app from being launched twice at once either. Fixed both
  ways: a missing flag now falls back to checking whether the database
  itself already has a fully-migrated schema (self-healing the flag once
  confirmed) instead of assuming the worst, and the app now enforces a
  single running instance — a second launch attempt just focuses the
  window that's already open rather than starting an independent process.

### Fixed — desktop installer, database setup

- **The database setup screen's error message never said where the log
  file actually was**, despite claiming one was saved — both the SQLite and
  PostgreSQL setup paths now append the real log path to the message.
- **An interrupted first-launch dependency install could permanently break
  every future launch.** Setup only checked "does `python.exe` exist in the
  private venv" to decide dependencies were installed — if that install was
  interrupted (dropped connection, closing the app) partway through, the
  interpreter was already on disk, so every later launch skipped
  reinstalling and failed at the database step forever, with no way back
  short of deleting the `.venv` folder by hand. A completion marker is now
  only written once the install genuinely finishes.
- **A failed first database setup attempt could strand the app past the
  point where "closing and reopening" could fix it.** The database
  configuration is written to `backend/.env` before migrations run (Django
  needs it to know what to migrate against); if that first migrate then
  failed and the customer closed the app instead of retrying in place, the
  next launch treated the database as "already provisioned" and retried
  silently forever. A separate completion flag is now only set once the
  first migration genuinely succeeds, so a failed attempt correctly reopens
  the setup screen instead.
- **Reconnecting to an already-existing PostgreSQL role would write the
  wrong password.** `bootstrap_db` generated a fresh random password on
  every run but only used it when *creating* a new role — if the role
  already existed, its real password was left untouched while the freshly
  generated (different) one was still written into `backend/.env`'s
  `DATABASE_URL`, producing a connection string that could never
  authenticate. The role's password is now always rotated to match what
  gets written, since nothing else ever needs to know it.

### Added — connect to an existing database, and restore from the sign-in screen

- The database setup screen now offers **"Connect to an existing
  database"** alongside creating a new one, for both SQLite (browse for an
  existing `.sqlite3` file) and PostgreSQL (an optional backup file, on top
  of connecting to an already-populated live database of the same name) —
  for reinstalling, moving to a new PC, or bringing data in from an old
  installation without starting from zero.
- A **"Restore a database file"** link on the sign-in screen (desktop app
  only) lets an already-set-up install restore a different or older
  database file — e.g. after a mistake, or to bring in data from another
  computer — without needing to sign in first. A native confirmation dialog
  guards against an accidental click; the app restarts its own backend
  automatically afterward.

An "Account Recovery, Customer Module & Data Migration" pass: mandatory,
OTP-verified Owner email during setup; a Forgot Username flow and an
in-app email-change flow; configurable outbound SMTP so recovery mail
actually reaches a real inbox on a desktop install; a Purchase Return
creation workflow (the backend already restocked and credited correctly —
there was simply no UI to start one, and no guard against over-returning);
a customer module slice (tags, blacklist with a reason, merge, a quick
"+ New Customer" in the POS picker, a profile analytics panel); a logo
management system with validation, derived thumbnails, and a shared
fallback-to-initials component; SKU auto-generation and Urdu/Roman-Urdu
name auto-fill from the existing search lexicon; and a universal
Export-All-Data / bulk-import feature for Products and Customers. As with
every prior pass, nothing already working was redesigned — every item below
is a genuine bug fix or an additive feature, verified against the real
backend (not mocks).

### Investigated and found already correct — not rebuilt

- **Password reset.** The originating spec asked for account-recovery
  email; a full, secure, tested token-link reset flow
  (`request_password_reset` / `PasswordResetTokenGenerator`,
  account-enumeration-safe) already existed end-to-end. Left untouched.
- **Per-product alternate units** (added in 1.0.4) already cover "custom
  units" for counted products — a general rework of the fixed `UnitType`
  enum was considered and rejected again this pass, same reasoning as 1.0.4:
  too invasive against proven, tested code for the benefit gained.
- **Tiered customer pricing** (`CustomerSegment`, retail/wholesale/vip/
  credit) and POS walk-in sales (`customer=None`, no placeholder row) were
  both already correct and are unchanged.

### Fixed

- **Purchase Returns had no way to over-return.** `create_return()` posted
  stock and the supplier ledger correctly but never checked a line's
  quantity against what was actually purchased and already returned. Added
  a validation pass that rejects any return line exceeding
  `purchased − already_returned` for that product.
- **Recovery email was never actually delivered on a desktop install.**
  The desktop build's `EMAIL_BACKEND` was hard-wired to the console
  backend — a real customer's password-reset/OTP mail went nowhere they
  could see it. `Company` now holds its own outbound SMTP configuration
  (host/port/username/password/TLS/from address), used whenever set, with
  the previous console fallback preserved for anyone who hasn't configured
  it yet. A Settings → Email tab includes a "send test email" check.
- **The Setup Wizard gave the Owner a fake email.** The very first user was
  created with `f"{username}@local"` — an address that could never receive
  real recovery mail. Email is now a required field during setup and must
  be OTP-verified (a 6-digit code, 10-minute expiry, 5 attempts) before
  setup can complete.

### Added — Purchase Return creation workflow (frontend)

- A "Create Purchase Return" dialog on the Purchase Returns page, and a
  "Return Items" button on a completed Purchase's detail page — both drive
  the existing, already-correct backend service. Each line shows purchased /
  already-returned / still-available quantity live.

### Added — Account recovery rounding out

- **Forgot Username**: email → username reminder, enumeration-safe (same
  response whether or not the address matches an account), mirroring the
  existing password-reset pattern.
- **Change email**: current password + OTP-verified new address, from
  Settings → My Account.
- New `EmailOTP` model backs both the setup-verification and email-change
  flows (not tied to a `User`, since it must work before an account exists).

### Added — Customer module slice

- Free-form `tags` on customers; a `blocked_reason` alongside the existing
  blocked status, now enforced at checkout (a blocked customer cannot start
  a new credit sale, same pattern as the existing credit-limit guard).
- **Merge duplicate customers**: reassigns ledger entries and sales to the
  target, sums outstanding balance, deactivates the source (never deletes).
- A **customer profile analytics** card: total purchases, total paid,
  invoice count, average sale, last purchase/payment — computed from
  existing ledger/sales data, no new ledger mechanism.
- A "+ New Customer" quick-add (name + phone) directly in the POS customer
  picker, so a cashier never has to leave the sale to register a walk-in.

### Added — Logo management system

- Upload validation warns (never blocks) on a non-square or low-resolution
  logo; a 256×256 derived thumbnail is generated server-side via Pillow.
  A shared `BrandLogo` component (`object-fit: contain`, centered, falls
  back to the business's initials) replaces several previously ad-hoc
  `<img>` implementations in the sidebar, login screen, and company
  settings — all now guaranteed to never show a stretched, cropped, or
  broken logo.

### Added — SKU auto-generation & name lexicon auto-fill

- Leaving a product's SKU blank now auto-generates a unique `SKU-00001`
  -style code (mirrors the existing invoice/purchase numbering pattern)
  instead of requiring one.
- Typing only an English product name (e.g. "Rice") auto-fills its Urdu
  name and Roman-Urdu aliases from the existing search lexicon — editable
  before saving, and never overwrites a value the shopkeeper already typed.

### Added — Universal data export/import

- **Export All Data** (Settings → Import & Export): one Excel workbook —
  Products, Categories, Brands, Customers, Suppliers, and a read-only
  Inventory Snapshot — for backup or moving to another installation.
- **Import** for Products and Customers: upload a CSV/Excel file with the
  same column headers the export produces (an exported file can be edited
  and re-imported directly). Every row runs through the same serializer a
  normal save would use, so business rules are never bypassed; rows with
  errors are skipped and reported individually without blocking the rows
  that succeed. This is deliberately a fixed-header importer matching this
  app's own export shape, not a general "any file from any other software"
  mapper — that remains a larger, separate project.

### Explicitly deferred, with reasons

- **Loyalty points, membership tiers, reminders, document uploads** — each
  is a genuinely new subsystem (accrual rules, redemption, scheduled
  delivery, file storage) disproportionate to this pass; candidates for a
  dedicated future pass.
- **A bespoke customer timeline UI** — the existing Activity Log (1.0.4)
  already records who-did-what-when; filtering it by customer covers this
  without a second, parallel history mechanism.
- **SMS/WhatsApp OTP** — no SMS/WhatsApp gateway exists in this project;
  email is the only recovery channel wired up.
- **License Linking** — not applicable; this is an offline desktop product
  with no license server anywhere in its architecture.
- **Offline recovery** — incoherent for an email-delivered mechanism; not
  built as a separate path.
- **A general custom-unit-type system** — unchanged reasoning from 1.0.4;
  the additive per-product unit conversion is the safe substitute.

## [1.0.4] — 2026-07-22

A large "Inventory, Reports & Settings" pass: a real bug fix in the Reports
screen, unit conversion for counted products, expiry/batch tracking, a
purchase draft → receive workflow, a much bigger report registry with
CSV/Excel export, category hierarchy and product field gaps, expanded
company settings (numbering, currency formatting, notifications, database
info), supplier/customer statement export, and a failed-login lockout. As
with 1.0.3, no existing workflow was redesigned — every item below is either
a genuine bug fix or an additive feature.

### Investigated and found already correct

The originating spec for this pass described a "critical stock
synchronization bug" between current stock, minimum stock, and product
status. This was investigated first, before any other work: `Stock.quantity`
is already the sole derived value maintained exclusively by
`inventory.services.apply_movement()` under a row lock from the append-only
`StockMovement` ledger; `min_stock` is purely a comparison threshold that
never mutates quantity; and stock status is computed live from both, so it
can never disagree with them. No code changes were made here — the
architecture was already correct.

### Fixed

- **Reports screen returned mock data in production.** The frontend's
  `ReportData` contract (`summary`, `trend`, `categories`, `top_products`,
  `slow_products`, `profit_loss`) had no matching backend endpoint — the
  Reports page only ever worked because `VITE_USE_MOCKS` served fabricated
  data locally; against the real backend it would have rendered broken or
  empty. Rebuilt `GET /reports/sales/` to accept `?period=today|week|month|quarter|year`
  and return the exact shape the frontend already expected. Report `Print`
  now isolates the report content the same way invoices/receipts already do,
  instead of printing the whole app chrome.
- **"Block sale on negative stock" setting did nothing.** `Company.warn_negative_stock`
  existed but was never read — the negative-stock guard on checkout was
  unconditional either way. `apply_movement()` now takes an
  `enforce_negative_guard` flag, resolved once per checkout/receipt/return
  (not per line) from the actual setting.
- **A day-boundary bug in "today" figures.** Several report/dashboard
  calculations mixed `date.today()` / `timezone.now().date()` (which can
  return a different calendar day than the shop's configured timezone,
  depending on server clock/OS settings) with timezone-aware `__date` lookups
  that Django converts to the configured `TIME_ZONE` before comparing. During
  the daily window where the two disagree, "today's sales," stock-aging days,
  and several report totals could silently under- or over-count. Every such
  computation now goes through `timezone.localdate()` consistently.

### Added — Unit conversion & expiry tracking

- Counted (non-weight) products can now define named alternate selling units
  — e.g. "1 Carton = 24" — via a new per-product `ProductUnitConversion`
  table. This is deliberately additive: the existing 8-value `UnitType` enum,
  `apply_movement()`, and every unit-aware code path are untouched; the
  conversion happens client-side at the input boundary (POS/purchase entry
  converts "2 Carton" to 48 in the base unit before submitting).
- `Product` gains optional `expiry_date` and `batch_number` fields, plus a new
  `expiry_alerts` report listing products expiring within a configurable
  horizon (default 30 days).

### Added — Purchase draft → receive workflow

- Purchases can now be saved as a **draft** (priced and line-itemized, posts
  nothing to stock or the supplier ledger) and **received** later, at which
  point it posts stock and the ledger exactly as an immediate receipt always
  has. The existing "record a purchase now" flow is completely unchanged for
  anyone who doesn't use drafts — both paths share the same posting logic so
  they can never drift apart.
- New Purchase page gains a **Save as Draft** button alongside the existing
  **Record purchase**; a draft's detail page gains a **Receive** action.

### Added — Report registry expansion & export

- ~15 additional report types, added through the existing `ReportSpec`
  registry pattern rather than one-off endpoints: top customers, cash/credit
  split, tax summary, discount summary, hourly sales, stock aging,
  outstanding/inactive/VIP customers, outstanding suppliers, and purchases by
  supplier.
- Every registry report can now be **exported as CSV or Excel** directly from
  the backend (`GET /reports/{key}/export/?period=...&file_format=csv|xlsx`),
  not just the existing on-screen print. Settings → Reports gains a "More
  Reports" picker with an Export CSV / Export Excel button per report.

### Added — Category/Brand hierarchy & product fields

- Categories can now have a parent category (a simple two-level grouping) and
  a manual sort order; Brands gain the same sort order. Both include
  cycle-prevention (a category can't become its own ancestor).
- `Product` gains `barcode` (unique, searchable), a default `supplier`,
  `dealer_price`, `max_stock`, and `reorder_level` (distinct from the
  existing low-stock `min_stock` threshold).

### Added — Company settings expansion

- **Document numbering prefixes**: invoice, purchase, customer, and supplier
  number prefixes are now configurable in Settings → Numbering, with a live
  preview of the next number. Changing a prefix only affects documents
  created afterward — existing numbers are never renumbered.
- **Currency formatting**: an optional explicit symbol, position
  (before/after), decimal places, and thousands separator in Settings →
  Business Rules, with a live preview. Left blank, formatting is unchanged
  from today's ISO-code-driven behavior.
- **Notification category toggles** in Settings → Notifications (low stock,
  payment due, inventory alerts, system) — ready for whichever
  notification-emitting feature uses them next; there is no active alert
  engine yet, so toggling one off has no visible effect today.
- **Database info panel** on Settings → About: engine, on-disk size (SQLite),
  Django version, and whether all migrations are applied.

### Added — Supplier & customer statement export

- Supplier and customer ledger tabs gain a period picker (today/week/month/
  quarter/year) plus Export CSV / Export Excel buttons for a period-scoped
  statement — reuses the existing ledger data and posting logic; nothing
  about how the ledger itself is calculated changed.

### Added — Failed-login lockout

- A user account locks for 15 minutes after 5 consecutive failed sign-in
  attempts, with a clear "too many failed attempts" message. Successful
  sign-in always clears the counter. This is intentionally narrow: the
  fixed-role permission system is untouched.

## [1.0.3] — 2026-07-18

Four commercial features added on top of the stable 1.0.2 base: a
fully-customizable Invoice Designer, opening-stock entry at product creation,
configurable (opt-in) pricing tiers, and an editable keyboard-shortcut
system. No existing workflow was redesigned.

### Added — Invoice Designer & Template Builder

- New `apps/invoice_templates` backend app: `InvoiceTemplate` model holding
  page/style settings (paper size — 58mm/80mm/A4/custom — orientation,
  direction, theme, font, border, corner radius) plus a single `layout` JSON
  field describing every section (header, customer info, invoice info,
  product table, totals, footer) and its individual fields' visibility,
  alignment, and styling. One template can be marked default
  (`is_default`, single-default enforced the same way `Warehouse.is_default`
  already was).
- 21 built-in starting templates (Classic Retail, Modern Retail, Minimal,
  Wholesale, Pharmacy, Grocery, Mobile Shop, Hardware, Restaurant, Bakery,
  Fashion Store, Service Invoice, Estimate Invoice, Tax Invoice, Delivery
  Challan, A4 Professional, 58mm/80mm Thermal, Urdu, English, Bilingual) —
  used only to seed sensible defaults when a new design is created; editing
  afterward is completely free-form.
- **Settings → Invoice Designer**: a list of saved designs with Edit,
  Duplicate, Export (JSON download), Set as default, and Delete actions, and
  a "New design" picker showing the built-in starting points. The editor is a
  tabbed form (Page / Header / Customer / Invoice Info / Product Table /
  Totals / Footer) with a live preview beside it that always matches what
  will print — reordering and hiding product-table columns is done with
  per-row up/down controls rather than drag-and-drop, keeping the feature
  dependency-free.
- **Import**: upload a previously-exported template JSON file to create a new
  design from it.
- The **same live-preview renderer** (`InvoicePreview`) is now what actually
  prints: the POS receipt, a Sale invoice, and a Purchase order all render
  through it against the business's default template, replacing three
  previously separate, hardcoded layouts.
- **Fixed a pre-existing bug as part of this wiring**: printing a Sale or
  Purchase detail page reproduced the entire app chrome (sidebar, topbar,
  everything visible) because neither page isolated a print target the way
  the POS receipt already did. Both pages now render a hidden
  print-only container, isolated the same way the POS receipt is.

### Added — Opening Stock & On Hand Management

- Product creation gains an optional **Opening Stock** field. When set, it
  records one stock movement (reason "Opening Stock", reference
  `OPENING-{sku}`) instead of silently seeding the `Stock` row directly — so
  the very first quantity a product has is part of the same audit trail as
  every later sale, purchase, or adjustment.
- Opening Stock is **create-time only**: sending it on a product edit is
  silently ignored by the backend, and the edit form replaces the field with
  a note directing the user to **Stock Adjustment** instead, once the product
  already has real transactions.

### Added — Configurable Pricing

- Products may now carry an optional **VIP price** in addition to the
  existing Purchase/Wholesale/Retail prices.
- **Settings → Pricing**: toggle Wholesale pricing and VIP pricing on or off
  independently. A disabled tier's price field disappears from the product
  form and is no longer validated ("must not be below cost") — retail stays
  the one tier that's always on, since it's the fallback every other tier
  falls back to.
- POS now auto-selects a customer's price tier (Retail/Wholesale/VIP) based
  on their segment, but only for tiers the business has actually enabled; a
  segment whose tier is disabled bills at retail. If a specific product has
  no price set for the active tier (e.g. VIP price left at its default), POS
  falls back to that product's retail price rather than charging PKR 0 — a
  real bug caught during this feature's own acceptance testing.
- **Fixed while wiring this feature**: the POS checkout endpoint's
  `price_tier` field only ever accepted `"retail"`/`"wholesale"` — once VIP
  pricing existed and POS started sending `"vip"`, every VIP checkout would
  have failed backend validation with a 400. Caught by re-reading the
  checkout serializer during Invoice Designer work, before it shipped as a
  live bug.

### Added — Keyboard Shortcut Manager

- **Settings → Keyboard Shortcuts**: every shortcut across POS, Inventory,
  Customers, Reports, and Settings is listed with its current binding,
  editable by clicking and pressing a new combination. Rebinding takes effect
  immediately, with live conflict detection against every other enabled
  shortcut. Per-row Reset and a global Reset-all are both available, along
  with Import/Export of the whole binding set as a JSON file.
- A single global keydown listener replaces POS's two previously hardcoded
  shortcuts (F2 for charge, Escape for clear) with the same generalized
  dispatch mechanism every other screen's shortcuts now use, so there is
  exactly one shortcut system in the codebase rather than two.

### Known limitations (new this pass, and unchanged/reconfirmed)

- **Invoice Designer's product-table columns and layout sections reorder via
  up/down buttons, not drag-and-drop.** This was a deliberate scope
  reduction: adding a drag-and-drop library for a list that is rarely longer
  than five or six items was judged not worth a new frontend dependency.
  Revisit if customer feedback specifically asks for it.
- **The backend test suite's pre-existing database-isolation gap (see
  1.0.2's entry) is still unfixed**, and this pass's own manual end-to-end
  browser verification (real POS sales rung up against the actual dev
  database to prove Invoice Designer's receipt wiring) is a concrete example
  of its effect: two `apps/dashboard` tests that assert an exact "today's
  sales" total failed afterward, because they queried the same real,
  persistent SQLite file the manual testing had just added genuine sales to,
  not because of any regression in this pass's code — all 46 other backend
  tests (including 6 new ones for Invoice Designer and 2 for the checkout
  fixes above) pass cleanly, and the two affected tests pass again on their
  own against a clean database. Recommended as a priority test-infrastructure
  fix, as previously noted.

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
