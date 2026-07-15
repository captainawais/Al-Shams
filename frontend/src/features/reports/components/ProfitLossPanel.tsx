import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { formatCurrency } from "@/lib/utils/format";
import type { ProfitLossStatement } from "../types";

function Line({ label, value, indent, bold, accent }: {
  label: string;
  value: number;
  indent?: boolean;
  bold?: boolean;
  accent?: string;
}) {
  return (
    <div className={`flex items-center justify-between ${indent ? "pl-4" : ""}`}>
      <span className={`text-sm ${bold ? "font-medium text-foreground" : "text-muted-foreground"}`}>{label}</span>
      <span className={`tabular-nums ${bold ? "font-semibold" : ""} ${accent ?? "text-foreground"}`}>
        {formatCurrency(value)}
      </span>
    </div>
  );
}

/** Profit & loss statement for the selected period. */
export function ProfitLossPanel({ data, loading }: { data?: ProfitLossStatement; loading: boolean }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Profit &amp; Loss</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {loading || !data ? (
          Array.from({ length: 10 }).map((_, i) => <Skeleton key={i} className="h-5 w-full" />)
        ) : (
          <>
            <Line label="Revenue" value={data.revenue} bold />
            <Line label="Cost of goods sold" value={-data.cost_of_goods_sold} indent />
            <Separator className="my-2" />
            <Line label="Gross profit" value={data.gross_profit} bold accent="text-success" />

            <Separator className="my-2" />
            <p className="pt-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Operating expenses</p>
            {data.expenses.map((expense) => (
              <Line key={expense.category} label={expense.category} value={-expense.amount} indent />
            ))}
            <Line label="Total expenses" value={-data.total_expenses} bold />

            {data.other_income > 0 && (
              <>
                <Separator className="my-2" />
                <Line label="Other income" value={data.other_income} accent="text-success" />
              </>
            )}

            <Separator className="my-2" />
            <div className="flex items-center justify-between rounded-lg bg-muted p-3">
              <span className="text-sm font-semibold text-foreground">Net profit</span>
              <span
                className={`text-lg font-semibold tabular-nums ${
                  data.net_profit >= 0 ? "text-success" : "text-destructive"
                }`}
              >
                {formatCurrency(data.net_profit)}
              </span>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
