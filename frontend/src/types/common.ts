/**
 * Cross-cutting domain types shared by every feature module.
 */

/** Primary key type — Django default is a numeric PK, but UUIDs are supported. */
export type ID = number | string;

/** ISO-8601 timestamp string as returned by DRF (e.g. "2026-07-14T10:32:00Z"). */
export type ISODateString = string;

/**
 * Audit fields present on every persisted record. Mirrors an abstract Django
 * base model with created/updated timestamps and soft-delete support.
 */
export interface AuditFields {
  created_at: ISODateString;
  updated_at: ISODateString;
  created_by?: ID | null;
  updated_by?: ID | null;
  /** Soft-delete flag; deleted rows are excluded from default querysets. */
  is_active: boolean;
}

/** Convenience base for entities that carry an id + audit fields. */
export interface BaseEntity extends AuditFields {
  id: ID;
}

/** Generic label/value pair for selects, filters, and dropdowns. */
export interface Option<T = string> {
  label: string;
  value: T;
  disabled?: boolean;
}

/** Direction for sortable table columns. */
export type SortDirection = "asc" | "desc";

/** A trend delta used by dashboard stat cards. */
export interface Trend {
  value: number;
  direction: "up" | "down" | "flat";
  /** Comparison window label, e.g. "vs yesterday". */
  label?: string;
}
