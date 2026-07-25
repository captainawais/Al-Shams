# Administrator Manual

For the business owner or administrator. Covers everything in
[USER_MANUAL.md](USER_MANUAL.md) plus system administration.

## Roles & Permissions

Every user has exactly one role, which determines what they can see and do.
Permissions are fixed per role in the backend (not individually editable per
user) — this is the actual security boundary, enforced on every API request,
not just hidden menu items in the UI.

| Role | Can do |
| --- | --- |
| **Owner** | Everything, always — the account created by the First-Run Setup Wizard. |
| **Manager** | Products, inventory, sales, purchases, customers, suppliers, accounting (view), reports. |
| **Accountant** | Accounting (view + manage), customers/suppliers (view), reports. |
| **Warehouse Manager** | Products (view), inventory (view + manage), purchases (view), suppliers (view). |
| **Cashier** | POS, sales (view + create), customers (view). |
| **Sales Staff** | Sales (view + create), customers (view), products (view). |

Manage users and their roles under **Users** (requires `user.manage`, which
only the Owner and any role you explicitly grant it to holds).

An account locks itself for 15 minutes after 5 consecutive failed sign-in
attempts — a narrow, additive brute-force guard that does not touch the
fixed-role permission system above. A successful sign-in always clears the
failed-attempt count.

## Account recovery & the Owner's email

The First-Run Setup Wizard requires a real Owner email and verifies it with
a 6-digit code (10-minute expiry, 5 attempts) before setup can finish — this
is what makes **Forgot password?** and **Forgot username?** work for that
account afterward. Prior to this, the Owner's email was a placeholder that
could never receive anything; every account created going forward gets a
real, verified address instead.

Any signed-in user can change their own email from **Settings → My
Account**: they enter their current password, request a code sent to the
*new* address, and confirm it — the change only applies once that code is
verified, so an account's email can never silently drift to an address
nobody actually controls.

All of this depends on outbound email actually being configured — see
**Settings → Email** below. On a fresh desktop install, until that's filled
in, recovery/verification codes are not delivered anywhere a real customer
can see them.

## Company Settings

**Settings → Company Profile**: business name, logo, address, tax/
registration numbers, currency, locale. A logo upload is validated for
aspect ratio and resolution — a non-square or low-resolution image still
uploads, just with a warning, and a 256×256 thumbnail is generated
automatically for consistent, never-stretched display everywhere the logo
appears (sidebar, login screen, receipts). No logo yet falls back cleanly to
the business's initials rather than a broken image.

**Settings → Printer & Receipt**: printer name and receipt paper dimensions
(width/height in mm) — used when printing POS receipts.

**Settings → Pricing**: turn Wholesale and VIP pricing on or off for the
whole business. Retail pricing is always available and is the fallback used
whenever a disabled tier, or a product with no price set for an enabled
tier, would otherwise apply. Disabling a tier here also removes its price
field from the product form entirely, so staff are never asked to fill in a
price the business doesn't use.

**Settings → Numbering**: invoice/purchase/customer/supplier number prefixes
— see USER_MANUAL.md. Only affects documents created after the change.

**Settings → Business Rules** also carries an optional currency-formatting
override (symbol, position, decimal places, thousands separator) — leave it
blank to keep the ISO-code-driven default.

**Settings → Notifications**: on/off toggles per notification category. No
notification-emitting feature reads these yet, so today they have no visible
effect — they exist so a future alerting feature has somewhere to check.

**Settings → Invoice Designer**: build and manage custom receipt/invoice
designs — see USER_MANUAL.md for day-to-day use. Requires `settings.manage`,
the same permission as every other Settings tab.

**Settings → Keyboard Shortcuts**: rebind, disable, or reset the shortcuts
available across the app. Also requires `settings.manage`.

**Settings → Email**: outbound SMTP host, port, username, password, TLS, and
"from" address, used to deliver password-reset/username-recovery/OTP mail.
Use **Send a test email** after saving to confirm delivery actually works.
Leaving the host blank keeps the software's built-in default — on a desktop
install that default is a local, invisible log rather than a real inbox, so
recovery email silently never arrives anywhere a customer can see until this
is configured with a real mailbox or SMTP relay.

**Settings → Import & Export**: **Export all data** downloads one Excel
workbook covering Products, Categories, Brands, Customers, Suppliers, and a
read-only Inventory Snapshot — use it for backups, moving to another
installation, or bulk-editing the catalog in Excel. **Import** accepts a
CSV or Excel file with the same column headers the export produces (choose
Products or Customers first) and runs every row through the same validation
a normal create would use — a row with bad data is skipped and listed with
the specific field error, without blocking the rows that succeeded. This is
intentionally a fixed-header format matching this app's own export, not a
generic "any spreadsheet from any other software" importer.

**Settings → Backups**:
- **Back up now** — triggers an immediate PostgreSQL backup
  (`pg_dump -Fc`), stored in `backend/backups/` on this computer.
- The table lists every backup file on disk with its size and creation time.
- **Download** saves a copy of that backup file through your browser's
  normal download flow.
- **Restore** replaces *all current data* with the selected backup — you'll
  be asked to confirm, since this cannot be undone. Use this only when you
  are certain: e.g. recovering from a mistake or migrating to a new
  computer.

There is no automatic/scheduled backup running inside the application yet
(see PROJECT_HANDOVER.md) — for unattended periodic backups, schedule
`python manage.py backup_db` via Windows Task Scheduler, pointed at the
backend's virtual environment. See DEPLOYMENT_GUIDE.md for the exact command.

## Customer management

Beyond the profile/ledger covered in USER_MANUAL.md, a customer can carry
free-form **tags** and be **blocked** with a required reason — blocking
stops any *new* credit sale to them (a fully-paid sale still succeeds), so
it's a soft collections tool, not an account lock. If the same person ends
up as two customer records, **Merge duplicate** on either one's detail page
reassigns the other's full ledger history and outstanding balance onto the
survivor and deactivates the duplicate — nothing is ever deleted, so the
merge can be audited later via Activity Logs.

## Activity & Audit Logs

**Activity Logs** (requires `user.manage`) records who did what and when,
across the system — use it to investigate a discrepancy (e.g. "who edited
this product's price").

## Managing PostgreSQL credentials

The application never displays or stores the PostgreSQL **administrator**
password you entered during first launch — it was used once, to create the
application's own database role, and is not retained. The application's own
database credentials live in `backend/.env` (`DATABASE_URL`) and are managed
automatically; you should not need to edit this file directly.

If you ever need to re-run the database setup (e.g. moving to a new
PostgreSQL server), see the `bootstrap_db` management command in
DEPLOYMENT_GUIDE.md.

## Multilingual data

Products, categories, and brands each have an English name, an Urdu name,
and a list of alternate/Roman-Urdu search terms ("aliases"). Fill in the
Urdu name and a few common alternate spellings when adding a product so
staff can find it regardless of which language they search in — a built-in
list of common grocery terms (rice/chawal/چاول, sugar/cheeni/چینی, and
similar) already works everywhere without any setup; the alias field is for
your own shop's nicknames on top of that.

## About Software

**Settings → About** shows the software product's own name and version, who
built it, and how to reach support — this is the only place that
information appears; everywhere else in the app shows your own business
name and logo instead. It also includes a read-only **Database** panel
(engine, on-disk size, Django version, migration status) — useful
diagnostic information when reporting an issue to support. Requires
`settings.manage`, the same permission as every other Settings tab.
