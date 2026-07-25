import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { LedgerTable } from "@/components/common/LedgerTable";
import { StatementExportButton } from "@/components/common/StatementExportButton";
import { formatCurrency } from "@/lib/utils/format";
import { endpoints } from "@/lib/api/endpoints";
import { useCustomerLedger } from "@/features/customers/hooks";
import type { ID } from "@/types/common";

function SummaryTile({ label, value, accent }: { label: string; value: string; accent?: string }) {
  return (
    <Card>
      <CardContent className="p-4">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
        <p className={`mt-1 text-lg font-semibold tabular-nums ${accent ?? "text-foreground"}`}>{value}</p>
      </CardContent>
    </Card>
  );
}

/**
 * Customer receivable ledger: opening/closing balance summary plus the running
 * entries table. Data is read-only and computed by the backend.
 */
export function CustomerLedgerTab({ customerId }: { customerId: ID }) {
  const { data, isLoading, isError, error } = useCustomerLedger(customerId);

  if (isError) {
    return (
      <Card className="p-8 text-center text-sm text-destructive">
        {error instanceof Error ? error.message : "Failed to load the ledger."}
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <StatementExportButton
          buildUrl={(period, format) => endpoints.parties.customerStatementExport(customerId, period, format)}
          filenamePrefix={`customer-statement-${customerId}`}
        />
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {isLoading
          ? Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-[76px] w-full rounded-xl" />)
          : data && (
              <>
                <SummaryTile label="Opening balance" value={formatCurrency(data.opening_balance)} />
                <SummaryTile label="Total billed" value={formatCurrency(data.total_debit)} />
                <SummaryTile label="Total received" value={formatCurrency(data.total_credit)} accent="text-success" />
                <SummaryTile
                  label="Closing balance"
                  value={formatCurrency(data.closing_balance)}
                  accent={data.closing_balance > 0 ? "text-destructive" : "text-foreground"}
                />
              </>
            )}
      </div>

      <LedgerTable
        entries={data?.entries ?? []}
        loading={isLoading}
        debitLabel="Billed"
        creditLabel="Received"
        emptyTitle="No ledger entries yet"
        emptyDescription="Invoices, payments, and returns for this customer will appear here."
      />
    </div>
  );
}
