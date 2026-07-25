/**
 * Centralised React Query key factory.
 *
 * Co-locating keys prevents typos and makes cache invalidation predictable:
 * e.g. `queryClient.invalidateQueries({ queryKey: queryKeys.products.all })`
 * refetches every product list/detail query at once.
 *
 * List keys accept any serialisable filter object so each feature can pass its
 * own strongly-typed filters (ProductFilters, ProductFilters, …) without a
 * shared index signature.
 */
type FilterParams = Record<string, unknown> | object;

/**
 * Standard key set for a CRUD resource. Use with makeCrudHooks so cache
 * invalidation of `<resource>` refreshes every list & detail at once.
 */
export function makeResourceKeys(resource: string) {
  return {
    all: [resource] as const,
    list: (filters: FilterParams) => [resource, "list", filters] as const,
    detail: (id: string | number) => [resource, "detail", id] as const,
  };
}
export const queryKeys = {
  auth: {
    me: ["auth", "me"] as const,
  },
  dashboard: {
    all: ["dashboard"] as const,
    summary: ["dashboard", "summary"] as const,
    salesTrend: ["dashboard", "sales-trend"] as const,
    topProducts: ["dashboard", "top-products"] as const,
    recentSales: ["dashboard", "recent-sales"] as const,
    recentPurchases: ["dashboard", "recent-purchases"] as const,
    lowStock: ["dashboard", "low-stock"] as const,
  },
  products: makeResourceKeys("products"),
  customers: makeResourceKeys("customers"),
  suppliers: makeResourceKeys("suppliers"),
  categories: makeResourceKeys("categories"),
  brands: makeResourceKeys("brands"),
  units: makeResourceKeys("units"),
  warehouses: makeResourceKeys("warehouses"),
  expenses: makeResourceKeys("expenses"),
  income: makeResourceKeys("income"),
  sales: makeResourceKeys("sales"),
  purchases: makeResourceKeys("purchases"),
  users: makeResourceKeys("users"),
  invoiceTemplates: makeResourceKeys("invoice-templates"),
  productUnitConversions: makeResourceKeys("product-unit-conversions"),
} as const;
