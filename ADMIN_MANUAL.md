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

## Company Settings

**Settings → Company Profile**: business name, logo, address, tax/
registration numbers, currency, locale.

**Settings → Printer & Receipt**: printer name and receipt paper dimensions
(width/height in mm) — used when printing POS receipts.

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
name and logo instead.
