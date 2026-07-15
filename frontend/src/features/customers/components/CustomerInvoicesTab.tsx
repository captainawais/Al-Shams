import { useNavigate } from "react-router-dom";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { DataTable, type DataTableColumn } from "@/components/common/DataTable";
import { Pagination } from "@/components/common/Pagination";
import { useListControls } from "@/hooks/use-list-controls";
import { formatCurrency, formatDateTime } from "@/lib/utils/format";
import { DOCUMENT_STATUS_META, PAYMENT_MODE_LABELS, PAYMENT_STATUS_META } from "@/constants/trade";
import { paths } from "@/app/router/paths";
import { useSales } from "@/features/sales/hooks";
import type { Sale } from "@/features/sales/types";
import type { ID } from "@/types/common";

/**
 * A customer's invoice history — their full purchase record with this business.
 * Reuses the sales list endpoint filtered by customer, so there is one source
 * of truth for invoices rather than a parallel query.
 */
export function CustomerInvoicesTab({ customerId }: { customerId: ID }) {
  const navigate = useNavigate();
  const { setPage, filters } = useListControls({ extra: { customer_id: customerId } });
  const { data, isLoading, isError, error } = useSales(filters);

  const columns: DataTableColumn<Sale>[] = [
    {
      id: "invoice",
      header: "Invoice",
      cell: (s) => (
        <div>
          <p className="font-medium text-foreground">{s.invoice_no}</p>
          <p className="text-xs text-muted-foreground">{formatDateTime(s.date)}</p>
        </div>
      ),
    },
    { id: "items", header: "Items", align: "right", cell: (s) => <span className="tabular-nums">{s.item_count}</span> },
    { id: "mode", header: "Mode", cell: (s) => <Badge variant="outline">{PAYMENT_MODE_LABELS[s.payment_mode]}</Badge> },
    {
      id: "total",
      header: "Total",
      align: "right",
      cell: (s) => <span className="font-medium tabular-nums">{formatCurrency(s.grand_total)}</span>,
    },
    {
      id: "balance",
      header: "Balance",
      align: "right",
      cell: (s) =>
        s.balance_due > 0 ? (
          <span className="font-medium tabular-nums text-destructive">{formatCurrency(s.balance_due)}</span>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
    {
      id: "payment",
      header: "Payment",
      cell: (s) => (
        <Badge variant={PAYMENT_STATUS_META[s.payment_status].variant}>
          {PAYMENT_STATUS_META[s.payment_status].label}
        </Badge>
      ),
    },
    {
      id: "status",
      header: "Status",
      cell: (s) => (
        <Badge variant={DOCUMENT_STATUS_META[s.status].variant}>{DOCUMENT_STATUS_META[s.status].label}</Badge>
      ),
    },
  ];

  if (isError) {
    return (
      <Card className="p-8 text-center text-sm text-destructive">
        {error instanceof Error ? error.message : "Failed to load invoices."}
      </Card>
    );
  }

  return (
    <div className="space-y-2">
      <DataTable
        columns={columns}
        data={data?.items ?? []}
        loading={isLoading}
        getRowId={(s) => s.id}
        onRowClick={(s) => navigate(paths.saleDetail(s.id))}
        emptyTitle="No invoices yet"
        emptyDescription="Sales made to this customer will appear here."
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
  );
}
