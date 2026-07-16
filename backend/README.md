# Al Shams Traders ERP — Backend

Django + Django REST Framework API for the Al Shams Traders ERP & Smart POS.

> **This service is the authority.** The frontend's permission matrix only
> decides which menus to draw; every request is authorised here. Likewise all
> monetary totals and stock arithmetic are recomputed server-side — figures the
> client sends are treated as intent, never as fact.

## Quick start

```bash
cd backend
python -m venv .venv
.venv/Scripts/activate          # Windows;  source .venv/bin/activate on Unix
pip install -r requirements/dev.txt

cp .env.example .env            # then edit
python manage.py migrate
python manage.py createsuperuser
python manage.py runserver      # http://localhost:8000
```

The API is at `http://localhost:8000/api/v1/`, the admin at `/admin/`, and an
unauthenticated liveness probe at `/health/`.

### Database

PostgreSQL is the target for every environment. For a quick local run without
installing it, set `USE_SQLITE=True` in `.env` — development only; `prod.py`
refuses to boot on anything but PostgreSQL.

## Architecture

```
backend/
├── config/               project settings, urls, wsgi/asgi, celery
│   └── settings/         base.py + dev.py + prod.py + desktop.py
├── apps/
│   ├── core/             base models, permissions, pagination, exceptions,
│   │                     bootstrap_db/backup_db/restore_db management commands
│   ├── accounts/         User, roles, JWT auth
│   ├── catalog/          Category, Brand, Unit, Product (+ Urdu/Roman-Urdu)
│   ├── inventory/        Warehouse, Stock, StockMovement + bag/kg/gram engine
│   ├── parties/          Customer, Supplier + append-only ledgers
│   ├── sales/            Sale, SaleLine, SalesReturn, POS checkout
│   ├── purchases/        Purchase, PurchaseLine, PurchaseReturn
│   ├── accounting/       Expense, Income, cash book
│   ├── reports/          read-only aggregation endpoints
│   ├── dashboard/        read-only KPI/trend endpoints
│   ├── company/          singleton business profile + backups
│   ├── activity/         notifications, activity log
│   └── setup/            first-run detection + one-time initialization
└── requirements/         base.txt / dev.txt / prod.txt
```

App names mirror the frontend's feature modules one-to-one, so a domain change
lands in the same named place on both sides of the wire.

### Layering

```
urls -> views (HTTP concerns only)
          -> serializers (validation & shape)
              -> services (business rules, transactions, locking)
                  -> models (persistence)
```

**Services are the only place stock or money may change.** They run inside a
transaction and take a row-level lock, because two cashiers selling the last bag
at the same moment is a real scenario on a shop counter.

### Key decisions

- **Stock is derived, not declared.** `StockMovement` is an append-only ledger;
  `Stock.quantity` is a running cache updated in the same locked transaction.
  A quantity can therefore always be explained by its movements.
- **Bag ↔ kilogram conversion** lives in `inventory/services.convert_to_base_unit`.
  Selling 5 kg of a 40 kg bag consumes 0.125 of a bag, leaving 0.875 (= 35 kg)
  loose. Unsupported conversions raise rather than guess.
- **Fail closed.** DRF defaults to `IsAuthenticated`, and `HasPermission`
  refuses any view that forgets to declare its required permission.
- **Money is `Decimal`, never float**, at 2dp; quantities at 3dp so a bag
  fraction stays exact.
- **Soft delete** on business entities — an invoice referencing a deleted
  product must still render years later.

## Error contract

Every failure returns the shape the frontend's `ApiError` parses:

```jsonc
// form-level
{ "detail": "Not enough stock for Sona Basmati Rice.", "code": "insufficient_stock" }
// field-level (mapped onto the form by applyApiErrorsToForm)
{ "bag_weight_kg": ["Bag weight is required for products sold by bag."] }
```

## Endpoints

See [API_DOCUMENTATION.md](../API_DOCUMENTATION.md) at the repo root for the
full, per-endpoint reference. Paths mirror `frontend/src/lib/api/endpoints.ts`
exactly — the two files are the contract between the apps and must change
together.

## Database provisioning & maintenance

```bash
# One-time: create the app's PostgreSQL role/database from admin credentials
# (never touches pg_hba.conf or any server-level auth setting)
python manage.py bootstrap_db --pg-admin-user postgres --pg-admin-password <pw>

python manage.py backup_db                      # pg_dump -> backend/backups/
python manage.py restore_db backend/backups/<f>  # pg_restore --clean --if-exists
```

## Development

```bash
python manage.py check                # system checks
python -m ruff check . --exclude migrations,__pycache__,.venv   # lint
python -m pytest                      # tests
```

## Status

Version 1.0.0 — every app listed above is implemented, migrated, and tested.
See [../CHANGELOG.md](../CHANGELOG.md) and [../PROJECT_HANDOVER.md](../PROJECT_HANDOVER.md).
