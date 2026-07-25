# User Manual

For day-to-day staff using Smart POS Software — cashiers, sales staff, and
warehouse staff. For roles/permissions and system administration, see
[ADMIN_MANUAL.md](ADMIN_MANUAL.md).

## Signing in

Open the app (desktop shortcut, or the web address your admin gave you) and
sign in with the username and password your administrator created for you.
If you forget your password, use **Forgot password?** on the sign-in screen.
If you forget your username instead, use **Forgot username?** next to the
username field — enter your email and, if it matches an account, you'll be
emailed your username. Both recovery flows require your business's email
delivery to be configured (**Settings → Email**, an administrator task) —
ask your administrator if the email never arrives.

For security, an account locks for 15 minutes after 5 failed sign-in
attempts in a row — a clear message tells you how long is left. Signing in
successfully always clears the count, so normal typos never add up across
separate sessions.

## The Dashboard

The first screen after signing in. Shows today's sales and purchase totals,
a sales trend chart, your top-selling products, recent sales/purchases, and
any products running low on stock.

## Point of Sale (POS)

The main screen for ringing up a sale.

1. **Add products** — search by name (English, Urdu, or Roman Urdu all
   work), scan a barcode, or tap a product tile.
2. **Choose the unit** — a rice product might sell as a `bag`, a `kg`, or
   loose `gram`; pick whichever the customer is buying.
3. **Adjust quantity, price, or per-line discount** if needed — the cart
   total updates live as you type. This is a *preview*: the final numbers
   are always recalculated by the server when you complete the sale.
4. **Pick a customer** (optional) — required only if the sale won't be paid
   in full today (see "Credit sales" below). If your business has Wholesale
   or VIP pricing enabled (**Settings → Pricing**), the price shown for each
   product automatically follows the selected customer's tier — a product
   with no price set for that tier falls back to its normal retail price.
5. **Choose payment method(s)** — cash, card, bank transfer, or credit; you
   can split a sale across more than one method.
6. **Complete Sale** — prints/shows the receipt and updates stock
   immediately. The receipt shown follows whichever design is set as default
   in **Settings → Invoice Designer**.

### Credit sales

A **walk-in** sale (no customer selected) must be paid in full — the system
will not let you complete a walk-in sale with an unpaid balance. To sell on
credit, select a **customer** first; the unpaid portion is added to that
customer's ledger balance, and you can collect it later.

### Change

If the customer pays more than the total in cash/card, the receipt shows the
change due. If any part of the payment is marked "credit," no change is
calculated — that amount is being deliberately booked to the customer's
account.

## Sales & Sales Returns

**Sales** lists every completed invoice — search by invoice number or
customer, filter by payment status. Open an invoice to see its full line
items.

**Sales Returns** — to process a return, open the original sale, choose
which lines and quantities are being returned, and give a reason. Returned
stock goes back into inventory automatically, and the customer's account is
credited for the amount.

## Purchases & Purchase Returns

**Purchases → New Purchase** — record stock arriving from a supplier:
select the supplier and warehouse, add each product/unit/quantity/price,
apply any discount, and record how much you're paying now (the rest becomes
payable to the supplier). Choose **Record purchase** to post stock and the
supplier ledger immediately, or **Save as draft** if the goods haven't
physically arrived yet — a draft is priced and saved but doesn't touch stock
or the ledger until you open it and click **Receive**, at which point it
posts exactly as an immediate purchase would.

**Purchase Returns** — same idea as sales returns, but for goods sent back to
a supplier; stock decreases and the supplier's payable balance is credited.
Start one either from **Purchase Returns → Create Purchase Return** (search
for the original purchase) or from that purchase's own detail page via
**Return Items**. Each line shows how much was purchased, how much has
already been returned, and how much is still available to return — you
can't return more than was actually bought.

## Inventory

**Inventory** shows current stock per product and warehouse, in whatever mix
of bag/kg/gram makes sense for that product. **Stock Movements** is the full
history of every change (sale, purchase, return, adjustment) — nothing here
can be edited, only viewed, since it's the audit trail. **Adjustments** lets
an authorized user manually correct a count (e.g. after a physical stock
take), with a required reason.

### Opening stock (new products)

When adding a brand-new product, an optional **Opening Stock** field lets you
record how much you already have on hand right away, instead of leaving it
at zero and adjusting it separately afterward. Once a product has any real
stock activity (a sale, a purchase, or an adjustment), the field disappears
from the edit form — from that point on, use **Adjustments** to correct the
quantity, so every change to stock stays part of the same audit trail.

### Selling by carton, dozen, or box

For a counted product (anything not tracked by weight), you can define one or
more alternate selling units on the product — e.g. "1 Carton = 24" or
"1 Dozen = 12" — from the product's edit screen. Once set, POS and purchase
entry let you type a quantity in that unit directly ("2 Carton") and it's
converted to the base unit automatically before the sale/purchase is
recorded; stock is always tracked in the one base unit underneath.

### Expiry & batch tracking

Perishable or pharmacy-style products can carry an optional **expiry date**
and **batch/lot number**. Products nearing their expiry horizon (30 days by
default) surface in the **Expiring Soon** report so they can be discounted or
pulled before they go to waste.

### Barcodes, default supplier & reorder levels

A product can carry a scanned **barcode** (searchable from anywhere products
are searched), a **default supplier** for reordering, a **dealer price**
(a reference cost, separate from what you actually pay), and a **maximum
stock** / **reorder level** distinct from the low-stock **minimum stock**
threshold.

### SKU and name auto-fill

When adding a product, you can leave **SKU** blank — one is generated for
you automatically and shown once the product is saved. Typing just the
English name (e.g. "Rice") also auto-fills the Urdu name and Roman-Urdu
search terms when it recognizes the word, so it's searchable in every
language right away; both fields stay editable, and typing your own value
in either one is never overwritten.

### Category hierarchy

Categories can optionally have a parent category, for a simple two-level
grouping (e.g. "Rice" as a parent of "Basmati Rice"), and a manual sort order
controlling display order in pickers and lists.

## Customers & Suppliers

Each customer/supplier has a profile (contact details, credit limit or
payment terms) and a **ledger** — a running list of every charge, payment,
and return, with a balance. Customer ledgers show what they owe you;
supplier ledgers show what you owe them.

Each ledger tab has a period picker (today/week/month/quarter/year) and
**Export CSV** / **Export Excel** buttons to download a statement for that
period — the same underlying ledger data, just scoped and formatted for
sharing or bookkeeping.

A customer's profile also shows a **purchase analytics** card (total
purchases, total paid, number of invoices, average sale, last purchase/
payment) and lets you attach free-form **tags** (e.g. "Regular," "Wholesale
Buyer"). Setting a customer's status to **Blocked** requires a reason and
stops them from starting any *new* credit sale — a walk-in-style full
payment still goes through, so you can still serve them cash-only. If the
same person ends up with two customer records, open one of them and use
**Merge duplicate** to fold the other into it: its ledger history and
balance move over and the duplicate is deactivated (not deleted).

In the POS customer picker, use the **+ New Customer** button next to the
search box to register a walk-in with just their name and phone number —
no need to leave the sale to use the full Customers page.

## Reports

Sales, Purchases, Inventory valuation, and Profit & Loss — filterable by
date range, exportable where a download button is shown.

The **More Reports** tab (inside Reports) adds around 15 further report
types — top customers, cash vs. credit split, tax summary, discount summary,
hourly sales, stock aging, expiry alerts, outstanding/inactive/VIP customers,
outstanding suppliers, and purchases by supplier. Pick a report from the
dropdown and use **Export CSV** / **Export Excel** to download it.

## Notifications

The bell icon shows system alerts (low stock, overdue payments). Click a
notification to mark it read, or use "mark all as read."

## Invoice Designer

**Settings → Invoice Designer** lets you fully customize how receipts and
invoices look — no coding required. Pick one of the built-in starting
designs (thermal, A4, bilingual, and more), then show/hide and reorder any
section (header, customer info, product table, totals, footer), pick which
individual fields appear (logo, tax number, QR code, and so on), and see a
live preview that always matches exactly what will print. Save as many
designs as you like; whichever one is marked **Default** is what POS
receipts and Sale/Purchase printing use. Export a design to a file to back
it up or move it to another installation, and Import brings one back in.

## Keyboard Shortcuts

**Settings → Keyboard Shortcuts** lists every shortcut available across POS,
Inventory, Customers, Reports, and Settings, with sensible defaults already
set (e.g. **F3** to charge in POS). Click a shortcut's binding and press a
new key combination to rebind it — the system warns you immediately if that
combination is already used by something else. Use **Reset** on any row to
go back to its default, or **Reset all** to restore every shortcut at once.
Changes take effect immediately, with no restart needed.

## Settings — Numbering, Currency & Notifications

**Settings → Numbering** lets you change the prefix used for new invoices,
purchases, customer codes, and supplier codes (e.g. `INV-` → `BILL-`), with a
live preview of what the next number will look like. Changing a prefix only
affects documents created afterward — nothing already issued is renumbered.

**Settings → Business Rules** includes a **Currency formatting** section: an
optional explicit currency symbol, its position (before/after the amount),
decimal places, and thousands separator, with a live preview. Leave the
symbol blank to keep the standard format for your configured currency code.

**Settings → Notifications** lets you toggle which notification categories
are active (low stock, payment due, inventory alerts, system).

**Settings → Business Profile → Change logo** accepts any reasonable image;
if it isn't square or is smaller than recommended, you'll see a warning but
the upload still succeeds — the logo is shown consistently everywhere
(sidebar, login screen, receipts) without ever being stretched or cropped,
and if no logo is set yet, your business's initials are shown instead of a
broken image.

**Settings → Email** configures the outbound mail server used to deliver
password-reset, username-recovery, and setup-verification email. Fill in
your SMTP host, port, username, password, and "from" address, then use
**Send a test email** to confirm it works. Leaving this blank means recovery
email has nowhere to actually go on a real installation — filling it in
once is what makes **Forgot password?**/**Forgot username?** work for real
users.

**Settings → Import & Export** lets you download your entire catalog
(products, categories, brands, customers, suppliers, and a current
inventory snapshot) as one Excel file — useful for backups, moving to
another computer, or bulk-editing in Excel. The same file's column headers
are what **Import** expects back: choose Products or Customers, pick your
file, and each row is checked the same way a normal save would be — rows
with a problem are skipped and listed with the reason, without blocking the
rows that succeeded.

**Settings → About** shows a read-only **Database** panel — engine, size on
disk, Django version, and whether all migrations are applied — useful when
reporting an issue to support.

## Multilingual support

Switch between English and Urdu from the top bar. Product and category names
can be searched in English, Urdu script, or Roman Urdu (e.g. searching
"chawal" finds "rice" / "چاول") regardless of which language the UI is
currently showing.
