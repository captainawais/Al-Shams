import type { BaseEntity, ID } from "@/types/common";
import type { UnitType } from "@/constants/units";
import type { MockListParams } from "@/lib/api/mock-store";

/** Stock status derived from current stock vs minimum level. */
export type StockStatus = "in_stock" | "low_stock" | "out_of_stock";

/**
 * An optional, named alternate selling unit for a counted product, e.g.
 * "1 Carton = 24". Only valid for products whose `base_unit` isn't a weight
 * unit — see `apps.catalog.models.ProductUnitConversion` on the backend.
 */
export interface ProductUnitConversion extends BaseEntity {
  product_id: ID;
  alternate_unit_label: string;
  conversion_ratio: number;
}

export interface ProductUnitConversionInput {
  product_id: ID;
  alternate_unit_label: string;
  conversion_ratio: number;
  is_active?: boolean;
}

/** A sellable product in the catalog. */
export interface Product extends BaseEntity {
  sku: string;
  name: string;
  /** Urdu display name, shown when the UI language is Urdu. */
  name_ur: string;
  /** Alternate spellings (Roman Urdu, Urdu) so search matches regardless of script. */
  aliases: string[];
  /** Scanned barcode (EAN/UPC) — optional, many loose/local goods have none. */
  barcode: string | null;
  /** Category, brand & default supplier are referenced by id, with denormalised names for display. */
  category_id: ID | null;
  category_name: string | null;
  brand_id: ID | null;
  brand_name: string | null;
  supplier_id: ID | null;
  supplier_name: string | null;
  /** Base unit the product is tracked/sold in. */
  base_unit: UnitType;
  /** Standard weight of one bag in kg (for weight-based goods); null otherwise. */
  bag_weight_kg: number | null;
  purchase_price: number;
  wholesale_price: number;
  retail_price: number;
  /** Only meaningful when Settings → Pricing has VIP pricing enabled. */
  vip_price: number;
  /** Reference cost quoted by the dealer/distributor — informational only. */
  dealer_price: number;
  /** Current on-hand quantity in the base unit. */
  stock: number;
  min_stock: number;
  /** Optional upper stocking target — informational, no guard enforces it. */
  max_stock: number | null;
  /** Optional reorder trigger, distinct from min_stock's low-stock alert. */
  reorder_level: number | null;
  status: StockStatus;
  image_url: string | null;
  description: string | null;
  /** Optional alternate selling units (e.g. "1 Carton = 24") — read-only here; managed via their own CRUD. */
  unit_conversions: ProductUnitConversion[];
  /** Optional — for perishable/pharmacy-style inventory. */
  expiry_date: string | null;
  batch_number: string | null;
}

/** Payload for creating/updating a product (mirrors the DRF serializer). */
export interface ProductInput {
  /** Optional — left blank, the backend auto-generates a SKU-00001-style code. */
  sku?: string;
  name: string;
  name_ur?: string;
  aliases?: string[];
  barcode?: string | null;
  category_id: ID | null;
  brand_id: ID | null;
  supplier_id?: ID | null;
  base_unit: UnitType;
  bag_weight_kg: number | null;
  purchase_price: number;
  wholesale_price: number;
  retail_price: number;
  vip_price?: number;
  dealer_price?: number;
  min_stock: number;
  max_stock?: number | null;
  reorder_level?: number | null;
  /** Create-time only — the backend silently ignores this on update. */
  opening_stock?: number;
  description?: string | null;
  expiry_date?: string | null;
  batch_number?: string | null;
}

/** Query filters accepted by the product list endpoint. */
export interface ProductFilters extends MockListParams {
  category_id?: ID;
  status?: StockStatus;
}
