import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { formatCurrency } from "@/lib/utils/format";
import type { DocumentTotals } from "@/types/trade";

function Row({ label, value, muted, emphasis, accent }: {
  label: string;
  value: string;
  muted?: boolean;
  emphasis?: boolean;
  accent?: string;
}) {
  return (
    <div className="flex items-center justify-between text-sm">
      <span className={muted ? "text-muted-foreground" : "text-foreground"}>{label}</span>
      <span className={`tabular-nums ${emphasis ? "text-base font-semibold" : ""} ${accent ?? "text-foreground"}`}>
        {value}
      </span>
    </div>
  );
}

/**
 * Totals summary for a trade document. Shared across sales and purchases so the
 * money breakdown always reads the same way.
 */
export function DocumentTotalsPanel({ totals, taxRate }: { totals: DocumentTotals; taxRate?: number }) {
  return (
    <Card>
      <CardContent className="space-y-2 p-5">
        <Row label="Subtotal" value={formatCurrency(totals.subtotal)} muted />
        {totals.discount_total > 0 && (
          <Row label="Discount" value={`− ${formatCurrency(totals.discount_total)}`} muted />
        )}
        {totals.tax_amount > 0 && (
          <Row label={taxRate ? `Tax (${taxRate}%)` : "Tax"} value={formatCurrency(totals.tax_amount)} muted />
        )}
        <Separator className="my-2" />
        <Row label="Grand total" value={formatCurrency(totals.grand_total)} emphasis />
        <Row label="Paid" value={formatCurrency(totals.paid_amount)} muted accent="text-success" />
        {totals.balance_due > 0 && (
          <Row label="Balance due" value={formatCurrency(totals.balance_due)} emphasis accent="text-destructive" />
        )}
      </CardContent>
    </Card>
  );
}
