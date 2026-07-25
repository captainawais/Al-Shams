# API Documentation

Base URL: `http://<host>:8000/api/v1/` (`http://127.0.0.1:8000/api/v1/` for the
desktop app). All paths below are relative to this base and end with a
trailing slash (Django's `APPEND_SLASH`).

## Authentication

JWT via SimpleJWT. Every endpoint except `auth/login/`, `auth/token/refresh/`,
`auth/password/forgot/`, `auth/password/reset/`, `auth/username/forgot/`,
`setup/status/`, `setup/request-otp/`, `setup/initialize/`, and `health/`
requires:

```
Authorization: Bearer <access_token>
```

| Method | Path | Body | Response |
| --- | --- | --- | --- |
| POST | `auth/login/` | `{identifier, password}` | `{access, refresh, user}` |
| POST | `auth/logout/` | `{refresh}` | 204 — blacklists the refresh token |
| POST | `auth/token/refresh/` | `{refresh}` | `{access}` — rotates the refresh token |
| GET | `auth/me/` | — | current user |
| POST | `auth/password/forgot/` | `{email}` | 204 (always, to avoid account enumeration) |
| POST | `auth/password/reset/` | `{token, password}` | 204 |
| POST | `auth/password/change/` | `{old_password, new_password}` | 204 |
| POST | `auth/username/forgot/` | `{email}` | added v1.0.5 — 202 (always, to avoid account enumeration); emails the username if the address matches an active account |
| POST | `auth/me/email/request-otp/` | `{new_email}` | added v1.0.5 — validates `new_email` is not already in use, emails a 6-digit OTP to it |
| POST | `auth/me/email/` | `{current_password, new_email, otp_code}` | added v1.0.5 — 200, updates `request.user.email` after checking the current password and the OTP for `new_email` |

Access tokens expire in 30 minutes by default (`JWT_ACCESS_MINUTES`), refresh
in 7 days (`JWT_REFRESH_DAYS`). Refresh tokens rotate on every use and the
previous one is blacklisted.

**Failed-login lockout (added v1.0.4):** after 5 consecutive failed
`auth/login/` attempts for one account, that account is locked for 15
minutes; a correct password is rejected the same as a wrong one while
locked. The distinguishing code (`account_locked` vs. `invalid_credentials`)
is on the `ErrorDetail` inside `non_field_errors`, not the response's
top-level `code` (which is always DRF's generic `"invalid"` for this
endpoint, since the error is a dict-shaped `ValidationError`) —
e.g. `response.data.non_field_errors[0].code`. A successful login always
resets the failed-attempt counter.

## First-run setup (no auth)

| Method | Path | Body | Response |
| --- | --- | --- | --- |
| GET | `setup/status/` | — | `{is_configured: bool}` |
| POST | `setup/request-otp/` | `{email}` | added v1.0.5 — 202, emails a 6-digit OTP (10-minute expiry) to `email`; 409 if already configured |
| POST | `setup/initialize/` | multipart: `business_name`, `business_type?`, `owner_name?`, `phone?`, `whatsapp?`, `email` (**required as of v1.0.5**), `otp_code` (**required as of v1.0.5** — the code sent by `setup/request-otp/`), `address?`, `logo?` (file), `language?`, `currency?`, `printer_name?`, `printer_paper_width?`, `printer_paper_height?`, `receipt_header?`, `receipt_footer?`, `admin_username`, `admin_password` | 201, or 409 if already configured |

`setup/initialize/` can only ever succeed once — it refuses outright the
moment any `User` row exists. As of v1.0.5, `email` is mandatory and must
carry a valid, unexpired, unconsumed OTP issued by `setup/request-otp/` for
that exact address — the Owner account is created with this real email
instead of the previous `f"{username}@local"` placeholder, so password
recovery has somewhere to actually go.

## Public branding (no auth)

Needed on the pre-login sign-in screen and in the sidebar for every signed-in
role — deliberately separate from `settings/company/`, which requires the
`settings.view` permission most roles don't hold.

| Method | Path | Response |
| --- | --- | --- |
| GET | `branding/` | `{name, logo_url, currency, locale}` — minimal, no contact details |
| GET | `receipt-profile/` | `{name, logo_url, address, phone, tax_number, receipt_header, receipt_footer, currency}` — requires sign-in (any role), for the POS receipt template |
| GET | `about/` | `{product_name, developed_by, powered_by, support_emails}` — the software's own identity, for Settings → About only |

## Users & roles — requires `user.manage`

| Method | Path |
| --- | --- |
| GET/POST | `users/` |
| GET/PATCH/DELETE | `users/{id}/` |
| GET | `roles/` |
| GET | `permissions/` |

## Catalog — `product.view` / `product.manage`

| Method | Path |
| --- | --- |
| GET/POST | `products/`, `categories/`, `brands/`, `units/`, `product-unit-conversions/` |
| GET/PATCH/DELETE | `products/{id}/`, `categories/{id}/`, `brands/{id}/`, `units/{id}/`, `product-unit-conversions/{id}/` |

`products/` and `categories/`/`brands/` search across `name`, `name_ur`, and
the `aliases` (Roman-Urdu) field; `products/` also searches `barcode`
(added v1.0.4).

`POST products/` (added v1.0.3) accepts two write-only fields not present in
the response: `opening_stock` (decimal, default 0) and
`opening_stock_warehouse_id` (optional — falls back to the default
warehouse). If `opening_stock > 0`, one stock movement is recorded (reason
`opening_stock`, reference `OPENING-{sku}`) in the same request. Both fields
are silently ignored on `PATCH` — opening stock is create-time only; use
`inventory/adjustments/` to change quantity on an existing product.
`vip_price` (added v1.0.3) is an optional third pricing tier alongside
`wholesale_price`/`retail_price`, validated against `purchase_price` only
when **Settings → Pricing → VIP pricing** is enabled.

**Added v1.0.4** — `Product` gains: `barcode` (unique, nullable),
`supplier_id`/`supplier_name` (default supplier for reordering, informational
only), `dealer_price`, `max_stock`, `reorder_level` (distinct from
`min_stock`'s low-stock threshold), `expiry_date`, `batch_number`, and a
read-only nested `unit_conversions: [{id, alternate_unit_label,
conversion_ratio}]`.

`categories/` gains `parent_id`/`parent_name` (a category's optional parent —
rejects self-reference and any cycle with `code: invalid` on `parent_id`) and
`sort_order` (both `categories/` and `brands/`) — list ordering defaults to
`sort_order` then `name`.

**Added v1.0.5** — `sku` is now optional on `POST products/`: leave it blank
and the server assigns a unique `SKU-00001`-style code after the row is
created (mirrors the existing invoice/purchase numbering pattern); an
explicit `sku` is still validated as unique (case-insensitive). If `name_ur`
and `aliases` are both omitted, the server also auto-fills them from the
existing search lexicon when `name` matches a known synonym group (e.g.
"Rice") — both remain fully editable, and neither is touched if the request
already supplied a value.

`GET/POST product-unit-conversions/` (added v1.0.4) — an alternate selling
unit for a counted (non-weight) product, e.g. `{"product_id": 5,
"alternate_unit_label": "Carton", "conversion_ratio": 24}` meaning "1 Carton
= 24 of the product's base unit". Filterable by `?product=`. Rejected
(400, `product_id` field error) for a weight-based product (bag/kg/gram),
which already converts via `bag_weight_kg`.

## Inventory — `inventory.view` / `inventory.manage`

| Method | Path | Notes |
| --- | --- | --- |
| GET/POST | `inventory/warehouses/` | |
| GET | `inventory/stock/` | current balances, filterable by product/warehouse |
| GET | `inventory/movements/` | append-only ledger, read-only |
| POST | `inventory/adjustments/` | manual stock correction — requires `inventory.manage` |
| GET | `inventory/valuation/` | stock × price valuation |

## Parties — `customer.view`/`customer.manage`, `supplier.view`/`supplier.manage`

| Method | Path |
| --- | --- |
| GET/POST | `customers/`, `suppliers/` |
| GET/PATCH/DELETE | `customers/{id}/`, `suppliers/{id}/` |
| GET | `customers/{id}/ledger/`, `suppliers/{id}/ledger/` |
| GET | `customers/{id}/statement/`, `suppliers/{id}/statement/` |
| GET | `customers/{id}/summary/` | added v1.0.5 — `{total_purchases, total_paid, invoice_count, average_sale, last_purchase_at, last_payment_at}`, computed from existing sales/ledger data |
| POST | `customers/{id}/merge/` | added v1.0.5 — `{source_id}`; `{id}` is the surviving target. Reassigns the source's ledger entries and sales, sums `outstanding_balance` into the target, and deactivates (never deletes) the source, inside one transaction |

Ledger response shape: `{opening_balance, closing_balance, total_debit, total_credit, entries: [...]}`.

`Customer.tags` (jsonb list) and `Customer.blocked_reason` (added v1.0.5) are
writable fields on the same `customers/` create/update payload — no separate
endpoint. A customer with `status: "blocked"` is rejected by
`sales/pos/` checkout for any new **credit** sale (`balance_due > 0`); a
fully-paid sale to a blocked customer still succeeds.

**`.../statement/` (added v1.0.4)** — the same shape as `.../ledger/` (plus
`party_id`), but scoped to a period: `?period=today|week|month|quarter|year`
(default `month`). `opening_balance` here means the running balance carried
in from *before* the period starts, not the ledger's "opening"-kind entry.
Add `?file_format=csv` or `?file_format=xlsx` to download the statement as a
file instead of JSON (`Content-Disposition: attachment`). Deliberately
`file_format`, not `format` — DRF reserves the `format` query parameter for
its own content-negotiation override, and using it here would 404 before the
view even runs.

## Sales — `sales.view` / `sales.create` / `pos.operate`

| Method | Path | Notes |
| --- | --- | --- |
| GET | `sales/orders/` | list, filterable by `payment_status`, `status`, `customer` |
| GET | `sales/orders/{id}/` | includes `lines`, `note`, `tax_rate` |
| GET/POST | `sales/returns/` | POST body: `{sale_id, reason, lines: [{product_id, unit, quantity, unit_price}]}` |
| POST | `sales/pos/` | POS checkout — see below |

### `POST sales/pos/` request

```json
{
  "customer_id": 12,
  "price_tier": "retail",
  "lines": [{"product_id": 5, "unit": "bag", "quantity": 2, "unit_price": 7600, "discount": 100}],
  "order_discount": 50,
  "tax_rate": 0,
  "payments": [{"method": "cash", "amount": 15000}],
  "note": "optional"
}
```

`customer_id` may be omitted for a walk-in sale, but a walk-in sale's
`payments` must cover the full total — the backend rejects
(`code: walk_in_requires_full_payment`) any walk-in checkout that would leave
a balance due. `price_tier` (added v1.0.3) is one of `retail`, `wholesale`,
`vip` and is optional — it does not affect pricing itself (the frontend
already resolves the per-line `unit_price` before submitting) and exists so
the recorded sale can be attributed to the tier the customer was billed at.

### `POST sales/pos/` response

```json
{
  "id": 101, "invoice_no": "INV-30101", "customer_name": "Walk-in",
  "lines": [
    {"id": 501, "product_id": 5, "sku": "RICE-001", "product_name": "Sona Basmati Rice",
     "unit": "bag", "quantity": 2, "unit_price": 7600, "discount": 100, "line_total": 15100}
  ],
  "subtotal": 15200, "discount_total": 250, "tax_amount": 0,
  "grand_total": 14950, "paid_amount": 15000, "change_due": 50,
  "balance_due": 0, "created_at": "2026-07-16T10:00:00Z"
}
```

`lines` was added in v1.0.3 so the printed receipt (Invoice Designer's
shared `InvoicePreview` renderer) can show real line items instead of
totals only.

## Purchases — `purchase.view` / `purchase.manage`

| Method | Path | Notes |
| --- | --- | --- |
| GET/POST | `purchases/orders/` | POST records a receipt (stock-in + supplier ledger posting) |
| GET | `purchases/orders/{id}/` | includes lines |
| POST | `purchases/orders/draft/` | added v1.0.4 — see below |
| POST | `purchases/orders/{id}/receive/` | added v1.0.4 — see below |
| GET/POST | `purchases/returns/` | POST body: `{purchase_id, reason, lines: [{product_id, quantity, ...}]}` — a Purchase's own line list (`GET purchases/orders/{id}/`) now also includes each line's `returned_quantity`/`available_to_return` (added v1.0.5), for building a return form |

### `POST purchases/orders/` request

```json
{
  "supplier_id": 3, "warehouse_id": 1, "supplier_invoice_no": "SUP-INV-2201",
  "date": "2026-07-16",
  "lines": [{"product_id": 5, "unit": "kg", "quantity": 100, "unit_price": 200, "discount": 0}],
  "order_discount": 0, "tax_rate": 0, "paid_amount": 10000, "payment_mode": "cash"
}
```

### Purchase draft → receive (added v1.0.4)

`POST purchases/orders/draft/` accepts the same body as `POST
purchases/orders/` **minus** `paid_amount`/`payment_mode` (a draft has no
payment yet — nothing has arrived to pay for). It creates the `Purchase` and
its lines at `status: "draft"` and posts nothing to stock or the supplier
ledger.

`POST purchases/orders/{id}/receive/` body: `{"paid_amount": 10000,
"payment_mode": "cash"}` (both optional, default `0`/`"cash"`). Posts stock
and the supplier ledger exactly as `POST purchases/orders/` would have at
creation time, then flips the purchase to `status: "completed"`. Returns 400
(`code: already_received`) if the purchase isn't currently a draft.

**Over-return validation (added v1.0.5):** `POST purchases/returns/` now
rejects (400, `code: exceeds_purchased_quantity`) any line whose quantity
exceeds `purchased_quantity − already_returned_quantity` for that product on
that purchase — previously nothing stopped returning more than was ever
bought.

## Accounting — `accounting.view` / `accounting.manage`

| Method | Path |
| --- | --- |
| GET/POST/PATCH/DELETE | `accounting/expenses/`, `accounting/income/` |
| GET | `accounting/payments/customer_payments/`, `accounting/payments/supplier_payments/` |
| GET | `accounting/cashbook/summary/` |

## Reports — `report.view`

| Method | Path | Notes |
| --- | --- | --- |
| GET | `reports/sales/` | `?period=today\|week\|month\|quarter\|year` (default `month`) — see shape below |
| GET | `reports/purchases/`, `reports/inventory/` | unfiltered summaries |
| GET | `reports/profit_loss/` | accepts the same `?period=` |
| GET | `reports/{key}/` | registry dispatch — see below (added v1.0.4) |
| GET | `reports/{key}/export/` | file export for any registry report (added v1.0.4) |

### `GET reports/sales/` response shape

```json
{
  "summary": {"total_sales": "...", "total_purchases": "...", "gross_profit": "...",
              "total_expenses": "...", "net_profit": "...", "margin_percent": "...",
              "invoice_count": 12, "average_sale": "..."},
  "trend": [{"label": "Jul 01", "sales": "...", "purchases": "...", "profit": "..."}],
  "categories": [{"category": "Rice", "revenue": "...", "units": "..."}],
  "top_products": [{"id": 5, "name": "...", "sku": "...", "units_sold": "...", "revenue": "...", "profit": "..."}],
  "slow_products": [{"...": "same shape as top_products, ascending by revenue"}],
  "profit_loss": {"revenue": "...", "cost_of_goods_sold": "...", "gross_profit": "...",
                   "expenses": [{"category": "Rent", "amount": "..."}], "total_expenses": "...",
                   "other_income": "...", "net_profit": "..."}
}
```

This is a same-URL contract fix in v1.0.4 — the endpoint previously accepted
no `?period=` and returned an unrelated shape; the frontend's Reports screen
only ever worked in development because `VITE_USE_MOCKS` served fabricated
data matching this contract.

### Report registry (added v1.0.4)

`GET reports/{key}/?period=...` dispatches generically through a backend
registry (`apps/reports/registry.py`) — response shape `{"results": [...]}`.
404 (`code: not_found`) for an unknown `key`. Registered keys: `trend`,
`categories`, `top_products`, `slow_products`, `expiry_alerts`,
`top_customers`, `cash_credit_split`, `tax_summary`, `discount_summary`,
`hourly_sales`, `stock_aging`, `outstanding_customers`,
`outstanding_suppliers`, `inactive_customers`, `vip_customers`,
`purchase_summary_by_supplier`. `expiry_alerts` and `stock_aging`
deliberately ignore `?period=` (they're point-in-time snapshots, not
historical windows) but accept the parameter for a uniform call signature.

`GET reports/{key}/export/?period=...&file_format=csv|xlsx` streams the same
rows as a downloadable file (`Content-Disposition: attachment`) instead of
JSON. Same `file_format`-not-`format` note as the party statement export
above applies here too.

## Dashboard — `dashboard.view`

| Method | Path |
| --- | --- |
| GET | `dashboard/summary/`, `dashboard/sales_trend/`, `dashboard/top_products/`, `dashboard/recent_sales/`, `dashboard/recent_purchases/`, `dashboard/low_stock/` |

## Company settings — `settings.view` / `settings.manage`

| Method | Path | Notes |
| --- | --- | --- |
| GET | `settings/company/` | full `{company, printer, preferences, backup}` document |
| PATCH | `settings/company/` | body: any one (or more) of `{company, printer, preferences, backup}` — each section is sent whole (not a true partial), matching each Settings tab's own save action |
| POST | `settings/company/logo/` | multipart: `logo` (file) — returns the updated document plus `warning` (added v1.0.5: non-null, non-blocking string if the logo is non-square or under 512px — the upload still succeeds) |
| POST | `settings/company/email/test/` | added v1.0.5 — `{recipient}`; sends a test email through the currently saved SMTP settings, 400 with a clean message if sending fails |
| GET | `settings/backups/` | array of `{id, created_at, size_bytes, kind}` — every `.dump` file on disk, newest first |
| POST | `settings/backups/` | triggers `manage.py backup_db` synchronously; 500 with a clean `{"detail": ...}` if the database isn't PostgreSQL |
| GET | `settings/backups/{id}/download/` | streams the backup file |
| POST | `settings/backups/{id}/restore/` | triggers `manage.py restore_db {id} --yes` synchronously |
| GET | `settings/database-info/` | added v1.0.4 — requires `settings.manage`, not just `settings.view` |
| GET | `settings/data/export/` | added v1.0.5 — streams one multi-sheet `.xlsx` workbook (Products, Categories, Brands, Customers, Suppliers, Inventory Snapshot) |
| POST | `settings/data/import/{entity}/` | added v1.0.5 — multipart `file` (`.csv` or `.xlsx`); `{entity}` is `products` or `customers` (404 for anything else); response `{created, total, errors: [{row, errors: {field: [messages]}}]}` — every row runs through the entity's own serializer, so one bad row is skipped and reported without blocking the rest |

### `GET/PATCH settings/company/` shape

```json
{
  "company": {
    "name": "Karachi Grocers", "legal_name": null, "business_type": "Grocery",
    "tax_number": null, "phone": "0300...", "whatsapp": "0300...", "email": "...",
    "address": "...", "city": null, "logo_url": "http://.../company/logo.png",
    "receipt_header": "Welcome!", "receipt_footer": "Thank you!",
    "currency": "PKR", "locale": "en",
    "currency_symbol": "", "currency_position": "before",
    "decimal_places": 2, "thousands_separator": ","
  },
  "printer": {
    "receipt_width": "80mm", "auto_print": true, "print_logo": true,
    "print_tax_number": false, "copies": 1
  },
  "preferences": {
    "default_tax_rate": "0.00", "allow_below_cost": false,
    "enforce_credit_limit": true, "warn_negative_stock": true, "overdue_after_days": 30
  },
  "pricing": {
    "enable_wholesale_pricing": true, "enable_vip_pricing": false
  },
  "backup": {
    "auto_backup_enabled": false, "frequency": "daily",
    "retention_count": 7, "last_backup_at": null
  },
  "numbering": {
    "invoice_prefix": "INV", "purchase_prefix": "PO",
    "customer_prefix": "CUST", "supplier_prefix": "SUP"
  },
  "notifications": {
    "toggles": {"low_stock": true, "payment_due": true, "inventory_alert": true, "system": true}
  },
  "email": {
    "smtp_host": "", "smtp_port": 587, "smtp_username": "",
    "smtp_password_set": false, "smtp_use_tls": true, "smtp_from_email": ""
  }
}
```

`pricing` was added in v1.0.3 — retail pricing is always on (it is the
fallback every other tier resolves to); these two flags only gate whether
Wholesale/VIP price fields are shown, required, and validated on products.

`preferences` and `backup.frequency`/`.retention_count`/`.auto_backup_enabled`
persist correctly but are **not yet enforced/scheduled** — see
PROJECT_HANDOVER.md.

`company.currency_symbol`/`.currency_position`/`.decimal_places`/`.thousands_separator`,
`numbering`, and `notifications` were added in v1.0.4. `currency_symbol`
blank (the default) means "use the standard Intl format for `currency`"; a
non-blank value opts into the explicit symbol/position/decimals/separator
instead. `numbering.*_prefix` only affects documents created after the
change — existing invoice/purchase/customer/supplier numbers are never
renumbered. `notifications.toggles` is a free-form object keyed by
`apps.activity.models.NotificationType` values (`low_stock`, `payment_due`,
`inventory_alert`, `system`); a missing key means "enabled". No
notification-emitting code currently reads these toggles — they're wired
and persisted, ready for whichever future feature creates `Notification`
rows.

`email` (added v1.0.5) — outbound SMTP for password-reset/OTP/username-
recovery mail. `smtp_password` is write-only on `PATCH` (never returned;
`smtp_password_set` tells the UI whether one is currently stored) and is
left unchanged if the `PATCH` body omits or blanks it. A blank `smtp_host`
means "use the software's built-in default" — on a desktop install that
default is the console backend, so recovery mail is invisible until this is
configured.

### `GET settings/database-info/` response (added v1.0.4)

```json
{
  "engine": "sqlite3", "size_bytes": 933888, "django_version": "5.2.16",
  "migrations_up_to_date": true, "pending_migrations": 0
}
```

`size_bytes` is `null` for a non-SQLite engine (e.g. PostgreSQL, where
on-disk size isn't a single meaningful file).

## Invoice Designer — `settings.view` / `settings.manage` (added v1.0.3)

| Method | Path | Notes |
| --- | --- | --- |
| GET/POST | `invoice-templates/` | list/create saved designs |
| GET/PATCH/DELETE | `invoice-templates/{id}/` | |
| GET | `invoice-templates/base-templates/` | the ~20 built-in starting points: `[{slug, label, paper_size, direction, theme}]` |
| POST | `invoice-templates/{id}/set-default/` | marks this template default, demoting any other |
| GET | `invoice-templates/default/` | **authenticated only, no `settings.view` required** — the template POS/Sale/Purchase printing uses; returns `null` if none is set |

`POST invoice-templates/` accepts a `base_template` slug (from
`base-templates/`) and omits `layout`/style fields to seed them from that
preset; sending an explicit `layout` skips the preset entirely. `layout` is
a JSON object with six top-level sections (`header`, `customerInfo`,
`invoiceInfo`, `productTable`, `totals`, `footer`) — each field inside a
section is loosely validated (only the six top-level keys are checked) so
new fields can be added later without a backend migration.

## Activity — authenticated (no extra permission)

| Method | Path | Notes |
| --- | --- | --- |
| GET | `notifications/` | scoped to the current user; **unpaginated** — a bare array, not `{count, results}` |
| POST | `notifications/{id}/read/`, `notifications/read_all/` | note the underscore in `read_all` |
| GET | `activity-logs/` | optional `?user_id=`; human-readable action summaries |

There is no `/audit-logs/` endpoint — the frontend has UI for a separate
field-level audit-diff view, but no backend audit-diffing system exists yet
(v2.0 item). It renders an empty list rather than erroring.

## Health check (no auth)

| Method | Path | Response |
| --- | --- | --- |
| GET | `/health/` (not under `/api/v1/`) | `{status: "healthy", database: "ok"}` or 503 |

## Error contract

Every error response follows the same shape (see
`apps/core/exceptions.py::api_exception_handler`):

```json
{ "detail": "Human-readable message", "code": "stable_machine_code", "fields": { "field_name": ["..."] } }
```

`code` is stable and safe to branch on in the frontend (e.g.
`insufficient_stock`, `walk_in_requires_full_payment`, `empty_sale`).
`fields` is only present for DRF validation errors (400).

## Pagination

List endpoints use `StandardPagination`: `?page=1&page_size=20` (default 20,
max 200). Response shape: `{count, next, previous, results}`.
