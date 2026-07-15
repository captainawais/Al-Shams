import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ID } from "@/types/common";
import { activityService } from "./activity.service";
import type { ActivityFilters, AuditFilters } from "./types";

const activityKeys = {
  notifications: ["notifications"] as const,
  activity: (filters: ActivityFilters) => ["activity-logs", filters] as const,
  audit: (filters: AuditFilters) => ["audit-logs", filters] as const,
};

/** In-app notifications for the current user. */
export function useNotifications() {
  return useQuery({
    queryKey: activityKeys.notifications,
    queryFn: () => activityService.listNotifications(),
    // Notifications are time-sensitive; refresh them more eagerly than other data.
    staleTime: 15_000,
  });
}

/** Mark a single notification as read. */
export function useMarkNotificationRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: ID) => activityService.markNotificationRead(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: activityKeys.notifications }),
  });
}

/** Mark every notification as read. */
export function useMarkAllNotificationsRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => activityService.markAllNotificationsRead(),
    onSuccess: () => qc.invalidateQueries({ queryKey: activityKeys.notifications }),
  });
}

/** Paginated business activity feed. */
export function useActivityLogs(filters: ActivityFilters) {
  return useQuery({
    queryKey: activityKeys.activity(filters),
    queryFn: () => activityService.listActivity(filters),
    placeholderData: keepPreviousData,
  });
}

/** Paginated, field-level audit trail. */
export function useAuditLogs(filters: AuditFilters) {
  return useQuery({
    queryKey: activityKeys.audit(filters),
    queryFn: () => activityService.listAudit(filters),
    placeholderData: keepPreviousData,
  });
}
