import { useState } from "react";
import { Plus, Search } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { DataTable, type DataTableColumn } from "@/components/common/DataTable";
import { Pagination } from "@/components/common/Pagination";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useListControls } from "@/hooks/use-list-controls";
import { formatCurrency, formatDate } from "@/lib/utils/format";
import { DOCUMENT_STATUS_META } from "@/constants/trade";
import { usePurchaseReturns } from "@/features/purchases/hooks";
import { CreatePurchaseReturnDialog } from "@/features/purchases/components/CreatePurchaseReturnDialog";
import type { PurchaseReturn } from "@/features/purchases/types";

const columns: DataTableColumn<PurchaseReturn>[] = [
  {
    id: "return",
    header: "Return",
    cell: (r) => (
      <div>
        <p className="font-medium text-foreground">{r.return_no}</p>
        <p className="text-xs text-muted-foreground">{formatDate(r.date)}</p>
      </div>
    ),
  },
  {
    id: "purchase",
    header: "Against purchase",
    cell: (r) => <code className="rounded bg-muted px-1.5 py-0.5 text-xs">{r.purchase_no}</code>,
  },
  { id: "supplier", header: "Supplier", cell: (r) => r.supplier_name },
  { id: "reason", header: "Reason", cell: (r) => <span className="text-muted-foreground">{r.reason}</span> },
  { id: "items", header: "Items", align: "right", cell: (r) => <span className="tabular-nums">{r.item_count}</span> },
  {
    id: "amount",
    header: "Credit",
    align: "right",
    cell: (r) => <span className="font-medium tabular-nums text-success">{formatCurrency(r.total_amount)}</span>,
  },
  {
    id: "status",
    header: "Status",
    cell: (r) => <Badge variant={DOCUMENT_STATUS_META[r.status].variant}>{DOCUMENT_STATUS_META[r.status].label}</Badge>,
  },
];

/** Goods returned to suppliers (debit notes) raised against purchases. */
export default function PurchaseReturnsPage() {
  const { search, setSearch, setPage, filters } = useListControls();
  const { data, isLoading, isError, error } = usePurchaseReturns(filters);
  const [createOpen, setCreateOpen] = useState(false);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Purchase Returns"
        description="Stock sent back to suppliers and the credit received against each bill."
        actions={
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" /> Create Purchase Return
          </Button>
        }
      />

      <div className="relative w-full sm:max-w-xs">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search return, purchase, or supplier…"
          className="pl-9"
        />
      </div>

      <CreatePurchaseReturnDialog open={createOpen} onOpenChange={setCreateOpen} />

      {isError ? (
        <Card className="p-8 text-center text-sm text-destructive">
          {error instanceof Error ? error.message : "Failed to load returns."}
        </Card>
      ) : (
        <div className="space-y-2">
          <DataTable
            columns={columns}
            data={data?.items ?? []}
            loading={isLoading}
            getRowId={(r) => r.id}
            emptyTitle="No purchase returns"
            emptyDescription="Returns raised against supplier bills will appear here."
          />
          {data && (
            <Pagination
              page={data.page}
              pageSize={data.pageSize}
              total={data.total}
              totalPages={data.totalPages}
              onPageChange={setPage}
            />
          )}
        </div>
      )}
    </div>
  );
}
