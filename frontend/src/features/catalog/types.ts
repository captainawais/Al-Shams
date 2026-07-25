import type { BaseEntity, ID } from "@/types/common";
import type { UnitType } from "@/constants/units";
import type { MockListParams } from "@/lib/api/mock-store";

/** Product category (e.g. Rice, Flour, Spices). */
export interface Category extends BaseEntity {
  name: string;
  /** Urdu display name, shown when the UI language is Urdu. */
  name_ur: string;
  /** Alternate spellings (Roman Urdu, Urdu) so search matches regardless of script. */
  aliases: string[];
  description: string | null;
  /** Optional parent, for a simple two-level grouping. */
  parent_id: ID | null;
  parent_name: string | null;
  /** Lower values display first; ties break alphabetically. */
  sort_order: number;
  product_count: number;
}

export interface CategoryInput {
  name: string;
  name_ur?: string;
  aliases?: string[];
  description?: string | null;
  parent_id?: ID | null;
  sort_order?: number;
}

/** Product brand / manufacturer (e.g. National, Dalda). */
export interface Brand extends BaseEntity {
  name: string;
  /** Urdu display name, shown when the UI language is Urdu. */
  name_ur: string;
  /** Alternate spellings (Roman Urdu, Urdu) so search matches regardless of script. */
  aliases: string[];
  description: string | null;
  /** Lower values display first; ties break alphabetically. */
  sort_order: number;
  product_count: number;
}

export interface BrandInput {
  name: string;
  name_ur?: string;
  aliases?: string[];
  description?: string | null;
  sort_order?: number;
}

/** A configurable unit of measure available when defining products. */
export interface Unit extends BaseEntity {
  name: string;
  short_code: string;
  unit_type: UnitType;
  /** Whether the unit is weight-based (enables bag ↔ kg conversion). */
  is_weight: boolean;
}

export interface UnitInput {
  name: string;
  short_code: string;
  unit_type: UnitType;
  is_weight: boolean;
}

/** Shared list filters for catalog resources. */
export interface CatalogFilters extends MockListParams {
  page?: number;
  pageSize?: number;
  search?: string;
}
