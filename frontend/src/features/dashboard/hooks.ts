import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "@/lib/api/query-keys";
import { dashboardService } from "./dashboard.service";

/**
 * Query hooks for the dashboard. Each widget calls one of these, so every
 * widget shares cache, loading, and error handling via React Query — no
 * duplicated fetch state and no prop-drilling.
 */
export function useDashboardSummary() {
  return useQuery({
    queryKey: queryKeys.dashboard.summary,
    queryFn: dashboardService.getSummary,
  });
}

export function useSalesTrend() {
  return useQuery({
    queryKey: queryKeys.dashboard.salesTrend,
    queryFn: dashboardService.getSalesTrend,
  });
}

export function useTopProducts() {
  return useQuery({
    queryKey: queryKeys.dashboard.topProducts,
    queryFn: dashboardService.getTopProducts,
  });
}

export function useRecentSales() {
  return useQuery({
    queryKey: queryKeys.dashboard.recentSales,
    queryFn: dashboardService.getRecentSales,
  });
}

export function useRecentPurchases() {
  return useQuery({
    queryKey: queryKeys.dashboard.recentPurchases,
    queryFn: dashboardService.getRecentPurchases,
  });
}

export function useLowStock() {
  return useQuery({
    queryKey: queryKeys.dashboard.lowStock,
    queryFn: dashboardService.getLowStock,
  });
}
