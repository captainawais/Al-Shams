import type {
  DashboardSummary,
  LowStockItem,
  RecentPurchase,
  RecentSale,
  SalesTrendPoint,
  TopProduct,
} from "./types";

/**
 * Development mock for the dashboard. Values approximate a mid-size Karyana /
 * wholesale store's daily figures so the UI can be evaluated realistically
 * before the Django analytics endpoints exist. Only used when `env.useMocks`.
 */
function delay<T>(value: T, ms = 400): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(value), ms));
}

export const dashboardMock = {
  summary: (): Promise<DashboardSummary> =>
    delay({
      todaySales: 284350,
      todayPurchases: 176200,
      todayProfit: 58940,
      todayExpenses: 12480,
      cashSales: 198100,
      creditSales: 86250,
      inventoryValue: 4820000,
      lowStockCount: 14,
      outOfStockCount: 3,
      pendingReceivables: 642300,
      pendingPayables: 389750,
      trends: {
        sales: { value: 8.4, direction: "up", label: "vs yesterday" },
        purchases: { value: 3.1, direction: "down", label: "vs yesterday" },
        profit: { value: 12.7, direction: "up", label: "vs yesterday" },
        expenses: { value: 2.2, direction: "up", label: "vs yesterday" },
      },
    }),

  salesTrend: (): Promise<SalesTrendPoint[]> =>
    delay([
      { label: "Mon", sales: 210000, purchases: 140000 },
      { label: "Tue", sales: 248000, purchases: 132000 },
      { label: "Wed", sales: 196000, purchases: 168000 },
      { label: "Thu", sales: 272000, purchases: 150000 },
      { label: "Fri", sales: 318000, purchases: 205000 },
      { label: "Sat", sales: 356000, purchases: 188000 },
      { label: "Sun", sales: 284350, purchases: 176200 },
    ]),

  topProducts: (): Promise<TopProduct[]> =>
    delay([
      { id: 1, name: "Sona Basmati Rice", unitsSold: 320, revenue: 512000 },
      { id: 2, name: "Sunridge Chakki Atta 20kg", unitsSold: 210, revenue: 315000 },
      { id: 3, name: "Dalda Cooking Oil 5L", unitsSold: 148, revenue: 236800 },
      { id: 4, name: "White Sugar (loose)", unitsSold: 540, revenue: 189000 },
      { id: 5, name: "Chana Daal", unitsSold: 132, revenue: 92400 },
    ]),

  recentSales: (): Promise<RecentSale[]> =>
    delay([
      { id: 1, invoiceNo: "INV-24817", customer: "Karachi General Store", amount: 48200, paymentType: "credit", status: "partial", createdAt: new Date().toISOString() },
      { id: 2, invoiceNo: "INV-24816", customer: "Walk-in", amount: 3450, paymentType: "cash", status: "paid", createdAt: new Date().toISOString() },
      { id: 3, invoiceNo: "INV-24815", customer: "Al-Madina Traders", amount: 126400, paymentType: "credit", status: "unpaid", createdAt: new Date().toISOString() },
      { id: 4, invoiceNo: "INV-24814", customer: "Walk-in", amount: 8900, paymentType: "cash", status: "paid", createdAt: new Date().toISOString() },
      { id: 5, invoiceNo: "INV-24813", customer: "New Sabzi Mandi Shop", amount: 21750, paymentType: "cash", status: "paid", createdAt: new Date().toISOString() },
    ]),

  recentPurchases: (): Promise<RecentPurchase[]> =>
    delay([
      { id: 1, purchaseNo: "PO-3390", supplier: "Sona Rice Mills", amount: 176200, status: "partial", createdAt: "2026-07-14T09:12:00Z" },
      { id: 2, purchaseNo: "PO-3389", supplier: "Sunridge Foods", amount: 91000, status: "paid", createdAt: "2026-07-12T14:30:00Z" },
      { id: 3, purchaseNo: "PO-3388", supplier: "Dalda Foods", amount: 111050, status: "unpaid", createdAt: "2026-07-10T11:05:00Z" },
      { id: 4, purchaseNo: "PO-3387", supplier: "National Foods", amount: 38400, status: "paid", createdAt: "2026-07-08T16:20:00Z" },
      { id: 5, purchaseNo: "PO-3386", supplier: "Sona Rice Mills", amount: 200000, status: "paid", createdAt: "2026-07-05T10:45:00Z" },
    ]),

  lowStock: (): Promise<LowStockItem[]> =>
    delay([
      { id: 12, name: "Chana Daal", stock: 4, unit: "bag", minStock: 10 },
      { id: 27, name: "Dalda Cooking Oil 5L", stock: 6, unit: "carton", minStock: 15 },
      { id: 33, name: "Red Chilli Powder", stock: 2, unit: "kg", minStock: 20 },
      { id: 41, name: "Basmati Rice (loose)", stock: 0, unit: "kg", minStock: 50 },
    ]),
};
