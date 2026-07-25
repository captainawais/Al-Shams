import { z } from "zod";
import { UNIT_TYPES } from "@/constants/units";
import { optionalText } from "@/lib/utils/validation";
import type { PricingConfiguration } from "@/features/settings/types";

/**
 * Validation for the product form.
 *
 * Two business rules are enforced client-side for fast feedback (the backend
 * remains authoritative):
 *  1. A bag-tracked product must declare its standard bag weight — the
 *     bag ↔ kilogram conversion is impossible without it.
 *  2. Selling below cost is almost always a data-entry mistake, so a price
 *     tier must not be under the purchase price — but only for tiers the
 *     business has actually enabled (Settings → Pricing). A disabled tier's
 *     price is never required and never validated.
 */
const money = (label: string) =>
  z.coerce
    .number({ invalid_type_error: `${label} must be a number` })
    .min(0, `${label} cannot be negative`)
    .max(100_000_000, `${label} is unrealistically high`);

const baseSchema = z.object({
  // Optional — left blank, the backend auto-generates a SKU-00001-style code.
  sku: z.string().trim().max(40, "SKU is too long").optional().or(z.literal("")),
  name: z.string().trim().min(1, "Product name is required").max(150, "Name is too long"),
  name_ur: optionalText(150),
  /** Comma-separated alternate spellings (Roman Urdu, Urdu) — split into an array on submit. */
  aliases: optionalText(300),
  barcode: optionalText(64),
  category_id: z.string().min(1, "Select a category"),
  brand_id: z.string().optional(),
  supplier_id: z.string().optional(),
  base_unit: z.string().min(1, "Select a base unit"),
  bag_weight_kg: z.coerce
    .number({ invalid_type_error: "Bag weight must be a number" })
    .min(0, "Bag weight cannot be negative")
    .max(1000, "Bag weight is unrealistically high")
    .optional(),
  purchase_price: money("Purchase price"),
  wholesale_price: money("Wholesale price"),
  retail_price: money("Retail price"),
  vip_price: money("VIP price"),
  dealer_price: money("Dealer price"),
  min_stock: z.coerce
    .number({ invalid_type_error: "Minimum stock must be a number" })
    .min(0, "Minimum stock cannot be negative"),
  max_stock: z.coerce
    .number({ invalid_type_error: "Maximum stock must be a number" })
    .min(0, "Maximum stock cannot be negative")
    .optional(),
  reorder_level: z.coerce
    .number({ invalid_type_error: "Reorder level must be a number" })
    .min(0, "Reorder level cannot be negative")
    .optional(),
  /** Create-time only — ignored by the backend on edit, see ProductFormDialog. */
  opening_stock: z.coerce
    .number({ invalid_type_error: "Opening stock must be a number" })
    .min(0, "Opening stock cannot be negative")
    .optional(),
  description: optionalText(1000),
  expiry_date: optionalText(),
  batch_number: optionalText(60),
});

/** Build the schema against the business's enabled pricing tiers. */
export function buildProductSchema(pricing: PricingConfiguration) {
  return baseSchema
    .refine((d) => d.base_unit !== UNIT_TYPES.BAG || (d.bag_weight_kg ?? 0) > 0, {
      message: "Bag weight is required for products sold by bag",
      path: ["bag_weight_kg"],
    })
    .refine((d) => d.retail_price >= d.purchase_price, {
      message: "Retail price is below the purchase price",
      path: ["retail_price"],
    })
    .refine((d) => !pricing.enable_wholesale_pricing || d.wholesale_price >= d.purchase_price, {
      message: "Wholesale price is below the purchase price",
      path: ["wholesale_price"],
    })
    .refine((d) => !pricing.enable_vip_pricing || d.vip_price >= d.purchase_price, {
      message: "VIP price is below the purchase price",
      path: ["vip_price"],
    });
}

export type ProductFormValues = z.infer<typeof baseSchema>;
