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
import { formatCurrency, formatDate } from "@/lib/utils/format";
import { DOCUMENT_STATUS_META, PAYMENT_MODE_LABELS, PAYMENT_STATUS_META } from "@/constants/trade";
import { paths } from "@/app/router/paths";
import { usePurchases } from "@/features/purchases/hooks";
import type { Purchase } from "@/features/purchases/types";
import type { PaymentStatus } from "@/types/trade";

const columns: DataTableColumn<Purchase>[] = [
  {
    id: "purchase",
    header: "Purchase",
    cell: (p) => (
      <div>
        <p className="font-medium text-foreground">{p.purchase_no}</p>
        <p className="text-xs text-muted-foreground">{formatDate(p.date)}</p>
      </div>
    ),
  },
  {
    id: "supplier",
    header: "Supplier",
    cell: (p) => (
      <div className="min-w-0">
        <p className="truncate text-foreground">{p.supplier_name}</p>
        <p className="text-xs text-muted-foreground">
          {p.supplier_invoice_no ? `Bill ${p.supplier_invoice_no}` : `${p.item_count} items`}
        </p>
      </div>
    ),
  },
  { id: "warehouse", header: "Warehouse", cell: (p) => p.warehouse_name },
  { id: "mode", header: "Mode", cell: (p) => <Badge variant="outline">{PAYMENT_MODE_LABELS[p.payment_mode]}</Badge> },
  {
    id: "total",
    header: "Total",
    align: "right",
    cell: (p) => <span className="font-medium tabular-nums">{formatCurrency(p.grand_total)}</span>,
  },
  {
    id: "balance",
    header: "Payable",
    align: "right",
    cell: (p) =>
      p.balance_due > 0 ? (
        <span className="font-medium tabular-nums text-warning-foreground dark:text-warning">
          {formatCurrency(p.balance_due)}
        </span>
      ) : (
        <span className="text-muted-foreground">—</span>
      ),
  },
  {
    id: "payment",
    header: "Payment",
    cell: (p) => <Badge variant={PAYMENT_STATUS_META[p.payment_status].variant}>{PAYMENT_STATUS_META[p.payment_status].label}</Badge>,
  },
  {
    id: "status",
    header: "Status",
    cell: (p) => <Badge variant={DOCUMENT_STATUS_META[p.status].variant}>{DOCUMENT_STATUS_META[p.status].label}</Badge>,
  },
];

/** Purchase history — supplier bills and the stock they brought in. */
export default function PurchasesPage() {
  const navigate = useNavigate();
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus | "all">("all");
  const { search, setSearch, setPage, filters } = useListControls({
    extra: { payment_status: paymentStatus === "all" ? undefined : paymentStatus },
  });
  const { data, isLoading, isError, error } = usePurchases(filters);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Purchases"
        description="Supplier bills, stock received, and outstanding payables."
        actions={
          <Button onClick={() => navigate(paths.purchaseNew)}>
            <Plus className="h-4 w-4" /> New Purchase
          </Button>
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search purchase, supplier, or bill…"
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
          {error instanceof Error ? error.message : "Failed to load purchases."}
        </Card>
      ) : (
        <div className="space-y-2">
          <DataTable
            columns={columns}
            data={data?.items ?? []}
            loading={isLoading}
            getRowId={(p) => p.id}
            onRowClick={(p) => navigate(paths.purchaseDetail(p.id))}
            emptyTitle="No purchases yet"
            emptyDescription="Record a purchase to bring stock into your inventory."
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
