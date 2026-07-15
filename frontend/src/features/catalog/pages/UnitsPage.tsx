import { Badge } from "@/components/ui/badge";
import { CrudPage } from "@/components/common/CrudPage";
import type { DataTableColumn } from "@/components/common/DataTable";
import { useListControls } from "@/hooks/use-list-controls";
import { unitHooks } from "@/features/catalog/hooks";
import { UnitFormDialog } from "@/features/catalog/components/UnitFormDialog";
import type { Unit, UnitInput } from "@/features/catalog/types";

const columns: DataTableColumn<Unit>[] = [
  { id: "name", header: "Unit", cell: (u) => <span className="font-medium text-foreground">{u.name}</span> },
  { id: "short", header: "Short code", cell: (u) => <code className="rounded bg-muted px-1.5 py-0.5 text-xs">{u.short_code}</code> },
  {
    id: "weight",
    header: "Type",
    cell: (u) => (
      <Badge variant={u.is_weight ? "info" : "secondary"}>{u.is_weight ? "Weight-based" : "Count-based"}</Badge>
    ),
  },
];

/** Units of measure master data (bag, kg, piece, packet, dozen…). */
export default function UnitsPage() {
  const { search, setSearch, setPage, filters } = useListControls();
  const query = unitHooks.useList(filters);
  const createMutation = unitHooks.useCreate();
  const updateMutation = unitHooks.useUpdate();
  const removeMutation = unitHooks.useRemove();

  return (
    <CrudPage<Unit, UnitInput>
      title="Units"
      description="Configure the units of measure used across your catalog and inventory."
      entityLabel="Unit"
      query={query}
      createMutation={createMutation}
      updateMutation={updateMutation}
      removeMutation={removeMutation}
      columns={columns}
      search={search}
      onSearchChange={setSearch}
      onPageChange={setPage}
      getRowLabel={(u) => u.name}
      renderForm={(props) => <UnitFormDialog {...props} />}
    />
  );
}
