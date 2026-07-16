# User Manual

For day-to-day staff using Al Shams Traders ERP & Smart POS — cashiers, sales
staff, and warehouse staff. For roles/permissions and system administration,
see [ADMIN_MANUAL.md](ADMIN_MANUAL.md).

## Signing in

Open the app (desktop shortcut, or the web address your admin gave you) and
sign in with the username and password your administrator created for you.
If you forget your password, use **Forgot password?** on the sign-in screen.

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
   in full today (see "Credit sales" below).
5. **Choose payment method(s)** — cash, card, bank transfer, or credit; you
   can split a sale across more than one method.
6. **Complete Sale** — prints/shows the receipt and updates stock
   immediately.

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
payable to the supplier). This immediately increases stock.

**Purchase Returns** — same idea as sales returns, but for goods sent back to
a supplier; stock decreases and the supplier's payable balance is credited.

## Inventory

**Inventory** shows current stock per product and warehouse, in whatever mix
of bag/kg/gram makes sense for that product. **Stock Movements** is the full
history of every change (sale, purchase, return, adjustment) — nothing here
can be edited, only viewed, since it's the audit trail. **Adjustments** lets
an authorized user manually correct a count (e.g. after a physical stock
take), with a required reason.

## Customers & Suppliers

Each customer/supplier has a profile (contact details, credit limit or
payment terms) and a **ledger** — a running list of every charge, payment,
and return, with a balance. Customer ledgers show what they owe you;
supplier ledgers show what you owe them.

## Reports

Sales, Purchases, Inventory valuation, and Profit & Loss — filterable by
date range, exportable where a download button is shown.

## Notifications

The bell icon shows system alerts (low stock, overdue payments). Click a
notification to mark it read, or use "mark all as read."

## Multilingual support

Switch between English and Urdu from the top bar. Product and category names
can be searched in English, Urdu script, or Roman Urdu (e.g. searching
"chawal" finds "rice" / "چاول") regardless of which language the UI is
currently showing.
