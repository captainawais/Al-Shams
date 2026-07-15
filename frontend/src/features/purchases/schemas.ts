import { z } from "zod";
import { optionalText } from "@/lib/utils/validation";

/**
 * Validation for recording a purchase.
 *
 * A purchase must have a supplier, a destination warehouse, and at least one
 * line — an empty bill cannot bring stock in. Paid amount is capped against the
 * computed total by the form, and re-validated by the backend.
 */
export const purchaseLineSchema = z.object({
  product_id: z.string().min(1, "Select a product"),
  unit: z.string().min(1),
  quantity: z.coerce.number({ invalid_type_error: "Qty must be a number" }).positive("Qty must be greater than zero"),
  unit_price: z.coerce.number({ invalid_type_error: "Price must be a number" }).min(0, "Price cannot be negative"),
  discount: z.coerce.number({ invalid_type_error: "Discount must be a number" }).min(0, "Discount cannot be negative"),
});

export const purchaseSchema = z.object({
  supplier_id: z.string().min(1, "Select a supplier"),
  warehouse_id: z.string().min(1, "Select a warehouse"),
  supplier_invoice_no: optionalText(60),
  date: z.string().min(1, "Date is required"),
  lines: z.array(purchaseLineSchema).min(1, "Add at least one item"),
  order_discount: z.coerce.number().min(0, "Cannot be negative"),
  tax_rate: z.coerce.number().min(0, "Cannot be negative").max(100, "Cannot exceed 100%"),
  paid_amount: z.coerce.number().min(0, "Cannot be negative"),
  payment_mode: z.enum(["cash", "credit", "card", "bank_transfer", "mixed"]),
  note: optionalText(500),
});

export type PurchaseFormValues = z.infer<typeof purchaseSchema>;
