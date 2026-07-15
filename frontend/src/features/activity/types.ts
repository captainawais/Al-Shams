import type { ID, ISODateString } from "@/types/common";
import type { MockListParams } from "@/lib/api/mock-store";

/** Category of an in-app notification. */
export type NotificationKind = "low_stock" | "payment_due" | "sale" | "purchase" | "system";

/** An in-app notification for the current user. */
export interface AppNotification {
  id: ID;
  kind: NotificationKind;
  title: string;
  body: string;
  created_at: ISODateString;
  read: boolean;
  /** Optional deep link into the relevant record. */
  link: string | null;
}

/** What a user did (business activity feed). */
export interface ActivityLog {
  id: ID;
  created_at: ISODateString;
  actor: string;
  action: string;
  /** Human summary, e.g. "Created invoice INV-24817". */
  description: string;
  /** The module the action belongs to. */
  module: string;
}

export interface ActivityFilters extends MockListParams {
  module?: string;
}

/**
 * An immutable audit record of a data change.
 *
 * Audit logs differ from activity logs: they capture the precise field-level
 * before/after of a mutation for compliance, not a human-readable summary.
 */
export interface AuditLog {
  id: ID;
  created_at: ISODateString;
  actor: string;
  /** The affected model, e.g. "Product". */
  entity: string;
  entity_id: ID;
  operation: "create" | "update" | "delete";
  /** Field-level diff; empty for create/delete. */
  changes: Array<{ field: string; from: string | null; to: string | null }>;
  ip_address: string | null;
}

export interface AuditFilters extends MockListParams {
  operation?: AuditLog["operation"];
  entity?: string;
}
