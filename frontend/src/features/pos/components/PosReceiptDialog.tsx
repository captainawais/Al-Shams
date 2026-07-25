import { useTranslation } from "react-i18next";
import { CheckCircle2, Printer } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { PRODUCT_NAME } from "@/constants/app";
import { useReceiptProfile } from "@/lib/branding/useBranding";
import { useDefaultInvoiceTemplate } from "@/features/invoice-designer/hooks";
import { resolvePreviewStyle } from "@/features/invoice-designer/default-layout";
import { InvoicePreview, type InvoicePreviewData } from "@/features/invoice-designer/components/InvoicePreview";
import type { PosSaleResponse } from "../types";

/**
 * Post-sale confirmation with a printable receipt.
 *
 * The receipt body is rendered by the shared `InvoicePreview` against the
 * business's default Invoice Designer template — so the printed page is
 * exactly the customizable design the owner previewed in Settings, not a
 * separate hardcoded layout. Printing uses the browser's print dialog against
 * a print-only stylesheet (`.invoice-print-target`), which works with the
 * thermal printers shops already have installed via the OS.
 */
export function PosReceiptDialog({
  sale,
  onClose,
}: {
  sale: PosSaleResponse | null;
  onClose: () => void;
}) {
  const { t } = useTranslation("pos");
  const { data: receiptProfile } = useReceiptProfile();
  const { data: defaultTemplate } = useDefaultInvoiceTemplate();
  if (!sale) return null;

  const previewData: InvoicePreviewData = {
    business: {
      name: receiptProfile?.name?.trim() || PRODUCT_NAME,
      address: receiptProfile?.address,
      phone: receiptProfile?.phone,
      logoUrl: receiptProfile?.logo_url,
      taxNumber: receiptProfile?.tax_number,
    },
    customer: { name: sale.customer_name },
    invoice: { number: sale.invoice_no, date: sale.created_at, paymentMethod: undefined },
    lines: sale.lines.map((l) => ({
      name: l.product_name,
      qty: l.quantity,
      unitPrice: l.unit_price,
      discount: l.discount,
      total: l.line_total,
    })),
    totals: {
      subtotal: sale.subtotal,
      discount: sale.discount_total,
      tax: sale.tax_amount,
      grandTotal: sale.grand_total,
      paid: sale.paid_amount,
      balanceDue: sale.balance_due,
    },
  };

  return (
    <Dialog open={Boolean(sale)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <div className="flex flex-col items-center gap-3 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-success/12 text-success">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <div>
              <DialogTitle>{t("saleCompletedTitle")}</DialogTitle>
              <DialogDescription>{t("invoiceNumber", { invoiceNo: sale.invoice_no })}</DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="invoice-print-target max-h-[60vh] overflow-y-auto custom-scrollbar rounded-lg border border-dashed border-border">
          <InvoicePreview style={resolvePreviewStyle(defaultTemplate)} data={previewData} />
        </div>

        <DialogFooter className="sm:justify-between">
          <Button variant="outline" onClick={() => window.print()}>
            <Printer className="h-4 w-4" /> {t("printReceipt")}
          </Button>
          <Button onClick={onClose} autoFocus>
            {t("newSale")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
