import { apiGet } from "@/lib/api/client";
import { endpoints } from "@/lib/api/endpoints";
import { env } from "@/config/env";
import { dashboardMock } from "./dashboard.mock";
import type {
  DashboardSummary,
  LowStockItem,
  RecentPurchase,
  RecentSale,
  SalesTrendPoint,
  TopProduct,
} from "./types";

/**
 * Dashboard data service. Each method maps 1:1 to a Django analytics endpoint.
 * Components consume these exclusively via the React Query hooks in `hooks.ts`.
 */
export const dashboardService = {
  getSummary: (): Promise<DashboardSummary> =>
    env.useMocks ? dashboardMock.summary() : apiGet<DashboardSummary>(endpoints.dashboard.summary),

  getSalesTrend: (): Promise<SalesTrendPoint[]> =>
    env.useMocks ? dashboardMock.salesTrend() : apiGet<SalesTrendPoint[]>(endpoints.dashboard.salesTrend),

  getTopProducts: (): Promise<TopProduct[]> =>
    env.useMocks ? dashboardMock.topProducts() : apiGet<TopProduct[]>(endpoints.dashboard.topProducts),

  getRecentSales: (): Promise<RecentSale[]> =>
    env.useMocks ? dashboardMock.recentSales() : apiGet<RecentSale[]>(endpoints.dashboard.recentSales),

  getRecentPurchases: (): Promise<RecentPurchase[]> =>
    env.useMocks
      ? dashboardMock.recentPurchases()
      : apiGet<RecentPurchase[]>(endpoints.dashboard.recentPurchases),

  getLowStock: (): Promise<LowStockItem[]> =>
    env.useMocks ? dashboardMock.lowStock() : apiGet<LowStockItem[]>(endpoints.dashboard.lowStock),
};
