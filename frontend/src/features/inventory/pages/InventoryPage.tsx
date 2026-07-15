import { useMemo, useState } from "react";
import { AlertTriangle, PackageX, Search, SlidersHorizontal, Warehouse as WarehouseIcon } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { StatCard } from "@/components/common/StatCard";
import { DataTable, type DataTableColumn } from "@/components/common/DataTable";
import { Pagination } from "@/components/common/Pagination";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useListControls } from "@/hooks/use-list-controls";
import { formatCompactCurrency, formatCurrency } from "@/lib/utils/format";
import { useStock } from "@/features/inventory/hooks";
import { StockLevelCell } from "@/features/inventory/components/StockLevelCell";
import { StockAdjustmentDialog } from "@/features/inventory/components/StockAdjustmentDialog";
import type { StockItem } from "@/features/inventory/types";
import type { StockStatus } from "@/features/products/types";

const STATUS_META: Record<StockStatus, { label: string; variant: "success" | "warning" | "destructive" }> = {
  in_stock: { label: "In Stock", variant: "success" },
  low_stock: { label: "Low Stock", variant: "warning" },
  out_of_stock: { label: "Out of Stock", variant: "destructive" },
};

/** Live stock positions across the catalog, with bag + loose-kg visibility. */
export default function InventoryPage() {
  const [status, setStatus] = useState<StockStatus | "all">("all");
  const [adjusting, setAdjusting] = useState<StockItem | null>(null);

  const { search, setSearch, setPage, filters } = useListControls({
    extra: { status: status === "all" ? undefined : status },
  });
  const { data, isLoading, isError, error } = useStock(filters);

  // Headline figures reflect the current (filtered) page's dataset totals.
  const summary = useMemo(() => {
    const items = data?.items ?? [];
    return {
      value: items.reduce((sum, i) => sum + i.stock_value, 0),
      low: items.filter((i) => i.status === "low_stock").length,
      out: items.filter((i) => i.status === "out_of_stock").length,
    };
  }, [data]);

  const columns: DataTableColumn<StockItem>[] = [
    {
      id: "product",
      header: "Product",
      cell: (i) => (
        <div className="min-w-0">
          <p className="truncate font-medium text-foreground">{i.product_name}</p>
          <p className="text-xs text-muted-foreground">{i.sku}</p>
        </div>
      ),
    },
    { id: "warehouse", header: "Warehouse", cell: (i) => i.warehouse_name },
    { id: "onhand", header: "On hand", align: "right", cell: (i) => <StockLevelCell item={i} /> },
    {
      id: "min",
      header: "Min",
      align: "right",
      cell: (i) => <span className="tabular-nums text-muted-foreground">{i.min_stock}</span>,
    },
    {
      id: "value",
      header: "Stock value",
      align: "right",
      cell: (i) => <span className="tabular-nums">{formatCurrency(i.stock_value)}</span>,
    },
    {
      id: "status",
      header: "Status",
      cell: (i) => <Badge variant={STATUS_META[i.status].variant}>{STATUS_META[i.status].label}</Badge>,
    },
    {
      id: "actions",
      header: "",
      align: "right",
      cell: (i) => (
        <Button variant="ghost" size="sm" onClick={() => setAdjusting(i)}>
          <SlidersHorizontal className="h-4 w-4" /> Adjust
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Inventory & Stock"
        description="Live stock positions, including opened bags and loose weight."
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          label="Stock value (page)"
          value={formatCompactCurrency(summary.value)}
          icon={WarehouseIcon}
          accent="primary"
          loading={isLoading}
        />
        <StatCard label="Low stock" value={summary.low} icon={AlertTriangle} accent="warning" loading={isLoading} />
        <StatCard label="Out of stock" value={summary.out} icon={PackageX} accent="destructive" loading={isLoading} />
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search product or SKU…"
            className="pl-9"
          />
        </div>
        <Select
          value={status}
          onValueChange={(v) => {
            setStatus(v as StockStatus | "all");
            setPage(1);
          }}
        >
          <SelectTrigger className="h-10 w-[170px]">
            <SelectValue placeholder="All statuses" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            <SelectItem value="in_stock">In stock</SelectItem>
            <SelectItem value="low_stock">Low stock</SelectItem>
            <SelectItem value="out_of_stock">Out of stock</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {isError ? (
        <Card className="p-8 text-center text-sm text-destructive">
          {error instanceof Error ? error.message : "Failed to load stock."}
        </Card>
      ) : (
        <div className="space-y-2">
          <DataTable
            columns={columns}
            data={data?.items ?? []}
            loading={isLoading}
            getRowId={(i) => i.id}
            emptyTitle="No stock records"
            emptyDescription="Stock appears once products are purchased or opening stock is added."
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

      {adjusting && (
        <StockAdjustmentDialog
          open={Boolean(adjusting)}
          onOpenChange={(open) => !open && setAdjusting(null)}
          item={adjusting}
        />
      )}
    </div>
  );
}
