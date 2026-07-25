import { Badge } from "@/components/ui/badge";
import { CrudPage } from "@/components/common/CrudPage";
import type { DataTableColumn } from "@/components/common/DataTable";
import { useListControls } from "@/hooks/use-list-controls";
import { formatDate, formatNumber } from "@/lib/utils/format";
import { categoryHooks } from "@/features/catalog/hooks";
import { NameDescriptionFormDialog } from "@/features/catalog/components/NameDescriptionFormDialog";
import type { Category, CategoryInput } from "@/features/catalog/types";

const columns: DataTableColumn<Category>[] = [
  {
    id: "name",
    header: "Category",
    cell: (c) => (
      <div>
        <p className="font-medium text-foreground">{c.name}</p>
        {c.description && <p className="text-xs text-muted-foreground">{c.description}</p>}
      </div>
    ),
  },
  {
    id: "parent",
    header: "Parent",
    cell: (c) => c.parent_name ?? <span className="text-muted-foreground">—</span>,
  },
  {
    id: "products",
    header: "Products",
    align: "right",
    cell: (c) => <Badge variant="secondary">{formatNumber(c.product_count)}</Badge>,
  },
  { id: "created", header: "Created", cell: (c) => formatDate(c.created_at) },
];

/** Product categories master data. */
export default function CategoriesPage() {
  const { search, setSearch, setPage, filters } = useListControls();
  const query = categoryHooks.useList(filters);
  const createMutation = categoryHooks.useCreate();
  const updateMutation = categoryHooks.useUpdate();
  const removeMutation = categoryHooks.useRemove();

  // A separate, larger fetch just for the parent picker — the main list is
  // paginated/searched for display, but a parent dropdown needs the full set.
  const { filters: parentFilters } = useListControls({ pageSize: 200 });
  const parentQuery = categoryHooks.useList(parentFilters);

  return (
    <CrudPage<Category, CategoryInput>
      title="Categories"
      description="Organise your products into categories for reporting and quick filtering."
      entityLabel="Category"
      query={query}
      createMutation={createMutation}
      updateMutation={updateMutation}
      removeMutation={removeMutation}
      columns={columns}
      search={search}
      onSearchChange={setSearch}
      onPageChange={setPage}
      getRowLabel={(c) => c.name}
      renderForm={(props) => (
        <NameDescriptionFormDialog
          {...props}
          entityLabel="Category"
          parentOptions={(parentQuery.data?.items ?? [])
            .filter((c) => c.id !== props.initial?.id)
            .map((c) => ({ id: c.id, name: c.name }))}
        />
      )}
    />
  );
}
