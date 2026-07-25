import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { LedgerTable } from "@/components/common/LedgerTable";
import { StatementExportButton } from "@/components/common/StatementExportButton";
import { formatCurrency } from "@/lib/utils/format";
import { endpoints } from "@/lib/api/endpoints";
import { useSupplierLedger } from "@/features/suppliers/hooks";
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
 * Supplier payable ledger. Debit/credit labels are inverted relative to the
 * customer ledger because purchases increase what we owe and payments reduce it.
 */
export function SupplierLedgerTab({ supplierId }: { supplierId: ID }) {
  const { data, isLoading, isError, error } = useSupplierLedger(supplierId);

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
          buildUrl={(period, format) => endpoints.parties.supplierStatementExport(supplierId, period, format)}
          filenamePrefix={`supplier-statement-${supplierId}`}
        />
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {isLoading
          ? Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-[76px] w-full rounded-xl" />)
          : data && (
              <>
                <SummaryTile label="Opening payable" value={formatCurrency(data.opening_balance)} />
                <SummaryTile label="Total purchased" value={formatCurrency(data.total_credit)} />
                <SummaryTile label="Total paid" value={formatCurrency(data.total_debit)} accent="text-success" />
                <SummaryTile
                  label="Closing payable"
                  value={formatCurrency(data.closing_balance)}
                  accent={data.closing_balance > 0 ? "text-warning-foreground dark:text-warning" : "text-foreground"}
                />
              </>
            )}
      </div>

      <LedgerTable
        entries={data?.entries ?? []}
        loading={isLoading}
        debitLabel="Paid"
        creditLabel="Purchased"
        emptyTitle="No ledger entries yet"
        emptyDescription="Purchases, payments, and returns for this supplier will appear here."
      />
    </div>
  );
}
