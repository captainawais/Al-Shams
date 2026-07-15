import type { DocumentStatus, PaymentMode, PaymentStatus } from "@/types/trade";

type BadgeVariant = "success" | "warning" | "destructive" | "secondary" | "info" | "default" | "outline";

/**
 * Display metadata for trade document enums, shared by sales, purchases, and
 * both return modules so a "partial" invoice looks identical everywhere.
 */
export const PAYMENT_STATUS_META: Record<PaymentStatus, { label: string; variant: BadgeVariant }> = {
  paid: { label: "Paid", variant: "success" },
  partial: { label: "Partial", variant: "warning" },
  unpaid: { label: "Unpaid", variant: "destructive" },
};

export const DOCUMENT_STATUS_META: Record<DocumentStatus, { label: string; variant: BadgeVariant }> = {
  draft: { label: "Draft", variant: "secondary" },
  confirmed: { label: "Confirmed", variant: "info" },
  completed: { label: "Completed", variant: "success" },
  cancelled: { label: "Cancelled", variant: "destructive" },
  returned: { label: "Returned", variant: "warning" },
};

export const PAYMENT_MODE_LABELS: Record<PaymentMode, string> = {
  cash: "Cash",
  credit: "Credit",
  card: "Card",
  bank_transfer: "Bank Transfer",
  mixed: "Mixed",
};
