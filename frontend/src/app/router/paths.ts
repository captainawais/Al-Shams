/**
 * Canonical route paths. Import from here instead of hardcoding strings so that
 * links, redirects, and the navigation config never drift out of sync.
 */
export const paths = {
  // First-run
  setup: "/setup",

  // Auth
  login: "/login",
  forgotPassword: "/forgot-password",
  forgotUsername: "/forgot-username",
  resetPassword: "/reset-password",

  // App
  dashboard: "/",
  pos: "/pos",

  // Catalog
  products: "/products",
  productNew: "/products/new",
  productDetail: (id: string | number = ":id") => `/products/${id}`,
  categories: "/categories",
  brands: "/brands",
  units: "/units",

  // Inventory
  inventory: "/inventory",
  stockAdjustments: "/inventory/adjustments",
  warehouses: "/inventory/warehouses",

  // Sales
  sales: "/sales",
  saleDetail: (id: string | number = ":id") => `/sales/invoice/${id}`,
  salesReturns: "/sales/returns",

  // Purchases
  purchases: "/purchases",
  purchaseDetail: (id: string | number = ":id") => `/purchases/order/${id}`,
  purchaseNew: "/purchases/new",
  purchaseReturns: "/purchases/returns",

  // Parties
  customers: "/customers",
  customerDetail: (id: string | number = ":id") => `/customers/${id}`,
  suppliers: "/suppliers",
  supplierDetail: (id: string | number = ":id") => `/suppliers/${id}`,

  // Accounting
  accounting: "/accounting",
  expenses: "/accounting/expenses",
  income: "/accounting/income",

  // Reports & analytics
  reports: "/reports",

  // Admin
  users: "/users",
  roles: "/roles",
  settings: "/settings",
  invoiceDesigner: "/settings/invoice-designer",
  invoiceDesignerEdit: (id: string | number = ":id") => `/settings/invoice-designer/${id}`,
  notifications: "/notifications",
  activityLogs: "/activity-logs",

  // Misc
  notFound: "*",
} as const;
