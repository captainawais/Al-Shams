import { Badge } from "@/components/ui/badge";
import { CrudPage } from "@/components/common/CrudPage";
import type { DataTableColumn } from "@/components/common/DataTable";
import { useListControls } from "@/hooks/use-list-controls";
import { formatDate, formatNumber } from "@/lib/utils/format";
import { brandHooks } from "@/features/catalog/hooks";
import { NameDescriptionFormDialog } from "@/features/catalog/components/NameDescriptionFormDialog";
import type { Brand, BrandInput } from "@/features/catalog/types";

const columns: DataTableColumn<Brand>[] = [
  {
    id: "name",
    header: "Brand",
    cell: (b) => (
      <div>
        <p className="font-medium text-foreground">{b.name}</p>
        {b.description && <p className="text-xs text-muted-foreground">{b.description}</p>}
      </div>
    ),
  },
  {
    id: "products",
    header: "Products",
    align: "right",
    cell: (b) => <Badge variant="secondary">{formatNumber(b.product_count)}</Badge>,
  },
  { id: "created", header: "Created", cell: (b) => formatDate(b.created_at) },
];

/** Product brands / manufacturers master data. */
export default function BrandsPage() {
  const { search, setSearch, setPage, filters } = useListControls();
  const query = brandHooks.useList(filters);
  const createMutation = brandHooks.useCreate();
  const updateMutation = brandHooks.useUpdate();
  const removeMutation = brandHooks.useRemove();

  return (
    <CrudPage<Brand, BrandInput>
      title="Brands"
      description="Manage the brands and manufacturers you stock."
      entityLabel="Brand"
      query={query}
      createMutation={createMutation}
      updateMutation={updateMutation}
      removeMutation={removeMutation}
      columns={columns}
      search={search}
      onSearchChange={setSearch}
      onPageChange={setPage}
      getRowLabel={(b) => b.name}
      renderForm={(props) => <NameDescriptionFormDialog {...props} entityLabel="Brand" />}
    />
  );
}
