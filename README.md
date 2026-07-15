# Al Shams Traders — ERP & Smart POS

A commercial ERP and Point-of-Sale platform built for Pakistan's Karyana stores,
Gala Mandi, rice and flour shops, wholesale grocers, and general stores.

> **Status:** Frontend is feature-complete against a swappable mock layer.
> Backend is live for auth, catalog, and inventory — including the real
> bag↔kilogram stock engine. See the roadmap below.

---

## Repository layout

```
Al-Shams/
├── frontend/     React 19 + TypeScript + Vite   (feature-complete)
├── backend/      Django + DRF + PostgreSQL      (in progress)
└── README.md     you are here
```

Frontend and backend are deliberately separate applications that talk only over
a REST API. The frontend has **no backend dependency** — it reaches the outside
world through a single typed service layer, so the API can be developed and
swapped in without touching a single component.

## Quick start (frontend)

```bash
cd frontend
npm install
cp .env.example .env
npm run dev            # http://localhost:5173
```

Demo mode is on by default (`VITE_USE_MOCKS=true`), so the app runs fully with no
backend. Sign in with:

| Username     | Password  | Role       |
| ------------ | --------- | ---------- |
| `owner`      | `alshams` | Owner      |
| `manager`    | `alshams` | Manager    |
| `cashier`    | `alshams` | Cashier    |
| `accountant` | `alshams` | Accountant |

See [`frontend/README.md`](frontend/README.md) for the full module list and
[`frontend/docs/ARCHITECTURE.md`](frontend/docs/ARCHITECTURE.md) for conventions.

## What's built

| Area | Modules |
| --- | --- |
| Overview | Dashboard (KPIs, sales/purchase chart, low-stock & recovery alerts) |
| Selling | **Point of Sale** (barcode + keyboard entry, bag/kg units, split payments, credit, receipt printing), Sales, Sales Returns |
| Buying | Purchases (incl. purchase entry / stock-in), Purchase Returns |
| Catalog | Products, Categories, Brands, Units |
| Inventory | Stock (bag + loose-kg positions), Movements, Adjustments, Warehouses |
| Parties | Customers (walk-in & regular, credit limits, ledger, timeline), Suppliers (ledger, payables) |
| Finance | Cash Book, Expenses, Income, Reports & Analytics (P&L, CSV export) |
| Admin | Users, Roles & Permissions, Activity & Audit logs, Notifications, Settings |

### Business behaviour that matters

- **Bag ↔ kilogram inventory.** Products carry a base unit and a standard bag
  weight. Stock reads the way a shopkeeper thinks (`120 bag + 16 kg`), the POS
  sells bags *or* loose kg from the same product, and adjustments accept either.
- **Credit control.** Regular customers carry a credit limit; the POS surfaces
  over-limit warnings and only offers credit tender to ledgered customers.
- **The server owns the money.** All totals shown while editing are a live
  preview; the backend recomputes and stores the authoritative figures.

## Tech stack

| Layer | Choice |
| --- | --- |
| Frontend | React 19, TypeScript, Vite 6, React Router 7, TanStack Query 5, Tailwind 3, Radix UI, React Hook Form + Zod, Recharts |
| Backend *(planned)* | Python, Django, Django REST Framework, PostgreSQL, Redis, Celery |
| Infrastructure *(planned)* | Docker, Gunicorn, Nginx |

## Quick start (backend)

```bash
cd backend
python -m venv .venv
.venv/Scripts/activate           # Windows;  source .venv/bin/activate on Unix
pip install -r requirements/dev.txt
cp .env.example .env             # USE_SQLITE=True runs without PostgreSQL
python manage.py migrate
python manage.py createsuperuser
python manage.py runserver       # http://localhost:8000/api/v1/
```

See [`backend/README.md`](backend/README.md) for the architecture and error contract.

## Roadmap

- [x] **1 — Frontend.** All modules, states, forms, tables, dialogs, filters, navigation.
- [ ] **2 — Backend foundation.** Django + DRF apps, models, serializers, views, permissions, services.
  - [x] Project, split settings, JWT auth, RBAC, error contract, health probe
  - [x] `core` — base models, permissions, pagination, exception handling
  - [x] `accounts` — User, roles, login/refresh/reset, user management
  - [x] `catalog` — products, categories, brands, units
  - [x] `inventory` — warehouses, stock, movements, **bag↔kg engine**
  - [ ] `parties` — customers, suppliers, ledgers
  - [ ] `sales` — invoices, POS checkout, returns
  - [ ] `purchases` — bills, stock-in, returns
  - [ ] `accounting` — expenses, income, cash book
  - [ ] `reports`, `notifications`, `company`
- [ ] **3 — Database design.** Normalised PostgreSQL schema with constraints, indexes, and audit fields.
- [ ] **4 — Integration.** Point the frontend service layer at the real API and retire the mock adapter.
- [ ] **5 — Packaging.** Docker Compose, deployment guide, and commercial documentation.

## Development

Every change must keep these three gates green:

```bash
cd frontend
npx tsc -b        # types
npm run lint      # lint (zero warnings)
npm run build     # production build
```

---

© Al Shams Traders. All rights reserved.
