import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Banknote, CreditCard, Landmark, Plus, Trash2, TriangleAlert, UserRound } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatCurrency } from "@/lib/utils/format";
import { round2, sumPayments } from "../utils/cart-math";
import type { PaymentMethod, PaymentSplit } from "../types";
import type { Customer } from "@/features/customers/types";

/** Common Pakistani note denominations for fast cash tendering. */
const QUICK_CASH = [100, 500, 1000, 5000];

const METHOD_META: Record<PaymentMethod, { labelKey: string; icon: typeof Banknote }> = {
  cash: { labelKey: "methodCash", icon: Banknote },
  card: { labelKey: "methodCard", icon: CreditCard },
  bank_transfer: { labelKey: "methodBankTransfer", icon: Landmark },
  credit: { labelKey: "methodCredit", icon: UserRound },
};

interface PosPaymentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  grandTotal: number;
  customer: Customer | null;
  submitting: boolean;
  onConfirm: (payments: PaymentSplit[]) => void;
}

interface DraftSplit {
  id: string;
  method: PaymentMethod;
  amount: string;
  reference: string;
}

/**
 * Settlement dialog supporting split tenders (e.g. part cash, part credit).
 *
 * Credit is only offered when a regular customer is selected, because an
 * on-account balance must post to a customer ledger. Over-limit credit is
 * flagged but not blocked — the backend enforces the final rule.
 */
export function PosPaymentDialog({
  open,
  onOpenChange,
  grandTotal,
  customer,
  submitting,
  onConfirm,
}: PosPaymentDialogProps) {
  const { t } = useTranslation("pos");
  const canUseCredit = customer !== null && customer.customer_type === "regular";

  const [splits, setSplits] = useState<DraftSplit[]>([
    { id: "1", method: "cash", amount: String(grandTotal), reference: "" },
  ]);

  const amounts = useMemo(() => splits.map((s) => Number(s.amount) || 0), [splits]);
  const paid = sumPayments(amounts);
  const creditAmount = round2(
    splits.filter((s) => s.method === "credit").reduce((sum, s) => sum + (Number(s.amount) || 0), 0)
  );
  const nonCreditPaid = round2(paid - creditAmount);
  const remaining = round2(grandTotal - paid);
  const changeDue = Math.max(0, round2(nonCreditPaid - (grandTotal - creditAmount)));

  const newBalance = customer ? round2(customer.outstanding_balance + creditAmount) : 0;
  const exceedsLimit = Boolean(customer && customer.credit_limit > 0 && newBalance > customer.credit_limit);

  const update = (id: string, patch: Partial<DraftSplit>) =>
    setSplits((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));

  const addSplit = () =>
    setSplits((prev) => [
      ...prev,
      { id: String(Date.now()), method: "cash", amount: String(Math.max(0, remaining)), reference: "" },
    ]);

  const removeSplit = (id: string) => setSplits((prev) => prev.filter((s) => s.id !== id));

  const applyQuickCash = (amount: number) => {
    const first = splits[0];
    if (!first) return;
    update(first.id, { method: "cash", amount: String(amount) });
  };

  // Under-payment is only valid when the shortfall is explicitly put on credit.
  const isUnderpaid = remaining > 0.009;
  const canConfirm = !isUnderpaid && paid > 0 && !submitting;

  const handleConfirm = () => {
    const payments: PaymentSplit[] = splits
      .filter((s) => (Number(s.amount) || 0) > 0)
      .map((s) => ({
        method: s.method,
        amount: round2(Number(s.amount) || 0),
        reference: s.reference.trim() || null,
      }));
    onConfirm(payments);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("takePayment")}</DialogTitle>
          <DialogDescription>
            {customer ? t("billingCustomer", { name: customer.name }) : t("walkInSale")} · {t("totalDueLabel")}{" "}
            <span className="font-medium text-foreground">{formatCurrency(grandTotal)}</span>
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Quick cash */}
          <div className="space-y-2">
            <Label className="text-xs text-muted-foreground">{t("quickCash")}</Label>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={() => applyQuickCash(grandTotal)}>
                {t("exactAmount", { amount: formatCurrency(grandTotal) })}
              </Button>
              {QUICK_CASH.filter((n) => n >= grandTotal).slice(0, 3).map((note) => (
                <Button key={note} variant="outline" size="sm" onClick={() => applyQuickCash(note)}>
                  {formatCurrency(note)}
                </Button>
              ))}
            </div>
          </div>

          <Separator />

          {/* Split tenders */}
          <div className="space-y-2">
            {splits.map((split) => {
              const Icon = METHOD_META[split.method].icon;
              const needsReference = split.method === "card" || split.method === "bank_transfer";
              return (
                <div key={split.id} className="space-y-2 rounded-lg border border-border p-3">
                  <div className="flex items-center gap-2">
                    <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
                    <Select
                      value={split.method}
                      onValueChange={(v) => update(split.id, { method: v as PaymentMethod })}
                    >
                      <SelectTrigger className="h-9 flex-1">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {(Object.keys(METHOD_META) as PaymentMethod[]).map((m) => (
                          <SelectItem key={m} value={m} disabled={m === "credit" && !canUseCredit}>
                            {t(METHOD_META[m].labelKey)}
                            {m === "credit" && !canUseCredit && ` ${t("selectCustomerHint")}`}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Input
                      type="number"
                      min={0}
                      step="any"
                      value={split.amount}
                      onChange={(e) => update(split.id, { amount: e.target.value })}
                      className="h-9 w-32 tabular-nums"
                      aria-label={t("amount")}
                    />
                    {splits.length > 1 && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-9 w-9 shrink-0 text-muted-foreground hover:text-destructive"
                        onClick={() => removeSplit(split.id)}
                        aria-label={t("removePayment")}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                  {needsReference && (
                    <Input
                      value={split.reference}
                      onChange={(e) => update(split.id, { reference: e.target.value })}
                      placeholder={t("transactionReference")}
                      className="h-9"
                    />
                  )}
                </div>
              );
            })}

            <Button variant="outline" size="sm" onClick={addSplit} className="w-full">
              <Plus className="h-4 w-4" /> {t("addAnotherPayment")}
            </Button>
          </div>

          <Separator />

          {/* Summary */}
          <div className="space-y-1.5 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">{t("totalDueLabel")}</span>
              <span className="tabular-nums text-foreground">{formatCurrency(grandTotal)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">{t("tendered")}</span>
              <span className="tabular-nums text-foreground">{formatCurrency(paid)}</span>
            </div>
            {creditAmount > 0 && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">{t("onAccountCredit")}</span>
                <span className="tabular-nums text-warning-foreground dark:text-warning">
                  {formatCurrency(creditAmount)}
                </span>
              </div>
            )}
            {changeDue > 0 && (
              <div className="flex justify-between font-medium">
                <span className="text-foreground">{t("changeDueLabel")}</span>
                <span className="tabular-nums text-success">{formatCurrency(changeDue)}</span>
              </div>
            )}
            {isUnderpaid && (
              <div className="flex justify-between font-medium">
                <span className="text-destructive">{t("shortBy")}</span>
                <span className="tabular-nums text-destructive">{formatCurrency(remaining)}</span>
              </div>
            )}
          </div>

          {isUnderpaid && (
            <p className="rounded-lg bg-muted p-3 text-xs text-muted-foreground">
              {t("underpaidHint")}{" "}
              <span className="font-medium text-foreground">{t("creditWord")}</span>
              {!canUseCredit && ` ${t("selectRegularCustomerFirst")}`}.
            </p>
          )}

          {exceedsLimit && customer && (
            <div className="flex items-start gap-2 rounded-lg border border-warning/40 bg-warning/10 p-3 text-xs">
              <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-warning-foreground dark:text-warning" />
              <p className="text-foreground">
                {t("exceedsLimitWarning", { name: customer.name })}{" "}
                <span className="font-medium">{formatCurrency(newBalance)}</span>, {t("overTheirLimit")}{" "}
                {formatCurrency(customer.credit_limit)} {t("limitSuffix")}{" "}
                <Badge variant="warning" className="ml-1">{t("needsApproval")}</Badge>
              </p>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={submitting}>
            {t("cancel", { ns: "common" })}
          </Button>
          <Button onClick={handleConfirm} disabled={!canConfirm} loading={submitting}>
            {t("completeSale")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
