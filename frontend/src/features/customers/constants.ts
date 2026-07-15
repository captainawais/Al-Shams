import type { Option } from "@/types/common";
import type { CustomerSegment, CustomerStatus, CustomerType } from "./types";

/**
 * Display metadata for customer enums. Centralised so labels and badge colours
 * stay identical across the list, detail, forms, and POS customer picker.
 */

export const CUSTOMER_TYPE_LABELS: Record<CustomerType, string> = {
  walk_in: "Walk-in",
  regular: "Regular",
};

export const CUSTOMER_TYPE_OPTIONS: Option<CustomerType>[] = [
  { label: "Regular Customer", value: "regular" },
  { label: "Walk-in Customer", value: "walk_in" },
];

export const SEGMENT_LABELS: Record<CustomerSegment, string> = {
  retail: "Retail",
  wholesale: "Wholesale",
  vip: "VIP",
  credit: "Credit",
};

export const SEGMENT_OPTIONS: Option<CustomerSegment>[] = [
  { label: "Retail", value: "retail" },
  { label: "Wholesale", value: "wholesale" },
  { label: "VIP", value: "vip" },
  { label: "Credit", value: "credit" },
];

type BadgeVariant = "success" | "warning" | "destructive" | "secondary" | "info" | "default";

export const STATUS_META: Record<CustomerStatus, { label: string; variant: BadgeVariant }> = {
  active: { label: "Active", variant: "success" },
  inactive: { label: "Inactive", variant: "secondary" },
  blocked: { label: "Blocked", variant: "destructive" },
};

export const SEGMENT_VARIANT: Record<CustomerSegment, BadgeVariant> = {
  retail: "secondary",
  wholesale: "info",
  vip: "default",
  credit: "warning",
};
