# Architecture & Conventions

This document explains how the Al Shams ERP frontend is structured and how to
extend it consistently. Read it before adding a module.

## Guiding principles

1. **Backend independence.** The UI depends on the service layer, never on a
   specific backend. Swapping mocks for Django touches only `.service.ts` files
   and `.env`.
2. **Single responsibility.** Components render; hooks manage server state;
   services talk to the API; utilities are pure. No layer reaches past its
   neighbour.
3. **Feature-based modularity.** Everything for a business capability lives under
   `src/features/<feature>/`. Modules never import each other's internals —
   share via `src/components`, `src/lib`, `src/constants`, or `src/types`.
4. **Typed contracts everywhere.** Request/response models mirror DRF serializers
   so the compiler catches integration drift.

## Layered data flow

```
Page component
  → feature hook (TanStack Query)      // caching, loading, error, refetch
    → feature service (*.service.ts)   // the ONLY backend seam
      → api client (Axios helpers)     // auth, refresh, error normalisation
        → Django REST Framework
```

- The service decides between the **HTTP path** and the **mock adapter** using
  `env.useMocks`. Everything above the service is identical in both modes.
- Errors surface as `ApiError` (`src/lib/api/api-error.ts`) with `status`,
  `code`, and per-field `fieldErrors` — forms read `fieldErrors` to show
  inline validation from DRF.

## Adding a new feature module

Example: adding **Suppliers**.

1. **Types** — `features/suppliers/types.ts`
   Define the entity, the input payload (mirrors the serializer), and filters.

2. **Endpoints** — add paths to `src/lib/api/endpoints.ts` (already stubbed for
   most modules).

3. **Service** — `features/suppliers/suppliers.service.ts`
   Implement `list/getById/create/update/remove`, branching on `env.useMocks`.
   Use `toPage()` to normalise DRF pagination.

4. **Mock (optional, dev)** — `features/suppliers/suppliers.mock.ts`
   Realistic sample data so the UI is demoable before the endpoint exists.

5. **Query keys** — add a namespace to `src/lib/api/query-keys.ts`.

6. **Hooks** — `features/suppliers/hooks.ts`
   Thin wrappers: `useSuppliers(filters)`, `useSupplier(id)`, plus mutations
   that `invalidateQueries` on success.

7. **Pages** — `features/suppliers/pages/…`
   Compose `PageHeader`, `DataTable`, `Pagination`, and shared UI. No fetching in
   the component — call the hooks.

8. **Route** — register a lazy page in `src/app/router/AppRouter.tsx` behind the
   appropriate `ProtectedRoute` permission, and replace the placeholder.

9. **Navigation** — the sidebar auto-renders from `src/constants/navigation.ts`;
   add/adjust the entry and its `permission`.

## Design system

- Colors are **semantic CSS tokens** (`--primary`, `--muted-foreground`, …)
  defined once for light and overridden for dark in `src/styles/globals.css`.
  Components use Tailwind classes bound to these tokens (`bg-primary`,
  `text-muted-foreground`) — never hardcoded colors — so theming is automatic.
- UI primitives live in `components/ui` (Radix + CVA variants). Cross-feature
  building blocks (`StatCard`, `DataTable`, `EmptyState`, `PageHeader`,
  `Pagination`) live in `components/common`.
- Money/number/date formatting is centralised in `src/lib/utils/format.ts`
  (PKR + `en-PK` by default). Never format currency inline.

## Authentication & authorization

- `authService` handles login/logout/refresh; tokens live behind
  `tokenStorage` (swap the storage strategy without touching callers).
- The Axios client silently refreshes an expired access token once and replays
  the request; if refresh fails it emits `AUTH_EXPIRED_EVENT` and the
  `AuthProvider` clears the session.
- `ProtectedRoute` guards routes and can require a `Permission`. The sidebar and
  guards use the RBAC matrix in `src/constants/roles.ts`. **The backend remains
  the real authority** — the frontend RBAC only shapes UX.

## Inventory unit model

Products carry a `base_unit` and (for weight goods) a `bag_weight_kg`. The
intelligent bag ↔ kilogram conversion, opened-bag remainders, and stock
adjustments are **computed by the Django backend** during sales/purchases; the
frontend models and displays them (`src/constants/units.ts`, product types) and
sends the necessary fields.

## Electron packaging (future)

The build already uses relative asset paths (`base: "./"`). For desktop
packaging, swap `BrowserRouter` for `HashRouter` in `AppRouter.tsx` — navigation
uses the `paths` registry, so no links change.
