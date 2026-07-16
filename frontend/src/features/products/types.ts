import type { BaseEntity, ID } from "@/types/common";
import type { UnitType } from "@/constants/units";
import type { MockListParams } from "@/lib/api/mock-store";

/** Stock status derived from current stock vs minimum level. */
export type StockStatus = "in_stock" | "low_stock" | "out_of_stock";

/** A sellable product in the catalog. */
export interface Product extends BaseEntity {
  sku: string;
  name: string;
  /** Urdu display name, shown when the UI language is Urdu. */
  name_ur: string;
  /** Alternate spellings (Roman Urdu, Urdu) so search matches regardless of script. */
  aliases: string[];
  /** Category & brand are referenced by id, with denormalised names for display. */
  category_id: ID | null;
  category_name: string | null;
  brand_id: ID | null;
  brand_name: string | null;
  /** Base unit the product is tracked/sold in. */
  base_unit: UnitType;
  /** Standard weight of one bag in kg (for weight-based goods); null otherwise. */
  bag_weight_kg: number | null;
  purchase_price: number;
  wholesale_price: number;
  retail_price: number;
  /** Current on-hand quantity in the base unit. */
  stock: number;
  min_stock: number;
  status: StockStatus;
  image_url: string | null;
  description: string | null;
}

/** Payload for creating/updating a product (mirrors the DRF serializer). */
export interface ProductInput {
  sku: string;
  name: string;
  name_ur?: string;
  aliases?: string[];
  category_id: ID | null;
  brand_id: ID | null;
  base_unit: UnitType;
  bag_weight_kg: number | null;
  purchase_price: number;
  wholesale_price: number;
  retail_price: number;
  min_stock: number;
  description?: string | null;
}

/** Query filters accepted by the product list endpoint. */
export interface ProductFilters extends MockListParams {
  category_id?: ID;
  status?: StockStatus;
}
