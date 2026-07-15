import type { Trend } from "@/types/common";
import type { ID } from "@/types/common";

/** Aggregated KPI snapshot for the dashboard header cards. */
export interface DashboardSummary {
  todaySales: number;
  todayPurchases: number;
  todayProfit: number;
  todayExpenses: number;
  cashSales: number;
  creditSales: number;
  inventoryValue: number;
  lowStockCount: number;
  outOfStockCount: number;
  pendingReceivables: number;
  pendingPayables: number;
  /** Optional period-over-period trends keyed by metric. */
  trends?: Partial<Record<"sales" | "purchases" | "profit" | "expenses", Trend>>;
}

/** A single point on the sales-vs-purchases trend chart. */
export interface SalesTrendPoint {
  label: string;
  sales: number;
  purchases: number;
}

/** Top-selling product row. */
export interface TopProduct {
  id: ID;
  name: string;
  unitsSold: number;
  revenue: number;
}

/** Recent sale entry for the activity table. */
export interface RecentSale {
  id: ID;
  invoiceNo: string;
  customer: string;
  amount: number;
  paymentType: "cash" | "credit";
  status: "paid" | "partial" | "unpaid";
  createdAt: string;
}

/** Recent purchase entry for the activity table. */
export interface RecentPurchase {
  id: ID;
  purchaseNo: string;
  supplier: string;
  amount: number;
  status: "paid" | "partial" | "unpaid";
  createdAt: string;
}

/** Low-stock alert row. */
export interface LowStockItem {
  id: ID;
  name: string;
  stock: number;
  unit: string;
  minStock: number;
}
