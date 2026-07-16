# API Documentation

Base URL: `http://<host>:8000/api/v1/` (`http://127.0.0.1:8000/api/v1/` for the
desktop app). All paths below are relative to this base and end with a
trailing slash (Django's `APPEND_SLASH`).

## Authentication

JWT via SimpleJWT. Every endpoint except `auth/login/`, `auth/token/refresh/`,
`auth/password/forgot/`, `auth/password/reset/`, `setup/status/`,
`setup/initialize/`, and `health/` requires:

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

Access tokens expire in 30 minutes by default (`JWT_ACCESS_MINUTES`), refresh
in 7 days (`JWT_REFRESH_DAYS`). Refresh tokens rotate on every use and the
previous one is blacklisted.

## First-run setup (no auth)

| Method | Path | Body | Response |
| --- | --- | --- | --- |
| GET | `setup/status/` | — | `{is_configured: bool}` |
| POST | `setup/initialize/` | multipart: `business_name`, `business_type?`, `owner_name?`, `phone?`, `whatsapp?`, `email?`, `address?`, `logo?` (file), `language?`, `currency?`, `printer_name?`, `printer_paper_width?`, `printer_paper_height?`, `receipt_header?`, `receipt_footer?`, `admin_username`, `admin_password` | 201, or 409 if already configured |

`setup/initialize/` can only ever succeed once — it refuses outright the
moment any `User` row exists.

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
| GET/POST | `products/`, `categories/`, `brands/`, `units/` |
| GET/PATCH/DELETE | `products/{id}/`, `categories/{id}/`, `brands/{id}/`, `units/{id}/` |

`products/` and `categories/`/`brands/` search across `name`, `name_ur`, and
the `aliases` (Roman-Urdu) field.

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

Ledger response shape: `{opening_balance, closing_balance, total_debit, total_credit, entries: [...]}`.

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
a balance due.

### `POST sales/pos/` response

```json
{
  "id": 101, "invoice_no": "INV-30101", "customer_name": "Walk-in",
  "subtotal": 15200, "discount_total": 250, "tax_amount": 0,
  "grand_total": 14950, "paid_amount": 15000, "change_due": 50,
  "balance_due": 0, "created_at": "2026-07-16T10:00:00Z"
}
```

## Purchases — `purchase.view` / `purchase.manage`

| Method | Path | Notes |
| --- | --- | --- |
| GET/POST | `purchases/orders/` | POST records a receipt (stock-in + supplier ledger posting) |
| GET | `purchases/orders/{id}/` | includes lines |
| GET/POST | `purchases/returns/` | POST body: `{purchase_id, reason, lines: [...]}` |

### `POST purchases/orders/` request

```json
{
  "supplier_id": 3, "warehouse_id": 1, "supplier_invoice_no": "SUP-INV-2201",
  "date": "2026-07-16",
  "lines": [{"product_id": 5, "unit": "kg", "quantity": 100, "unit_price": 200, "discount": 0}],
  "order_discount": 0, "tax_rate": 0, "paid_amount": 10000, "payment_mode": "cash"
}
```

## Accounting — `accounting.view` / `accounting.manage`

| Method | Path |
| --- | --- |
| GET/POST/PATCH/DELETE | `accounting/expenses/`, `accounting/income/` |
| GET | `accounting/payments/customer_payments/`, `accounting/payments/supplier_payments/` |
| GET | `accounting/cashbook/summary/` |

## Reports — `report.view`

| Method | Path |
| --- | --- |
| GET | `reports/sales/`, `reports/purchases/`, `reports/inventory/`, `reports/profit_loss/` |

## Dashboard — `dashboard.view`

| Method | Path |
| --- | --- |
| GET | `dashboard/summary/`, `dashboard/sales_trend/`, `dashboard/top_products/`, `dashboard/recent_sales/`, `dashboard/recent_purchases/`, `dashboard/low_stock/` |

## Company settings — `settings.view` / `settings.manage`

| Method | Path | Notes |
| --- | --- | --- |
| GET | `settings/company/` | full `{company, printer, preferences, backup}` document |
| PATCH | `settings/company/` | body: any one (or more) of `{company, printer, preferences, backup}` — each section is sent whole (not a true partial), matching each Settings tab's own save action |
| POST | `settings/company/logo/` | multipart: `logo` (file) — returns the updated document |
| GET | `settings/backups/` | array of `{id, created_at, size_bytes, kind}` — every `.dump` file on disk, newest first |
| POST | `settings/backups/` | triggers `manage.py backup_db` synchronously; 500 with a clean `{"detail": ...}` if the database isn't PostgreSQL |
| GET | `settings/backups/{id}/download/` | streams the backup file |
| POST | `settings/backups/{id}/restore/` | triggers `manage.py restore_db {id} --yes` synchronously |

### `GET/PATCH settings/company/` shape

```json
{
  "company": {
    "name": "Karachi Grocers", "legal_name": null, "business_type": "Grocery",
    "tax_number": null, "phone": "0300...", "whatsapp": "0300...", "email": "...",
    "address": "...", "city": null, "logo_url": "http://.../company/logo.png",
    "receipt_header": "Welcome!", "receipt_footer": "Thank you!",
    "currency": "PKR", "locale": "en"
  },
  "printer": {
    "receipt_width": "80mm", "auto_print": true, "print_logo": true,
    "print_tax_number": false, "copies": 1
  },
  "preferences": {
    "default_tax_rate": "0.00", "allow_below_cost": false,
    "enforce_credit_limit": true, "warn_negative_stock": true, "overdue_after_days": 30
  },
  "backup": {
    "auto_backup_enabled": false, "frequency": "daily",
    "retention_count": 7, "last_backup_at": null
  }
}
```

`preferences` and `backup.frequency`/`.retention_count`/`.auto_backup_enabled`
persist correctly but are **not yet enforced/scheduled** — see
PROJECT_HANDOVER.md.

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
