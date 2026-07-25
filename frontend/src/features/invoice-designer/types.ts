import type { BaseEntity } from "@/types/common";
import type { MockListParams } from "@/lib/api/mock-store";

export type PaperSize = "58mm" | "80mm" | "a4" | "custom";
export type Orientation = "portrait" | "landscape";
export type Direction = "ltr" | "rtl";
export type Theme = "classic" | "modern" | "minimal";
export type FontFamily = "sans" | "serif" | "mono";
export type TextAlign = "left" | "center" | "right";

/** One toggleable/styleable field inside a section (e.g. header.fields.logo). */
export interface FieldConfig {
  visible: boolean;
  align?: TextAlign;
  fontSize?: number;
  fontWeight?: "normal" | "bold";
  /** What a QR/barcode field encodes, e.g. "invoice_url". */
  content?: string;
}

/** One column of the product/line-items table. */
export interface ColumnConfig {
  key: string;
  visible: boolean;
  width: number | null;
}

/** The full customizable document layout — one JSON blob on the backend. */
export interface InvoiceLayout {
  header: { visible: boolean; fields: Record<string, FieldConfig> };
  customerInfo: { visible: boolean; fields: Record<string, FieldConfig> };
  invoiceInfo: { visible: boolean; fields: Record<string, FieldConfig> };
  productTable: { visible: boolean; columns: ColumnConfig[] };
  totals: { visible: boolean; fields: Record<string, FieldConfig> };
  footer: {
    visible: boolean;
    thankYouMessage: string;
    termsText: string;
    signatureLine: boolean;
    poweredBy: boolean;
  };
}

/** A saved, fully-customized invoice/receipt design. */
export interface InvoiceTemplate extends BaseEntity {
  name: string;
  base_template: string;
  paper_size: PaperSize;
  custom_width_mm: number | null;
  custom_height_mm: number | null;
  orientation: Orientation;
  direction: Direction;
  font_family: FontFamily;
  base_font_size: number;
  line_height: number;
  border_style: string;
  corner_radius: number;
  theme: Theme;
  print_density: string;
  layout: InvoiceLayout;
  is_default: boolean;
}

/** Payload for creating/updating a template (mirrors the DRF serializer). */
export interface InvoiceTemplateInput {
  name: string;
  base_template?: string;
  paper_size?: PaperSize;
  custom_width_mm?: number | null;
  custom_height_mm?: number | null;
  orientation?: Orientation;
  direction?: Direction;
  font_family?: FontFamily;
  base_font_size?: number;
  line_height?: number;
  border_style?: string;
  corner_radius?: number;
  theme?: Theme;
  print_density?: string;
  layout?: InvoiceLayout;
  is_default?: boolean;
}

/** A built-in starting point offered by the "new from template" picker. */
export interface BaseTemplatePreset {
  slug: string;
  label: string;
  paper_size: PaperSize;
  direction: Direction;
  theme: Theme;
}

export type InvoiceTemplateFilters = MockListParams;
