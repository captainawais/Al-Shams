import type { BaseEntity, ID, ISODateString } from "@/types/common";
import type { UnitType } from "@/constants/units";
import type { MockListParams } from "@/lib/api/mock-store";
import type { StockStatus } from "@/features/products/types";

/**
 * A product's stock position in a warehouse — ONE inventory, ONE number.
 *
 * `quantity` is the canonical quantity: **kilograms** for weight products, a
 * plain count otherwise. Bags are never stored; `bags` / `loose_kg` /
 * `loose_grams` are derived from `quantity` (by the backend, and identically by
 * `lib/inventory/stock-engine.ts` for previews), which is what makes it
 * impossible for the bag count and the weight to disagree.
 */
export interface StockItem {
  id: ID;
  product_id: ID;
  sku: string;
  product_name: string;
  warehouse_id: ID;
  warehouse_name: string;
  base_unit: UnitType;
  bag_weight_kg: number | null;
  /** Whether this position is measured by weight rather than counted. */
  is_weight_based: boolean;
  /** Whole unopened bags. Null when the product has no bag weight. */
  bags: number | null;
  /** Whole kilograms remaining after the full bags. */
  loose_kg: number | null;
  /** Grams remaining after the whole kilograms. */
  loose_grams: number | null;
  /** Total weight in whole grams (weight products only). */
  total_grams: number | null;
  /** Canonical quantity: kilograms for weight products, else a count. */
  quantity: number;
  /** Reorder threshold, quoted in the product's base unit. */
  min_stock: number;
  status: StockStatus;
  /** Valuation at purchase cost. */
  stock_value: number;
  last_movement_at: ISODateString | null;
}

export interface StockFilters extends MockListParams {
  warehouse_id?: ID;
  status?: StockStatus;
}

/** Why stock moved. Mirrors the backend's movement taxonomy. */
export type MovementType =
  | "purchase"
  | "sale"
  | "purchase_return"
  | "sale_return"
  | "adjustment_in"
  | "adjustment_out"
  | "damage"
  | "transfer_in"
  | "transfer_out";

/** An immutable stock movement record (audit trail for inventory). */
export interface StockMovement {
  id: ID;
  date: ISODateString;
  product_id: ID;
  product_name: string;
  sku: string;
  warehouse_name: string;
  type: MovementType;
  /** Signed quantity in `unit`: positive increases stock, negative decreases. */
  quantity: number;
  unit: UnitType;
  /** Source document, e.g. INV-24817 or PO-3312. */
  reference: string | null;
  /** Resulting on-hand quantity in the base unit after this movement. */
  balance_after: number;
  performed_by: string;
  note: string | null;
}

export interface MovementFilters extends MockListParams {
  product_id?: ID;
  type?: MovementType;
  warehouse_id?: ID;
}

/** Direction of a manual stock correction. */
export type AdjustmentReason =
  | "stock_count"
  | "damage"
  | "expiry"
  | "theft"
  | "opening_stock"
  | "correction";

/** Payload for a manual stock adjustment. */
export interface StockAdjustmentInput {
  product_id: ID;
  warehouse_id: ID;
  /** Positive increases stock, negative decreases it. */
  quantity: number;
  unit: UnitType;
  reason: AdjustmentReason;
  note?: string | null;
}

/** A warehouse / storage location. */
export interface Warehouse extends BaseEntity {
  name: string;
  code: string;
  address: string | null;
  city: string | null;
  /** The default location for new purchases and POS sales. */
  is_default: boolean;
  product_count: number;
  stock_value: number;
}

export interface WarehouseInput {
  name: string;
  code: string;
  address?: string | null;
  city?: string | null;
  is_default: boolean;
}
