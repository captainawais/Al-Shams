import type { SupplierStatus } from "./types";

type BadgeVariant = "success" | "warning" | "destructive" | "secondary" | "info" | "default";

/** Display metadata for supplier status, shared by the list and detail screens. */
export const SUPPLIER_STATUS_META: Record<SupplierStatus, { label: string; variant: BadgeVariant }> = {
  active: { label: "Active", variant: "success" },
  inactive: { label: "Inactive", variant: "secondary" },
  blocked: { label: "Blocked", variant: "destructive" },
};
