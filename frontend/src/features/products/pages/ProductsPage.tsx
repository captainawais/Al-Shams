import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Eye, Package } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CrudPage } from "@/components/common/CrudPage";
import type { DataTableColumn } from "@/components/common/DataTable";
import { useListControls } from "@/hooks/use-list-controls";
import { formatCurrency, formatNumber } from "@/lib/utils/format";
import { UNITS } from "@/constants/units";
import { paths } from "@/app/router/paths";
import { productHooks } from "@/features/products/hooks";
import { ProductFormDialog } from "@/features/products/components/ProductFormDialog";
import { useSettings } from "@/features/settings/hooks";
import type { Product, ProductInput, StockStatus } from "@/features/products/types";

const DEFAULT_PRICING = { enable_wholesale_pricing: true, enable_vip_pricing: false };

const STATUS_META: Record<StockStatus, { label: string; variant: "success" | "warning" | "destructive" }> = {
  in_stock: { label: "In Stock", variant: "success" },
  low_stock: { label: "Low Stock", variant: "warning" },
  out_of_stock: { label: "Out of Stock", variant: "destructive" },
};

const STATUS_FILTERS: Array<{ label: string; value: StockStatus | "all" }> = [
  { label: "All", value: "all" },
  { label: "In Stock", value: "in_stock" },
  { label: "Low Stock", value: "low_stock" },
  { label: "Out of Stock", value: "out_of_stock" },
];

const columns: DataTableColumn<Product>[] = [
  {
    id: "product",
    header: "Product",
    cell: (p) => (
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Package className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <p className="truncate font-medium text-foreground">{p.name}</p>
          <p className="text-xs text-muted-foreground">{p.sku}</p>
        </div>
      </div>
    ),
  },
  { id: "category", header: "Category", cell: (p) => p.category_name ?? "—" },
  {
    id: "unit",
    header: "Unit",
    cell: (p) => (
      <span>
        {UNITS[p.base_unit]?.label ?? p.base_unit}
        {p.bag_weight_kg ? <span className="text-muted-foreground"> · {p.bag_weight_kg} kg</span> : null}
      </span>
    ),
  },
  {
    id: "retail",
    header: "Retail Price",
    align: "right",
    cell: (p) => <span className="tabular-nums">{formatCurrency(p.retail_price)}</span>,
  },
  {
    id: "stock",
    header: "Stock",
    align: "right",
    cell: (p) => (
      <span className="tabular-nums">
        {formatNumber(p.stock)} {UNITS[p.base_unit]?.short}
      </span>
    ),
  },
  {
    id: "status",
    header: "Status",
    cell: (p) => <Badge variant={STATUS_META[p.status].variant}>{STATUS_META[p.status].label}</Badge>,
  },
];

/** Product catalog with search, status filtering, pagination, and full CRUD. */
export default function ProductsPage() {
  const navigate = useNavigate();
  const [status, setStatus] = useState<StockStatus | "all">("all");
  const { search, setSearch, setPage, filters } = useListControls({
    extra: { status: status === "all" ? undefined : status },
  });

  const query = productHooks.useList(filters);
  const createMutation = productHooks.useCreate();
  const updateMutation = productHooks.useUpdate();
  const removeMutation = productHooks.useRemove();
  const { data: settings } = useSettings();
  const pricing = settings?.pricing ?? DEFAULT_PRICING;

  return (
    <CrudPage<Product, ProductInput>
      title="Products"
      description="Manage your catalog, pricing, and stock levels."
      entityLabel="Product"
      query={query}
      createMutation={createMutation}
      updateMutation={updateMutation}
      removeMutation={removeMutation}
      columns={columns}
      search={search}
      onSearchChange={setSearch}
      onPageChange={setPage}
      searchPlaceholder="Search by name or SKU…"
      getRowLabel={(p) => p.name}
      onRowClick={(p) => navigate(paths.productDetail(p.id))}
      extraRowActions={(p) => [
        { label: "View details", icon: <Eye />, onClick: () => navigate(paths.productDetail(p.id)) },
      ]}
      toolbarExtra={
        <div className="flex flex-wrap gap-1">
          {STATUS_FILTERS.map((filter) => (
            <Button
              key={filter.value}
              variant={status === filter.value ? "default" : "outline"}
              size="sm"
              onClick={() => {
                setStatus(filter.value);
                setPage(1);
              }}
            >
              {filter.label}
            </Button>
          ))}
        </div>
      }
      renderForm={(props) => <ProductFormDialog {...props} pricing={pricing} />}
      newShortcutId="inventory.newProduct"
    />
  );
}
