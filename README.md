# Smart POS Software

A commercial ERP and Point-of-Sale platform for wholesale and retail
businesses — inventory (bag/kg/gram/piece/packet/carton), POS, purchasing,
customer/supplier ledgers, and accounting, in English and Urdu.

Every business's own name, logo, and contact details are configured once
during first-run setup and shown everywhere — the software product's own
identity only ever appears in **Settings → About**.

> **Status: Version 1.0.5 — Commercial Production Ready.** Frontend, backend,
> database, desktop application, and documentation are complete. The desktop
> app defaults to a zero-configuration **SQLite** database (no installation,
> no setup, works out of the box) with **PostgreSQL** available as an
> advanced opt-in mode for larger, multi-computer setups. This release adds
> mandatory OTP-verified Owner email during setup, Forgot Username and
> email-change flows, configurable outbound SMTP so recovery mail actually
> reaches a real inbox, a Purchase Return creation workflow with
> over-return validation, a customer module slice (tags, blacklist, merge,
> quick-add, profile analytics), a logo management system with validation
> and fallback, SKU/name auto-fill, and a universal Export-All-Data /
> bulk-import feature. See [CHANGELOG.md](CHANGELOG.md) for what shipped in
> this release, [FINAL_ACCEPTANCE_REPORT.md](FINAL_ACCEPTANCE_REPORT.md) for
> the acceptance test record, and [PROJECT_HANDOVER.md](PROJECT_HANDOVER.md)
> for the full handover.

---

## Repository layout

```
Al-Shams/
├── frontend/     React 19 + TypeScript + Vite — web UI
├── backend/      Django + DRF + PostgreSQL — REST API
├── desktop/      Electron shell — packages frontend + backend as a Windows app
└── README.md     you are here
```

Frontend and backend are separate applications that talk only over a REST API.
The desktop app does not introduce a third codebase — it wraps the same built
frontend and the same Django backend in a native Windows shell so the product
can run entirely offline on a customer's own computer.

## What's built

| Area | Modules |
| --- | --- |
| Overview | Dashboard (KPIs, sales/purchase trend, low-stock alerts) |
| Selling | Point of Sale (barcode + keyboard entry, bag/kg/gram units, split payments, credit, receipt printing), Sales, Sales Returns |
| Buying | Purchases (immediate receipt or save-as-draft → receive later), Purchase Returns |
| Catalog | Products (barcode, alternate units, expiry/batch, default supplier), Categories (parent/sort order), Brands, Units — English, Urdu, and Roman Urdu names/search |
| Inventory | Stock (bag + loose-kg positions), Movements, Adjustments, Warehouses |
| Parties | Customers (walk-in & regular, credit limits, ledger, statement export), Suppliers (ledger, payables, statement export) |
| Finance | Cash Book, Expenses, Income, Reports (~20 report types incl. sales, purchases, inventory valuation, P&L, top customers, tax/discount summaries, stock aging — CSV/Excel export) |
| Admin | Users, Roles & Permissions, Activity & Audit logs, Notifications, Company Settings, Backups |
| Onboarding | First-Run Setup Wizard (business profile, printer/receipt settings, admin account) |

### Business behaviour that matters

- **Bag ↔ kilogram ↔ gram inventory.** Products carry a base unit and a
  standard bag weight. Stock is tracked internally in kilograms and displayed
  the way a shopkeeper thinks (bags + loose kg); the POS sells in any of the
  three units from the same product.
- **Negative stock is refused by default, configurably.** Sales,
  transfer-out, and purchase-return movements are blocked if they would take
  a product below zero, unless **Settings → Business Rules → Warn on
  negative stock** is turned off; purchases and sale returns are never
  restricted, since goods are always flowing back in.
- **The server owns the money.** Every total shown while editing is a live
  preview computed on the client; the backend independently recomputes line
  discounts, order discounts, and tax and stores the authoritative figures —
  the client's numbers are never trusted for what gets written to the ledger.
- **Cached balances, append-only ledgers.** Customer/supplier balances and
  stock quantities are cached fields for fast reads, but every change is also
  recorded as an immutable ledger/movement row, so the full history can always
  be reconstructed and reconciled.

## Tech stack

| Layer | Choice |
| --- | --- |
| Frontend | React 19, TypeScript, Vite 6, React Router 7, TanStack Query 5, Tailwind 3, Radix UI, React Hook Form + Zod, Recharts, i18next |
| Backend | Python, Django 5, Django REST Framework, SQLite (default) or PostgreSQL (advanced), SimpleJWT |
| Desktop | Electron 33, electron-builder (Windows NSIS installer) |

## Quick start — running from source

See [INSTALLATION.md](INSTALLATION.md) for the full, step-by-step guide
(PostgreSQL setup, backend, frontend, and the desktop app). The short version:

```bash
# Backend
cd backend
python -m venv .venv && .venv\Scripts\activate
pip install -r requirements/dev.txt
cp .env.example .env              # USE_SQLITE=True runs without PostgreSQL
python manage.py migrate
python manage.py runserver        # http://localhost:8000/api/v1/

# Frontend (separate terminal)
cd frontend
npm install
cp .env.example .env
npm run dev                       # http://localhost:5173
```

The first time you open the app with an empty database, it shows the
**First-Run Setup Wizard** instead of a login screen — no manual database
seeding or Django admin commands are required.

## Documentation

| Document | Purpose |
| --- | --- |
| [INSTALLATION.md](INSTALLATION.md) | Fresh-machine setup: prerequisites, backend, frontend, desktop installer |
| [DEPLOYMENT_GUIDE.md](DEPLOYMENT_GUIDE.md) | Production deployment options (desktop app vs. server deployment) |
| [USER_MANUAL.md](USER_MANUAL.md) | Day-to-day usage: POS, sales, purchases, inventory, reports |
| [ADMIN_MANUAL.md](ADMIN_MANUAL.md) | Roles/permissions, settings, backups, user management |
| [API_DOCUMENTATION.md](API_DOCUMENTATION.md) | Every REST endpoint, request/response shape, and permission required |
| [DATABASE_SCHEMA.md](DATABASE_SCHEMA.md) | Every model, field, relationship, and constraint |
| [CHANGELOG.md](CHANGELOG.md) | Version history |
| [PROJECT_HANDOVER.md](PROJECT_HANDOVER.md) | What's verified, what's manual, and what's next (v2.0) |
| [frontend/docs/ARCHITECTURE.md](frontend/docs/ARCHITECTURE.md) | Frontend conventions and module structure |

## Development

Every change must keep these gates green:

```bash
# Backend
cd backend
./.venv/Scripts/python.exe -m ruff check .
./.venv/Scripts/python.exe manage.py check
./.venv/Scripts/python.exe manage.py makemigrations --check
./.venv/Scripts/python.exe -m pytest

# Frontend
cd frontend
npx tsc -b            # types
npm run lint          # lint (zero warnings)
npm run build          # production build
```

---

© 2026 Tech Fact Official. All rights reserved.
