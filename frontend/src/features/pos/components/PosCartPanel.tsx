import { useTranslation } from "react-i18next";
import { CreditCard, ShoppingCart, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { EmptyState } from "@/components/common/EmptyState";
import { formatCurrency } from "@/lib/utils/format";
import type { UnitType } from "@/constants/units";
import { useEffectiveShortcuts } from "@/features/shortcuts/store";
import { PosCartLineRow } from "./PosCartLineRow";
import type { CartLine, CartTotals } from "../types";

interface PosCartPanelProps {
  lines: CartLine[];
  totals: CartTotals;
  orderDiscount: number;
  taxRate: number;
  onQuantityChange: (lineId: string, quantity: number) => void;
  onUnitChange: (lineId: string, unit: UnitType) => void;
  onPriceChange: (lineId: string, price: number) => void;
  onRemove: (lineId: string) => void;
  onOrderDiscountChange: (amount: number) => void;
  onTaxRateChange: (rate: number) => void;
  onClear: () => void;
  onCheckout: () => void;
}

function TotalRow({ label, value, emphasis }: { label: string; value: string; emphasis?: boolean }) {
  return (
    <div className="flex items-center justify-between text-sm">
      <span className={emphasis ? "font-medium text-foreground" : "text-muted-foreground"}>{label}</span>
      <span className={`tabular-nums ${emphasis ? "font-semibold text-foreground" : "text-foreground"}`}>{value}</span>
    </div>
  );
}

/**
 * The cart side of the POS: editable lines, order-level discount/tax, the
 * running totals, and the checkout action. Line rendering is delegated to
 * PosCartLineRow so this component stays a layout/composition concern.
 */
export function PosCartPanel({
  lines,
  totals,
  orderDiscount,
  taxRate,
  onQuantityChange,
  onUnitChange,
  onPriceChange,
  onRemove,
  onOrderDiscountChange,
  onTaxRateChange,
  onClear,
  onCheckout,
}: PosCartPanelProps) {
  const { t } = useTranslation("pos");
  const isEmpty = lines.length === 0;
  const shortcuts = useEffectiveShortcuts();
  const payCombo = shortcuts.find((s) => s.action.id === "pos.openPayment")?.combo ?? "F3";
  const closeCombo = shortcuts.find((s) => s.action.id === "pos.closePopup")?.combo ?? "Escape";

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground">
          <ShoppingCart className="h-4 w-4" /> {t("currentSale")}
          {!isEmpty && <span className="text-muted-foreground">({totals.itemCount})</span>}
        </h2>
        {!isEmpty && (
          <Button variant="ghost" size="sm" onClick={onClear} className="text-muted-foreground hover:text-destructive">
            <Trash2 className="h-4 w-4" /> {t("clear")}
          </Button>
        )}
      </div>

      {/* Lines */}
      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-4 custom-scrollbar">
        {isEmpty ? (
          <EmptyState
            icon={ShoppingCart}
            title={t("cartEmpty")}
            description={t("cartEmptyDescription")}
            className="border-0"
          />
        ) : (
          lines.map((line) => (
            <PosCartLineRow
              key={line.lineId}
              line={line}
              onQuantityChange={(q) => onQuantityChange(line.lineId, q)}
              onUnitChange={(u) => onUnitChange(line.lineId, u)}
              onPriceChange={(p) => onPriceChange(line.lineId, p)}
              onRemove={() => onRemove(line.lineId)}
            />
          ))
        )}
      </div>

      {/* Totals + checkout */}
      <div className="space-y-3 border-t border-border p-4">
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label htmlFor="order-discount" className="text-xs text-muted-foreground">{t("discount")}</Label>
            <Input
              id="order-discount"
              type="number"
              min={0}
              step="any"
              value={orderDiscount}
              onChange={(e) => onOrderDiscountChange(Number(e.target.value) || 0)}
              className="h-9 tabular-nums"
              disabled={isEmpty}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="tax-rate" className="text-xs text-muted-foreground">{t("tax")}</Label>
            <Input
              id="tax-rate"
              type="number"
              min={0}
              max={100}
              step="any"
              value={taxRate}
              onChange={(e) => onTaxRateChange(Number(e.target.value) || 0)}
              className="h-9 tabular-nums"
              disabled={isEmpty}
            />
          </div>
        </div>

        <Separator />

        <div className="space-y-1.5">
          <TotalRow label={t("subtotal")} value={formatCurrency(totals.subtotal)} />
          {totals.lineDiscounts > 0 && (
            <TotalRow label={t("lineDiscounts")} value={`− ${formatCurrency(totals.lineDiscounts)}`} />
          )}
          {totals.orderDiscount > 0 && (
            <TotalRow label={t("orderDiscount")} value={`− ${formatCurrency(totals.orderDiscount)}`} />
          )}
          {totals.taxAmount > 0 && <TotalRow label={t("taxWithRate", { rate: taxRate })} value={formatCurrency(totals.taxAmount)} />}
          <Separator className="my-2" />
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-foreground">{t("total")}</span>
            <span className="text-2xl font-semibold tabular-nums text-primary">
              {formatCurrency(totals.grandTotal)}
            </span>
          </div>
        </div>

        <Button size="xl" className="w-full" disabled={isEmpty} onClick={onCheckout}>
          <CreditCard className="h-4 w-4" /> {t("charge", { amount: formatCurrency(totals.grandTotal) })}
        </Button>
        <p className="text-center text-[11px] text-muted-foreground">
          {t("pressKey")} <kbd className="rounded border border-border bg-muted px-1">{payCombo}</kbd>{" "}
          {t("toCharge")} ·{" "}
          <kbd className="rounded border border-border bg-muted px-1">{closeCombo}</kbd> {t("toClear")}
        </p>
      </div>
    </div>
  );
}
