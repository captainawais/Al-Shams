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
    suppliers: "/suppliers/",
    supplierDetail: (id: string | number) => `/suppliers/${id}/`,
    supplierLedger: (id: string | number) => `/suppliers/${id}/ledger/`,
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
  },
  settings: {
    company: "/settings/company/",
    companyLogo: "/settings/company/logo/",
    preferences: "/settings/preferences/",
    backups: "/settings/backups/",
    backupDownload: (id: string) => `/settings/backups/${id}/download/`,
    backupRestore: (id: string) => `/settings/backups/${id}/restore/`,
  },
  setup: {
    status: "/setup/status/",
    initialize: "/setup/initialize/",
  },
  branding: "/branding/",
  receiptProfile: "/receipt-profile/",
  about: "/about/",
} as const;
