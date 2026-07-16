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
import { Separator } from "@/components/ui/separator";
import { formatCurrency, formatDateTime } from "@/lib/utils/format";
import { env } from "@/config/env";
import type { PosSaleResponse } from "../types";

/**
 * Post-sale confirmation with a printable receipt summary.
 *
 * Printing uses the browser's print dialog against a print-only stylesheet —
 * this works with the thermal printers shops already have installed via the OS,
 * and needs no native integration. Configurable templates live in Settings.
 */
export function PosReceiptDialog({
  sale,
  onClose,
}: {
  sale: PosSaleResponse | null;
  onClose: () => void;
}) {
  const { t } = useTranslation("pos");
  if (!sale) return null;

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

        {/* Receipt body — also the print target. */}
        <div id="pos-receipt" className="space-y-3 rounded-lg border border-dashed border-border p-4 text-sm">
          <div className="text-center">
            <p className="font-semibold text-foreground">{env.appName}</p>
            <p className="text-xs text-muted-foreground">{formatDateTime(sale.created_at)}</p>
          </div>
          <Separator />
          <div className="flex justify-between">
            <span className="text-muted-foreground">{t("customer")}</span>
            <span className="text-foreground">{sale.customer_name}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">{t("receiptSubtotal")}</span>
            <span className="tabular-nums text-foreground">{formatCurrency(sale.subtotal)}</span>
          </div>
          {sale.discount_total > 0 && (
            <div className="flex justify-between">
              <span className="text-muted-foreground">{t("receiptDiscount")}</span>
              <span className="tabular-nums text-foreground">− {formatCurrency(sale.discount_total)}</span>
            </div>
          )}
          {sale.tax_amount > 0 && (
            <div className="flex justify-between">
              <span className="text-muted-foreground">{t("receiptTax")}</span>
              <span className="tabular-nums text-foreground">{formatCurrency(sale.tax_amount)}</span>
            </div>
          )}
          <Separator />
          <div className="flex justify-between font-semibold">
            <span className="text-foreground">{t("receiptTotal")}</span>
            <span className="tabular-nums text-foreground">{formatCurrency(sale.grand_total)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">{t("paid")}</span>
            <span className="tabular-nums text-foreground">{formatCurrency(sale.paid_amount)}</span>
          </div>
          {sale.change_due > 0 && (
            <div className="flex justify-between font-medium">
              <span className="text-foreground">{t("change")}</span>
              <span className="tabular-nums text-success">{formatCurrency(sale.change_due)}</span>
            </div>
          )}
          {sale.balance_due > 0 && (
            <div className="flex justify-between font-medium">
              <span className="text-foreground">{t("balanceOnAccount")}</span>
              <span className="tabular-nums text-warning-foreground dark:text-warning">
                {formatCurrency(sale.balance_due)}
              </span>
            </div>
          )}
          <p className="pt-2 text-center text-xs text-muted-foreground">{t("thankYou")}</p>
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
