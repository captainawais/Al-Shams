import type { CSSProperties } from "react";
import { formatCurrency, formatDate } from "@/lib/utils/format";
import type { Direction, FontFamily, InvoiceLayout, PaperSize, Theme } from "../types";

/** Everything the preview renders — real business/sale data, or the sample dataset used while editing. */
export interface InvoicePreviewData {
  business: { name: string; address?: string | null; phone?: string | null; logoUrl?: string | null; taxNumber?: string | null };
  customer?: { name: string; phone?: string | null; address?: string | null; balance?: number | null } | null;
  invoice: { number: string; date: string; cashier?: string | null; paymentMethod?: string | null; dueDate?: string | null };
  lines: Array<{ name: string; qty: number; unitPrice: number; discount?: number; total: number }>;
  totals: {
    subtotal: number;
    discount: number;
    tax: number;
    grandTotal: number;
    paid?: number;
    balanceDue?: number;
  };
}

export interface InvoicePreviewStyle {
  layout: InvoiceLayout;
  paper_size: PaperSize;
  custom_width_mm?: number | null;
  direction: Direction;
  theme: Theme;
  font_family: FontFamily;
  base_font_size: number;
  line_height: number;
  border_style: string;
}

const PAPER_WIDTH_PX: Record<PaperSize, number> = {
  "58mm": 220,
  "80mm": 300,
  a4: 480,
  custom: 300,
};

const FONT_STACK: Record<FontFamily, string> = {
  sans: "'Segoe UI', system-ui, sans-serif",
  serif: "Georgia, 'Times New Roman', serif",
  mono: "'Courier New', ui-monospace, monospace",
};

const COLUMN_LABELS: Record<string, string> = {
  name: "Item",
  qty: "Qty",
  unit_price: "Price",
  discount: "Disc.",
  total: "Total",
};

const TOTALS_LABELS: Record<string, string> = {
  subtotal: "Subtotal",
  discount: "Discount",
  tax: "Tax",
  grand_total: "Grand Total",
  paid: "Paid",
  balance_due: "Balance Due",
};

/**
 * Renders an `InvoiceTemplate`'s layout against real data — the ONE renderer
 * shared by the designer's live preview, the POS receipt, and Sale/Purchase
 * print, so what the owner previews is exactly what prints.
 */
export function InvoicePreview({ style, data, className }: { style: InvoicePreviewStyle; data: InvoicePreviewData; className?: string }) {
  const { layout } = style;
  const width = style.paper_size === "custom" && style.custom_width_mm ? style.custom_width_mm * 3.78 : PAPER_WIDTH_PX[style.paper_size];

  return (
    <div
      dir={style.direction}
      className={className}
      style={{
        width,
        margin: "0 auto",
        fontFamily: FONT_STACK[style.font_family],
        fontSize: style.base_font_size,
        lineHeight: style.line_height,
        borderStyle: style.border_style as CSSProperties["borderStyle"],
      }}
    >
      <div className="border border-border bg-white p-3 text-black shadow-sm">
        {layout.header.visible && (
          <div className="mb-2 space-y-0.5 border-b border-dashed border-black/30 pb-2 text-center">
            {layout.header.fields.logo?.visible && data.business.logoUrl && (
              <img src={data.business.logoUrl} alt="" className="mx-auto mb-1 h-10 object-contain" />
            )}
            {layout.header.fields.business_name?.visible && (
              <p
                style={{
                  fontSize: layout.header.fields.business_name.fontSize,
                  fontWeight: layout.header.fields.business_name.fontWeight,
                  textAlign: layout.header.fields.business_name.align ?? "center",
                }}
              >
                {data.business.name}
              </p>
            )}
            {layout.header.fields.address?.visible && data.business.address && (
              <p className="text-xs">{data.business.address}</p>
            )}
            {layout.header.fields.phone?.visible && data.business.phone && (
              <p className="text-xs">{data.business.phone}</p>
            )}
            {layout.header.fields.tax_number?.visible && data.business.taxNumber && (
              <p className="text-xs">Tax #: {data.business.taxNumber}</p>
            )}
            {layout.header.fields.qr_code?.visible && (
              <div className="mx-auto mt-1 flex h-12 w-12 items-center justify-center border border-dashed border-black/40 text-[9px]">
                QR
              </div>
            )}
            {layout.header.fields.barcode?.visible && (
              <div className="mx-auto mt-1 flex h-6 w-24 items-center justify-center border border-dashed border-black/40 text-[9px]">
                |||‖|||‖||
              </div>
            )}
          </div>
        )}

        {layout.invoiceInfo.visible && (
          <div className="mb-2 space-y-0.5 text-xs">
            {layout.invoiceInfo.fields.invoice_number?.visible && <p>Invoice #: {data.invoice.number}</p>}
            {layout.invoiceInfo.fields.date?.visible && <p>Date: {formatDate(data.invoice.date)}</p>}
            {layout.invoiceInfo.fields.cashier?.visible && data.invoice.cashier && <p>Cashier: {data.invoice.cashier}</p>}
            {layout.invoiceInfo.fields.payment_method?.visible && data.invoice.paymentMethod && (
              <p>Payment: {data.invoice.paymentMethod}</p>
            )}
            {layout.invoiceInfo.fields.due_date?.visible && data.invoice.dueDate && (
              <p>Due: {formatDate(data.invoice.dueDate)}</p>
            )}
          </div>
        )}

        {layout.customerInfo.visible && data.customer && (
          <div className="mb-2 space-y-0.5 border-t border-dashed border-black/30 pt-2 text-xs">
            {layout.customerInfo.fields.name?.visible && <p>Customer: {data.customer.name}</p>}
            {layout.customerInfo.fields.phone?.visible && data.customer.phone && <p>Phone: {data.customer.phone}</p>}
            {layout.customerInfo.fields.address?.visible && data.customer.address && <p>{data.customer.address}</p>}
            {layout.customerInfo.fields.balance?.visible && data.customer.balance != null && (
              <p>Balance: {formatCurrency(data.customer.balance)}</p>
            )}
          </div>
        )}

        {layout.productTable.visible && (
          <table className="w-full border-t border-dashed border-black/30 pt-2 text-xs">
            <thead>
              <tr className="border-b border-black/20">
                {layout.productTable.columns
                  .filter((c) => c.visible)
                  .map((col) => (
                    <th key={col.key} className="py-1 text-left font-medium">
                      {COLUMN_LABELS[col.key] ?? col.key}
                    </th>
                  ))}
              </tr>
            </thead>
            <tbody>
              {data.lines.map((line, i) => (
                <tr key={i}>
                  {layout.productTable.columns
                    .filter((c) => c.visible)
                    .map((col) => (
                      <td key={col.key} className="py-0.5 tabular-nums">
                        {col.key === "name" && line.name}
                        {col.key === "qty" && line.qty}
                        {col.key === "unit_price" && formatCurrency(line.unitPrice)}
                        {col.key === "discount" && formatCurrency(line.discount ?? 0)}
                        {col.key === "total" && formatCurrency(line.total)}
                      </td>
                    ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {layout.totals.visible && (
          <div className="mt-2 space-y-0.5 border-t border-dashed border-black/30 pt-2 text-xs">
            {Object.entries(layout.totals.fields).map(([key, field]) => {
              if (!field.visible) return null;
              const value =
                key === "subtotal"
                  ? data.totals.subtotal
                  : key === "discount"
                    ? data.totals.discount
                    : key === "tax"
                      ? data.totals.tax
                      : key === "grand_total"
                        ? data.totals.grandTotal
                        : key === "paid"
                          ? (data.totals.paid ?? 0)
                          : (data.totals.balanceDue ?? 0);
              return (
                <div
                  key={key}
                  className="flex justify-between tabular-nums"
                  style={{ fontSize: field.fontSize, fontWeight: field.fontWeight }}
                >
                  <span>{TOTALS_LABELS[key] ?? key}</span>
                  <span>{formatCurrency(value)}</span>
                </div>
              );
            })}
          </div>
        )}

        {layout.footer.visible && (
          <div className="mt-2 space-y-1 border-t border-dashed border-black/30 pt-2 text-center text-xs">
            {layout.footer.thankYouMessage && <p>{layout.footer.thankYouMessage}</p>}
            {layout.footer.termsText && <p className="text-[10px] text-black/70">{layout.footer.termsText}</p>}
            {layout.footer.signatureLine && <p className="mt-3 border-t border-black/40 pt-1">Signature</p>}
            {layout.footer.poweredBy && <p className="text-[10px] text-black/50">Powered by Smart POS Software</p>}
          </div>
        )}
      </div>
    </div>
  );
}
