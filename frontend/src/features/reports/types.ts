import type { ID } from "@/types/common";

/** The reporting window selected by the user. */
export type ReportPeriod = "today" | "week" | "month" | "quarter" | "year";

/** Headline figures for the selected period. */
export interface ReportSummary {
  total_sales: number;
  total_purchases: number;
  gross_profit: number;
  total_expenses: number;
  net_profit: number;
  /** Gross margin as a percentage of sales. */
  margin_percent: number;
  invoice_count: number;
  average_sale: number;
}

/** One bucket on the sales/profit trend chart. */
export interface ReportTrendPoint {
  label: string;
  sales: number;
  purchases: number;
  profit: number;
}

/** A category's contribution to revenue. */
export interface CategoryBreakdown {
  category: string;
  revenue: number;
  units: number;
}

/** Top / slow-moving product rows. */
export interface ProductPerformance {
  id: ID;
  name: string;
  sku: string;
  units_sold: number;
  revenue: number;
  profit: number;
}

/** Profit & loss statement lines for the period. */
export interface ProfitLossStatement {
  revenue: number;
  cost_of_goods_sold: number;
  gross_profit: number;
  expenses: Array<{ category: string; amount: number }>;
  total_expenses: number;
  other_income: number;
  net_profit: number;
}

/** The full report payload for a period. */
export interface ReportData {
  summary: ReportSummary;
  trend: ReportTrendPoint[];
  categories: CategoryBreakdown[];
  top_products: ProductPerformance[];
  slow_products: ProductPerformance[];
  profit_loss: ProfitLossStatement;
}
