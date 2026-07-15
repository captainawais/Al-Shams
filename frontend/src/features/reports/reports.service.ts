import { apiGet } from "@/lib/api/client";
import { endpoints } from "@/lib/api/endpoints";
import { env } from "@/config/env";
import { buildReport } from "./reports.mock";
import type { ReportData, ReportPeriod } from "./types";

/**
 * Reports service. All aggregation happens in Django (and, for heavy periods,
 * in Celery) — the frontend only selects a period and renders the result.
 */
export const reportsService = {
  get(period: ReportPeriod): Promise<ReportData> {
    if (env.useMocks) return buildReport(period);
    return apiGet<ReportData>(endpoints.reports.sales, { params: { period } });
  },
};
