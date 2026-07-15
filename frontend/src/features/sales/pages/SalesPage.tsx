import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, Search } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { DataTable, type DataTableColumn } from "@/components/common/DataTable";
import { Pagination } from "@/components/common/Pagination";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useListControls } from "@/hooks/use-list-controls";
import { formatCurrency, formatDateTime } from "@/lib/utils/format";
import { DOCUMENT_STATUS_META, PAYMENT_MODE_LABELS, PAYMENT_STATUS_META } from "@/constants/trade";
import { paths } from "@/app/router/paths";
import { useSales } from "@/features/sales/hooks";
import type { Sale } from "@/features/sales/types";
import type { PaymentStatus } from "@/types/trade";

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
  {
    id: "customer",
    header: "Customer",
    cell: (s) => (
      <div className="min-w-0">
        <p className="truncate text-foreground">{s.customer_name}</p>
        <p className="text-xs text-muted-foreground">{s.item_count} items</p>
      </div>
    ),
  },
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
    cell: (s) => <Badge variant={PAYMENT_STATUS_META[s.payment_status].variant}>{PAYMENT_STATUS_META[s.payment_status].label}</Badge>,
  },
  {
    id: "status",
    header: "Status",
    cell: (s) => <Badge variant={DOCUMENT_STATUS_META[s.status].variant}>{DOCUMENT_STATUS_META[s.status].label}</Badge>,
  },
];

/** Sales invoice history. New sales are created in the POS. */
export default function SalesPage() {
  const navigate = useNavigate();
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus | "all">("all");
  const { search, setSearch, setPage, filters } = useListControls({
    extra: { payment_status: paymentStatus === "all" ? undefined : paymentStatus },
  });
  const { data, isLoading, isError, error } = useSales(filters);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Sales"
        description="Every invoice raised, its settlement status, and outstanding balance."
        actions={
          <Button onClick={() => navigate(paths.pos)}>
            <Plus className="h-4 w-4" /> New Sale
          </Button>
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search invoice or customer…"
            className="pl-9"
          />
        </div>
        <Select
          value={paymentStatus}
          onValueChange={(v) => {
            setPaymentStatus(v as PaymentStatus | "all");
            setPage(1);
          }}
        >
          <SelectTrigger className="h-10 w-[170px]">
            <SelectValue placeholder="All payments" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All payments</SelectItem>
            <SelectItem value="paid">Paid</SelectItem>
            <SelectItem value="partial">Partial</SelectItem>
            <SelectItem value="unpaid">Unpaid</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {isError ? (
        <Card className="p-8 text-center text-sm text-destructive">
          {error instanceof Error ? error.message : "Failed to load sales."}
        </Card>
      ) : (
        <div className="space-y-2">
          <DataTable
            columns={columns}
            data={data?.items ?? []}
            loading={isLoading}
            getRowId={(s) => s.id}
            onRowClick={(s) => navigate(paths.saleDetail(s.id))}
            emptyTitle="No sales found"
            emptyDescription="Invoices created in the POS will appear here."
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
