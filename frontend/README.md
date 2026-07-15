# Al Shams Traders — ERP & Smart POS (Frontend)

A commercial-grade ERP and Point-of-Sale platform for Pakistan's Karyana stores,
Gala Mandi, rice/flour shops, wholesale grocers, and general stores. This
repository contains the **frontend**, built to integrate with a separate
**Django + Django REST Framework + PostgreSQL** backend.

> The UI is completely backend-independent. It talks to the outside world only
> through a typed **service layer**, so connecting the real Django API is a
> configuration change — not a rewrite.

---

## Tech stack

| Concern            | Choice                                             |
| ------------------ | -------------------------------------------------- |
| Framework          | React 19 + TypeScript                              |
| Build tool         | Vite 6                                             |
| Routing            | React Router 7 (Electron-ready — swap to HashRouter) |
| Server state       | TanStack Query 5                                   |
| Forms & validation | React Hook Form + Zod                              |
| Styling            | Tailwind CSS 3 + CSS design tokens (light/dark)    |
| UI primitives      | Radix UI + shadcn-style components                 |
| HTTP               | Axios (JWT auth + silent refresh interceptors)     |
| Charts             | Recharts                                           |
| Notifications      | Sonner                                             |

## Getting started

```bash
cd frontend
npm install
cp .env.example .env      # adjust VITE_API_BASE_URL for your backend
npm run dev               # http://localhost:5173
```

**Demo mode** is on by default (`VITE_USE_MOCKS=true`), so the app runs fully
without a backend. Sign in with:

| Username     | Password  | Role       |
| ------------ | --------- | ---------- |
| `owner`      | `alshams` | Owner      |
| `manager`    | `alshams` | Manager    |
| `cashier`    | `alshams` | Cashier    |
| `accountant` | `alshams` | Accountant |

### Scripts

| Command             | Purpose                              |
| ------------------- | ------------------------------------ |
| `npm run dev`       | Start the dev server                 |
| `npm run build`     | Type-check + production build        |
| `npm run preview`   | Preview the production build         |
| `npm run typecheck` | Type-check without emitting          |
| `npm run lint`      | Lint the codebase                    |

## Connecting the Django backend

1. Set `VITE_USE_MOCKS=false` and `VITE_API_BASE_URL` in `.env`.
2. Ensure the backend exposes the endpoints in
   [`src/lib/api/endpoints.ts`](src/lib/api/endpoints.ts) and uses SimpleJWT
   (`/auth/login/`, `/auth/token/refresh/`).
3. That's it — no component changes are required. Services already send/normalise
   DRF-shaped requests and paginated responses.

## Architecture

```
UI (pages/components)
      │  calls hooks
      ▼
React Query hooks  ──►  Service layer  ──►  API client (Axios)  ──►  Django REST API
      ▲                     │                      │
      └── cache/refresh     └── mock adapter       └── JWT attach + refresh + error normalise
                              (dev only)
```

- **Components never fetch or touch storage.** They call feature hooks.
- **Hooks** wrap TanStack Query around **services**.
- **Services** are the single seam to the backend and branch to a **mock
  adapter** only while `VITE_USE_MOCKS` is on.
- **The API client** attaches JWTs, transparently refreshes expired tokens, and
  converts every failure into a normalised `ApiError`.

See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) for the full folder structure,
conventions, and how to add a new module.

## Folder structure (high level)

```
src/
  app/            # providers, router, layouts — app-level wiring
  components/
    ui/           # shadcn-style primitives (button, card, table, …)
    common/       # cross-feature building blocks (DataTable, StatCard, …)
    layout/       # Sidebar, Topbar
  features/       # one folder per business module (auth, dashboard, products, …)
    <feature>/
      pages/      # route components
      hooks.ts    # React Query hooks
      *.service.ts# backend boundary
      *.mock.ts   # dev-only mock adapter
      types.ts    # request/response models
      schemas.ts  # Zod validation
  lib/
    api/          # client, endpoints, query-client, error, pagination, keys
    storage/      # token storage
    utils/        # cn, formatting (PKR currency, dates, units)
  constants/      # roles/permissions, units, navigation
  types/          # shared domain types
  hooks/          # shared hooks
  config/         # env
  styles/         # global CSS + design tokens
```

## Modules

All modules below are implemented end-to-end (typed contracts → service → hooks →
UI with loading, empty, error, and success states) and verified against `tsc`,
`eslint`, `vite build`, and in-browser.

| Area | Modules |
| --- | --- |
| Overview | Dashboard (KPIs, sales/purchase chart, low stock, recent sales, top products) |
| Selling | **Point of Sale** (barcode + keyboard entry, bag/kg units, split payments, credit, receipt printing), Sales, Sales Returns |
| Buying | Purchases (incl. purchase entry / stock-in), Purchase Returns |
| Catalog | Products, Categories, Brands, Units |
| Inventory | Stock (bag + loose-kg positions), Movements, Adjustments, Warehouses |
| Parties | Customers (walk-in & regular, credit limits, ledger, timeline), Suppliers (ledger, payables) |
| Finance | Cash Book, Expenses, Income, Reports & Analytics (P&L, category & product performance, CSV export) |
| Admin | Users, Roles & Permissions matrix, Activity & Audit logs, Notifications, Settings (business profile, printing, business rules, backup & restore) |

### Key business behaviour

- **Bag ↔ kilogram inventory.** Products define a base unit and standard bag
  weight. Stock shows real positions (`120 bag + 16 kg`), the POS sells bags or
  loose kg from the same product, and adjustments accept either unit. The
  frontend captures intent and previews conversions; **Django performs the
  authoritative conversion, stock deduction, and ledger postings.**
- **Credit control.** Regular customers carry a credit limit; the POS surfaces
  over-limit warnings and only offers credit tender for ledgered customers.
- **Money is never trusted client-side.** Cart/purchase totals are a live
  preview only — the backend recomputes and stores the authoritative figures.

## Status

Feature-complete against the commercial ERP scope and running on mock data.
Remaining work is backend integration (`VITE_USE_MOCKS=false`) plus the
communication add-ons (WhatsApp / SMS / email campaigns), which are modelled in
the customer data but not yet given a UI.

---

© Al Shams Traders. Built to enterprise standards for real-world deployment.
