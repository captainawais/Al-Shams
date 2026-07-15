import { useState } from "react";
import { Search } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { DataTable, type DataTableColumn } from "@/components/common/DataTable";
import { Pagination } from "@/components/common/Pagination";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useListControls } from "@/hooks/use-list-controls";
import { formatDateTime, formatNumber } from "@/lib/utils/format";
import { UNITS } from "@/constants/units";
import { useStockMovements } from "@/features/inventory/hooks";
import type { MovementType, StockMovement } from "@/features/inventory/types";

type BadgeVariant = "success" | "warning" | "destructive" | "secondary" | "info" | "default";

/** Labels/colours per movement type — inbound reads green, outbound red. */
const TYPE_META: Record<MovementType, { label: string; variant: BadgeVariant }> = {
  purchase: { label: "Purchase", variant: "success" },
  sale: { label: "Sale", variant: "info" },
  purchase_return: { label: "Purchase Return", variant: "warning" },
  sale_return: { label: "Sale Return", variant: "success" },
  adjustment_in: { label: "Adjustment In", variant: "success" },
  adjustment_out: { label: "Adjustment Out", variant: "destructive" },
  damage: { label: "Damage", variant: "destructive" },
  transfer_in: { label: "Transfer In", variant: "secondary" },
  transfer_out: { label: "Transfer Out", variant: "secondary" },
};

const columns: DataTableColumn<StockMovement>[] = [
  { id: "date", header: "Date", cell: (m) => <span className="whitespace-nowrap">{formatDateTime(m.date)}</span> },
  {
    id: "product",
    header: "Product",
    cell: (m) => (
      <div className="min-w-0">
        <p className="truncate font-medium text-foreground">{m.product_name}</p>
        <p className="text-xs text-muted-foreground">{m.sku}</p>
      </div>
    ),
  },
  { id: "type", header: "Type", cell: (m) => <Badge variant={TYPE_META[m.type].variant}>{TYPE_META[m.type].label}</Badge> },
  {
    id: "qty",
    header: "Change",
    align: "right",
    cell: (m) => (
      <span className={`font-medium tabular-nums ${m.quantity >= 0 ? "text-success" : "text-destructive"}`}>
        {m.quantity >= 0 ? "+" : ""}
        {formatNumber(m.quantity)} {UNITS[m.unit]?.short}
      </span>
    ),
  },
  {
    id: "balance",
    header: "Balance",
    align: "right",
    cell: (m) => <span className="tabular-nums text-foreground">{formatNumber(m.balance_after)}</span>,
  },
  {
    id: "reference",
    header: "Reference",
    cell: (m) =>
      m.reference ? <code className="rounded bg-muted px-1.5 py-0.5 text-xs">{m.reference}</code> : <span className="text-muted-foreground">—</span>,
  },
  { id: "by", header: "By", cell: (m) => <span className="text-muted-foreground">{m.performed_by}</span> },
];

/** Immutable stock movement history — the inventory audit trail. */
export default function StockMovementsPage() {
  const [type, setType] = useState<MovementType | "all">("all");
  const { search, setSearch, setPage, filters } = useListControls({
    extra: { type: type === "all" ? undefined : type },
  });
  const { data, isLoading, isError, error } = useStockMovements(filters);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Stock Movements & Adjustments"
        description="Every stock change, with its source document and who recorded it."
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search product, SKU, or reference…"
            className="pl-9"
          />
        </div>
        <Select
          value={type}
          onValueChange={(v) => {
            setType(v as MovementType | "all");
            setPage(1);
          }}
        >
          <SelectTrigger className="h-10 w-[190px]">
            <SelectValue placeholder="All movement types" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All movement types</SelectItem>
            {(Object.keys(TYPE_META) as MovementType[]).map((t) => (
              <SelectItem key={t} value={t}>{TYPE_META[t].label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {isError ? (
        <Card className="p-8 text-center text-sm text-destructive">
          {error instanceof Error ? error.message : "Failed to load movements."}
        </Card>
      ) : (
        <div className="space-y-2">
          <DataTable
            columns={columns}
            data={data?.items ?? []}
            loading={isLoading}
            getRowId={(m) => m.id}
            emptyTitle="No stock movements"
            emptyDescription="Purchases, sales, and adjustments will appear here."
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
