import { z } from "zod";
import { UNIT_TYPES } from "@/constants/units";
import { optionalText } from "@/lib/utils/validation";

/**
 * Validation for the product form.
 *
 * Two business rules are enforced client-side for fast feedback (the backend
 * remains authoritative):
 *  1. A bag-tracked product must declare its standard bag weight — the
 *     bag ↔ kilogram conversion is impossible without it.
 *  2. Selling below cost is almost always a data-entry mistake, so retail and
 *     wholesale prices must not be under the purchase price.
 */
const money = (label: string) =>
  z.coerce
    .number({ invalid_type_error: `${label} must be a number` })
    .min(0, `${label} cannot be negative`)
    .max(100_000_000, `${label} is unrealistically high`);

export const productSchema = z
  .object({
    sku: z.string().trim().min(1, "SKU is required").max(40, "SKU is too long"),
    name: z.string().trim().min(1, "Product name is required").max(150, "Name is too long"),
    name_ur: optionalText(150),
    /** Comma-separated alternate spellings (Roman Urdu, Urdu) — split into an array on submit. */
    aliases: optionalText(300),
    category_id: z.string().min(1, "Select a category"),
    brand_id: z.string().optional(),
    base_unit: z.string().min(1, "Select a base unit"),
    bag_weight_kg: z.coerce
      .number({ invalid_type_error: "Bag weight must be a number" })
      .min(0, "Bag weight cannot be negative")
      .max(1000, "Bag weight is unrealistically high")
      .optional(),
    purchase_price: money("Purchase price"),
    wholesale_price: money("Wholesale price"),
    retail_price: money("Retail price"),
    min_stock: z.coerce
      .number({ invalid_type_error: "Minimum stock must be a number" })
      .min(0, "Minimum stock cannot be negative"),
    description: optionalText(1000),
  })
  .refine((d) => d.base_unit !== UNIT_TYPES.BAG || (d.bag_weight_kg ?? 0) > 0, {
    message: "Bag weight is required for products sold by bag",
    path: ["bag_weight_kg"],
  })
  .refine((d) => d.retail_price >= d.purchase_price, {
    message: "Retail price is below the purchase price",
    path: ["retail_price"],
  })
  .refine((d) => d.wholesale_price >= d.purchase_price, {
    message: "Wholesale price is below the purchase price",
    path: ["wholesale_price"],
  });

export type ProductFormValues = z.infer<typeof productSchema>;
