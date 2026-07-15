import { Badge } from "@/components/ui/badge";
import { CrudPage } from "@/components/common/CrudPage";
import type { DataTableColumn } from "@/components/common/DataTable";
import { useListControls } from "@/hooks/use-list-controls";
import { formatCurrency, formatNumber } from "@/lib/utils/format";
import { warehouseHooks } from "@/features/inventory/hooks";
import { WarehouseFormDialog } from "@/features/inventory/components/WarehouseFormDialog";
import type { Warehouse, WarehouseInput } from "@/features/inventory/types";

const columns: DataTableColumn<Warehouse>[] = [
  {
    id: "name",
    header: "Warehouse",
    cell: (w) => (
      <div className="flex items-center gap-2">
        <div>
          <p className="font-medium text-foreground">{w.name}</p>
          <p className="text-xs text-muted-foreground">{w.address ?? "—"}</p>
        </div>
        {w.is_default && <Badge variant="default">Default</Badge>}
      </div>
    ),
  },
  { id: "code", header: "Code", cell: (w) => <code className="rounded bg-muted px-1.5 py-0.5 text-xs">{w.code}</code> },
  { id: "city", header: "City", cell: (w) => w.city ?? "—" },
  {
    id: "products",
    header: "Products",
    align: "right",
    cell: (w) => <span className="tabular-nums">{formatNumber(w.product_count)}</span>,
  },
  {
    id: "value",
    header: "Stock value",
    align: "right",
    cell: (w) => <span className="tabular-nums">{formatCurrency(w.stock_value)}</span>,
  },
];

/** Warehouses / storage locations master data. */
export default function WarehousesPage() {
  const { search, setSearch, setPage, filters } = useListControls();
  const query = warehouseHooks.useList(filters);
  const createMutation = warehouseHooks.useCreate();
  const updateMutation = warehouseHooks.useUpdate();
  const removeMutation = warehouseHooks.useRemove();

  return (
    <CrudPage<Warehouse, WarehouseInput>
      title="Warehouses"
      description="Storage locations where your stock is held."
      entityLabel="Warehouse"
      query={query}
      createMutation={createMutation}
      updateMutation={updateMutation}
      removeMutation={removeMutation}
      columns={columns}
      search={search}
      onSearchChange={setSearch}
      onPageChange={setPage}
      getRowLabel={(w) => w.name}
      renderForm={(props) => <WarehouseFormDialog {...props} />}
    />
  );
}
