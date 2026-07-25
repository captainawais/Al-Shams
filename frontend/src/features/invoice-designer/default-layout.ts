import type { InvoiceLayout, InvoiceTemplate } from "./types";
import type { InvoicePreviewStyle } from "./components/InvoicePreview";

/** Mirrors the backend's `default_layout()` — used only when no template has been saved yet. */
export function defaultLayout(): InvoiceLayout {
  return {
    header: {
      visible: true,
      fields: {
        logo: { visible: true, align: "center" },
        business_name: { visible: true, fontSize: 16, fontWeight: "bold", align: "center" },
        address: { visible: true, align: "center" },
        phone: { visible: true, align: "center" },
        tax_number: { visible: false, align: "center" },
        qr_code: { visible: false, content: "invoice_url" },
        barcode: { visible: false, content: "invoice_no" },
      },
    },
    customerInfo: {
      visible: true,
      fields: {
        name: { visible: true },
        phone: { visible: true },
        address: { visible: false },
        balance: { visible: false },
      },
    },
    invoiceInfo: {
      visible: true,
      fields: {
        invoice_number: { visible: true },
        date: { visible: true },
        cashier: { visible: true },
        payment_method: { visible: true },
        due_date: { visible: false },
      },
    },
    productTable: {
      visible: true,
      columns: [
        { key: "name", visible: true, width: null },
        { key: "qty", visible: true, width: null },
        { key: "unit_price", visible: true, width: null },
        { key: "discount", visible: false, width: null },
        { key: "total", visible: true, width: null },
      ],
    },
    totals: {
      visible: true,
      fields: {
        subtotal: { visible: true },
        discount: { visible: true },
        tax: { visible: true },
        grand_total: { visible: true, fontSize: 14, fontWeight: "bold" },
        paid: { visible: true },
        balance_due: { visible: true },
      },
    },
    footer: {
      visible: true,
      thankYouMessage: "Thank you for your business!",
      termsText: "",
      signatureLine: false,
      poweredBy: true,
    },
  };
}

/** Style used when no `InvoiceTemplate` has been marked as default yet. */
export function defaultPreviewStyle(): InvoicePreviewStyle {
  return {
    layout: defaultLayout(),
    paper_size: "80mm",
    direction: "ltr",
    theme: "classic",
    font_family: "sans",
    base_font_size: 12,
    line_height: 1.4,
    border_style: "solid",
  };
}

/** The style props `InvoicePreview` needs, extracted from a saved template. */
export function toPreviewStyle(template: InvoiceTemplate): InvoicePreviewStyle {
  return {
    layout: template.layout,
    paper_size: template.paper_size,
    custom_width_mm: template.custom_width_mm,
    direction: template.direction,
    theme: template.theme,
    font_family: template.font_family,
    base_font_size: template.base_font_size,
    line_height: Number(template.line_height),
    border_style: template.border_style,
  };
}

/** The preview style to render — the configured default template, or the built-in fallback. */
export function resolvePreviewStyle(template: InvoiceTemplate | null | undefined): InvoicePreviewStyle {
  return template ? toPreviewStyle(template) : defaultPreviewStyle();
}
