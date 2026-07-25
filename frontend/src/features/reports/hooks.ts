import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { reportsService } from "./reports.service";
import type { ReportPeriod } from "./types";

/**
 * Report data for a period. `keepPreviousData` keeps the charts on screen while
 * a new period loads, avoiding a jarring collapse of the whole page.
 */
export function useReport(period: ReportPeriod) {
  return useQuery({
    queryKey: ["reports", period],
    queryFn: () => reportsService.get(period),
    placeholderData: keepPreviousData,
  });
}

/** Rows for one report-registry entry (see `registry-reports.ts`) at a period. */
export function useRegistryReport(key: string, period: ReportPeriod) {
  return useQuery({
    queryKey: ["reports", "registry", key, period],
    queryFn: () => reportsService.getRegistry(key, period),
    placeholderData: keepPreviousData,
  });
}
