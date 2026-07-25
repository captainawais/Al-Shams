/**
 * Single source of truth for every REST endpoint path (relative to the API base
 * URL configured in env). Centralising these keeps the Django URL contract in
 * one place — when the backend team finalises routes, only this file changes.
 *
 * Paths intentionally end with a trailing slash to match Django's default
 * `APPEND_SLASH` behaviour.
 */
export const endpoints = {
  auth: {
    login: "/auth/login/",
    logout: "/auth/logout/",
    refresh: "/auth/token/refresh/",
    me: "/auth/me/",
    forgotPassword: "/auth/password/forgot/",
    resetPassword: "/auth/password/reset/",
    changePassword: "/auth/password/change/",
    forgotUsername: "/auth/username/forgot/",
    requestEmailChangeOtp: "/auth/me/email/request-otp/",
    changeEmail: "/auth/me/email/",
  },
  users: {
    root: "/users/",
    detail: (id: string | number) => `/users/${id}/`,
    roles: "/roles/",
    permissions: "/permissions/",
  },
  catalog: {
    products: "/products/",
    productDetail: (id: string | number) => `/products/${id}/`,
    categories: "/categories/",
    brands: "/brands/",
    units: "/units/",
    productUnitConversions: "/product-unit-conversions/",
    productUnitConversionDetail: (id: string | number) => `/product-unit-conversions/${id}/`,
  },
  inventory: {
    stock: "/inventory/stock/",
    movements: "/inventory/movements/",
    adjustments: "/inventory/adjustments/",
    warehouses: "/inventory/warehouses/",
    valuation: "/inventory/valuation/",
  },
  parties: {
    customers: "/customers/",
    customerDetail: (id: string | number) => `/customers/${id}/`,
    customerLedger: (id: string | number) => `/customers/${id}/ledger/`,
    customerStatementExport: (id: string | number, period: string, format: "csv" | "xlsx") =>
      `/customers/${id}/statement/?period=${period}&file_format=${format}`,
    customerSummary: (id: string | number) => `/customers/${id}/summary/`,
    customerMerge: (id: string | number) => `/customers/${id}/merge/`,
    suppliers: "/suppliers/",
    supplierDetail: (id: string | number) => `/suppliers/${id}/`,
    supplierLedger: (id: string | number) => `/suppliers/${id}/ledger/`,
    supplierStatementExport: (id: string | number, period: string, format: "csv" | "xlsx") =>
      `/suppliers/${id}/statement/?period=${period}&file_format=${format}`,
  },
  sales: {
    orders: "/sales/orders/",
    orderDetail: (id: string | number) => `/sales/orders/${id}/`,
    returns: "/sales/returns/",
    pos: "/sales/pos/",
  },
  purchases: {
    orders: "/purchases/orders/",
    orderDetail: (id: string | number) => `/purchases/orders/${id}/`,
    draft: "/purchases/orders/draft/",
    receive: (id: string | number) => `/purchases/orders/${id}/receive/`,
    returns: "/purchases/returns/",
    payments: "/purchases/payments/",
  },
  accounting: {
    expenses: "/accounting/expenses/",
    income: "/accounting/income/",
    payments: "/accounting/payments/",
    receipts: "/accounting/receipts/",
    cashbook: "/accounting/cashbook/",
    journal: "/accounting/journal/",
  },
  dashboard: {
    summary: "/dashboard/summary/",
    salesTrend: "/dashboard/sales-trend/",
    topProducts: "/dashboard/top-products/",
    recentSales: "/dashboard/recent-sales/",
    recentPurchases: "/dashboard/recent-purchases/",
    lowStock: "/dashboard/low-stock/",
  },
  reports: {
    sales: "/reports/sales/",
    purchases: "/reports/purchases/",
    inventory: "/reports/inventory/",
    profitLoss: "/reports/profit-loss/",
    registry: (key: string) => `/reports/${key}/`,
    // `file_format`, not `format` — DRF reserves `?format=` for its own
    // content-negotiation override (see apps/reports/views.py::export).
    registryExport: (key: string, period: string, format: "csv" | "xlsx") =>
      `/reports/${key}/export/?period=${period}&file_format=${format}`,
  },
  settings: {
    company: "/settings/company/",
    companyLogo: "/settings/company/logo/",
    testEmail: "/settings/company/email/test/",
    preferences: "/settings/preferences/",
    backups: "/settings/backups/",
    backupDownload: (id: string) => `/settings/backups/${id}/download/`,
    backupRestore: (id: string) => `/settings/backups/${id}/restore/`,
    databaseInfo: "/settings/database-info/",
    dataExport: "/settings/data/export/",
    dataImport: (entity: "products" | "customers") => `/settings/data/import/${entity}/`,
  },
  setup: {
    status: "/setup/status/",
    requestOtp: "/setup/request-otp/",
    initialize: "/setup/initialize/",
  },
  invoiceTemplates: {
    root: "/invoice-templates/",
    detail: (id: string | number) => `/invoice-templates/${id}/`,
    baseTemplates: "/invoice-templates/base-templates/",
    setDefault: (id: string | number) => `/invoice-templates/${id}/set-default/`,
    default: "/invoice-templates/default/",
  },
  branding: "/branding/",
  receiptProfile: "/receipt-profile/",
  about: "/about/",
} as const;
