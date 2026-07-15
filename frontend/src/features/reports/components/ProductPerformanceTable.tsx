import { DataTable, type DataTableColumn } from "@/components/common/DataTable";
import { formatCurrency, formatNumber } from "@/lib/utils/format";
import type { ProductPerformance } from "../types";

/** Ranked product performance (used for both top sellers and slow movers). */
export function ProductPerformanceTable({
  rows,
  loading,
  emptyTitle,
}: {
  rows: ProductPerformance[];
  loading: boolean;
  emptyTitle: string;
}) {
  const columns: DataTableColumn<ProductPerformance>[] = [
    {
      id: "rank",
      header: "#",
      cellClassName: "w-10",
      cell: (_row, index) => (
        <span className="flex h-6 w-6 items-center justify-center rounded-md bg-muted text-xs font-semibold text-muted-foreground">
          {index + 1}
        </span>
      ),
    },
    {
      id: "product",
      header: "Product",
      cell: (p) => (
        <div className="min-w-0">
          <p className="truncate font-medium text-foreground">{p.name}</p>
          <p className="text-xs text-muted-foreground">{p.sku}</p>
        </div>
      ),
    },
    {
      id: "units",
      header: "Units sold",
      align: "right",
      cell: (p) => <span className="tabular-nums">{formatNumber(p.units_sold)}</span>,
    },
    {
      id: "revenue",
      header: "Revenue",
      align: "right",
      cell: (p) => <span className="tabular-nums">{formatCurrency(p.revenue)}</span>,
    },
    {
      id: "profit",
      header: "Profit",
      align: "right",
      cell: (p) => <span className="font-medium tabular-nums text-success">{formatCurrency(p.profit)}</span>,
    },
  ];

  return (
    <DataTable
      columns={columns}
      data={rows}
      loading={loading}
      skeletonRows={5}
      getRowId={(p) => p.id}
      emptyTitle={emptyTitle}
      emptyDescription="There is no sales activity in this period."
    />
  );
}
