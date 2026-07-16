import { apiGet, apiPost } from "@/lib/api/client";
import { env } from "@/config/env";
import { toPage } from "@/lib/api/pagination";
import type { Page, PaginatedResponse } from "@/lib/api/types";
import type { ID } from "@/types/common";
import { activityMock } from "./activity.mock";
import type { ActivityFilters, ActivityLog, AppNotification, AuditFilters, AuditLog } from "./types";

/**
 * Notifications, activity, and audit services.
 *
 * All three are produced by the backend — activity and audit logs are written
 * server-side on every mutation and are strictly read-only here, which is what
 * makes them trustworthy for compliance.
 */
export const activityService = {
  listNotifications(): Promise<AppNotification[]> {
    if (env.useMocks) return activityMock.listNotifications();
    return apiGet<AppNotification[]>("/notifications/");
  },

  markNotificationRead(id: ID): Promise<void> {
    if (env.useMocks) return activityMock.markRead(id);
    return apiPost(`/notifications/${id}/read/`);
  },

  markAllNotificationsRead(): Promise<void> {
    if (env.useMocks) return activityMock.markAllRead();
    return apiPost("/notifications/read_all/");
  },

  async listActivity(filters: ActivityFilters = {}): Promise<Page<ActivityLog>> {
    if (env.useMocks) return activityMock.listActivity(filters);
    const page = filters.page ?? 1;
    const pageSize = filters.pageSize ?? 10;
    const response = await apiGet<PaginatedResponse<ActivityLog>>("/activity-logs/", {
      params: { page, page_size: pageSize, search: filters.search || undefined, module: filters.module || undefined },
    });
    return toPage(response, page, pageSize);
  },

  async listAudit(filters: AuditFilters = {}): Promise<Page<AuditLog>> {
    if (env.useMocks) return activityMock.listAudit(filters);
    // Field-level audit diffing has no backend endpoint yet (only the
    // human-readable activity log does) — return an empty page rather than
    // hit a route that doesn't exist. See PROJECT_HANDOVER.md.
    const page = filters.page ?? 1;
    const pageSize = filters.pageSize ?? 10;
    return { items: [], total: 0, page, pageSize, totalPages: 1 };
  },
};
