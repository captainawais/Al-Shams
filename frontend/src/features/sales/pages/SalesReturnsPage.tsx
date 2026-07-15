import { Search } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { DataTable, type DataTableColumn } from "@/components/common/DataTable";
import { Pagination } from "@/components/common/Pagination";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useListControls } from "@/hooks/use-list-controls";
import { formatCurrency, formatDateTime } from "@/lib/utils/format";
import { DOCUMENT_STATUS_META } from "@/constants/trade";
import { useSalesReturns } from "@/features/sales/hooks";
import type { SalesReturn } from "@/features/sales/types";

const columns: DataTableColumn<SalesReturn>[] = [
  {
    id: "return",
    header: "Return",
    cell: (r) => (
      <div>
        <p className="font-medium text-foreground">{r.return_no}</p>
        <p className="text-xs text-muted-foreground">{formatDateTime(r.date)}</p>
      </div>
    ),
  },
  {
    id: "invoice",
    header: "Against invoice",
    cell: (r) => <code className="rounded bg-muted px-1.5 py-0.5 text-xs">{r.invoice_no}</code>,
  },
  { id: "customer", header: "Customer", cell: (r) => r.customer_name },
  { id: "reason", header: "Reason", cell: (r) => <span className="text-muted-foreground">{r.reason}</span> },
  { id: "items", header: "Items", align: "right", cell: (r) => <span className="tabular-nums">{r.item_count}</span> },
  {
    id: "amount",
    header: "Refund",
    align: "right",
    cell: (r) => <span className="font-medium tabular-nums text-warning-foreground dark:text-warning">{formatCurrency(r.total_amount)}</span>,
  },
  {
    id: "status",
    header: "Status",
    cell: (r) => <Badge variant={DOCUMENT_STATUS_META[r.status].variant}>{DOCUMENT_STATUS_META[r.status].label}</Badge>,
  },
];

/** Customer returns (credit notes) raised against sales invoices. */
export default function SalesReturnsPage() {
  const { search, setSearch, setPage, filters } = useListControls();
  const { data, isLoading, isError, error } = useSalesReturns(filters);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Sales Returns"
        description="Goods returned by customers and the credit issued against each invoice."
      />

      <div className="relative w-full sm:max-w-xs">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search return, invoice, or customer…"
          className="pl-9"
        />
      </div>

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
            emptyTitle="No sales returns"
            emptyDescription="Returns raised against invoices will appear here."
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
