import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Package, Pencil, TrendingUp, Warehouse } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { StatCard } from "@/components/common/StatCard";
import { FullScreenLoader } from "@/components/common/FullScreenLoader";
import { InfoField } from "@/components/common/InfoField";
import { DataTable, type DataTableColumn } from "@/components/common/DataTable";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatCurrency, formatDateTime, formatNumber } from "@/lib/utils/format";
import { UNITS } from "@/constants/units";
import { paths } from "@/app/router/paths";
import { productHooks } from "@/features/products/hooks";
import { ProductFormDialog } from "@/features/products/components/ProductFormDialog";
import { useStockMovements } from "@/features/inventory/hooks";
import { useSettings } from "@/features/settings/hooks";
import type { ProductInput, StockStatus } from "@/features/products/types";
import type { MovementType, StockMovement } from "@/features/inventory/types";

const DEFAULT_PRICING = { enable_wholesale_pricing: true, enable_vip_pricing: false };

const STATUS_META: Record<StockStatus, { label: string; variant: "success" | "warning" | "destructive" }> = {
  in_stock: { label: "In Stock", variant: "success" },
  low_stock: { label: "Low Stock", variant: "warning" },
  out_of_stock: { label: "Out of Stock", variant: "destructive" },
};

const MOVEMENT_LABELS: Record<MovementType, string> = {
  purchase: "Purchase",
  sale: "Sale",
  purchase_return: "Purchase Return",
  sale_return: "Sale Return",
  adjustment_in: "Adjustment In",
  adjustment_out: "Adjustment Out",
  damage: "Damage",
  transfer_in: "Transfer In",
  transfer_out: "Transfer Out",
};

/**
 * Full product record: pricing, margins, stock position, and the movement
 * history that explains how the current quantity came to be.
 */
export default function ProductDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);

  const { data: product, isLoading, isError, error } = productHooks.useDetail(id);
  const updateMutation = productHooks.useUpdate();
  // Movement history for this product only — the inventory audit trail.
  const movements = useStockMovements({ page: 1, pageSize: 20, product_id: id });
  const { data: settings } = useSettings();
  const pricing = settings?.pricing ?? DEFAULT_PRICING;

  if (isLoading) return <FullScreenLoader label="Loading product…" />;

  if (isError || !product) {
    return (
      <Card className="p-10 text-center">
        <p className="text-sm text-destructive">
          {error instanceof Error ? error.message : "This product could not be found."}
        </p>
        <Button variant="outline" className="mt-4" onClick={() => navigate(paths.products)}>
          Back to products
        </Button>
      </Card>
    );
  }

  const unitShort = UNITS[product.base_unit]?.short ?? "";
  const stockValue = product.stock * product.purchase_price;
  // Margin is derived here rather than stored, so it can never disagree with price.
  const retailMargin =
    product.purchase_price > 0
      ? ((product.retail_price - product.purchase_price) / product.purchase_price) * 100
      : 0;

  const handleUpdate = async (values: ProductInput) => {
    await updateMutation.mutateAsync({ id: product.id, input: values });
    setEditing(false);
  };

  const movementColumns: DataTableColumn<StockMovement>[] = [
    { id: "date", header: "Date", cell: (m) => <span className="whitespace-nowrap">{formatDateTime(m.date)}</span> },
    { id: "type", header: "Type", cell: (m) => <Badge variant="secondary">{MOVEMENT_LABELS[m.type]}</Badge> },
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
      header: "Balance after",
      align: "right",
      cell: (m) => <span className="tabular-nums">{formatNumber(m.balance_after)}</span>,
    },
    {
      id: "ref",
      header: "Reference",
      cell: (m) =>
        m.reference ? (
          <code className="rounded bg-muted px-1.5 py-0.5 text-xs">{m.reference}</code>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
    { id: "by", header: "By", cell: (m) => <span className="text-muted-foreground">{m.performed_by}</span> },
  ];

  return (
    <div className="space-y-6">
      <Button variant="ghost" size="sm" asChild className="-ml-2 w-fit text-muted-foreground">
        <Link to={paths.products}>
          <ArrowLeft className="h-4 w-4" /> Back to products
        </Link>
      </Button>

      <PageHeader
        eyebrow={
          <div className="flex flex-wrap items-center gap-2">
            <code className="rounded bg-muted px-1.5 py-0.5 text-xs">{product.sku}</code>
            <Badge variant={STATUS_META[product.status].variant}>{STATUS_META[product.status].label}</Badge>
            {product.category_name && <Badge variant="outline">{product.category_name}</Badge>}
          </div>
        }
        title={product.name}
        description={product.brand_name ? `Brand: ${product.brand_name}` : "Unbranded product"}
        actions={
          <Button onClick={() => setEditing(true)}>
            <Pencil className="h-4 w-4" /> Edit
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="On hand"
          value={`${formatNumber(product.stock)} ${unitShort}`}
          icon={Warehouse}
          accent={product.status === "out_of_stock" ? "destructive" : product.status === "low_stock" ? "warning" : "success"}
        />
        <StatCard label="Stock value (at cost)" value={formatCurrency(stockValue)} icon={Package} accent="primary" />
        <StatCard label="Retail price" value={formatCurrency(product.retail_price)} icon={TrendingUp} accent="info" />
        <StatCard
          label="Retail margin"
          value={`${retailMargin.toFixed(1)}%`}
          icon={TrendingUp}
          accent={retailMargin > 0 ? "success" : "destructive"}
        />
      </div>

      <Tabs defaultValue="details">
        <TabsList>
          <TabsTrigger value="details">Details</TabsTrigger>
          <TabsTrigger value="history">Stock history</TabsTrigger>
        </TabsList>

        <TabsContent value="details">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Pricing</CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-2 gap-4">
                <InfoField label="Purchase price" value={<span className="tabular-nums">{formatCurrency(product.purchase_price)}</span>} />
                <InfoField label="Wholesale price" value={<span className="tabular-nums">{formatCurrency(product.wholesale_price)}</span>} />
                <InfoField label="Retail price" value={<span className="tabular-nums">{formatCurrency(product.retail_price)}</span>} />
                <InfoField label="Retail margin" value={`${retailMargin.toFixed(1)}%`} />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Units &amp; stock</CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-2 gap-4">
                <InfoField label="Base unit" value={UNITS[product.base_unit]?.label ?? product.base_unit} />
                <InfoField
                  label="Bag weight"
                  value={product.bag_weight_kg ? `${product.bag_weight_kg} kg` : null}
                />
                <InfoField label="On hand" value={`${formatNumber(product.stock)} ${unitShort}`} />
                <InfoField label="Minimum stock" value={`${formatNumber(product.min_stock)} ${unitShort}`} />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Classification</CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-2 gap-4">
                <InfoField label="SKU" value={<code className="rounded bg-muted px-1.5 py-0.5 text-xs">{product.sku}</code>} />
                <InfoField label="Category" value={product.category_name} />
                <InfoField label="Brand" value={product.brand_name} />
                <InfoField label="Status" value={<Badge variant={STATUS_META[product.status].variant}>{STATUS_META[product.status].label}</Badge>} />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Description</CardTitle>
              </CardHeader>
              <CardContent>
                {product.description ? (
                  <p className="whitespace-pre-wrap text-sm text-foreground">{product.description}</p>
                ) : (
                  <p className="text-sm text-muted-foreground">No description recorded for this product.</p>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="history" className="space-y-2">
          <p className="text-sm text-muted-foreground">
            Every movement that changed this product's stock, newest first.
          </p>
          <DataTable
            columns={movementColumns}
            data={movements.data?.items ?? []}
            loading={movements.isLoading}
            getRowId={(m) => m.id}
            emptyTitle="No stock movements"
            emptyDescription="Purchases, sales, and adjustments for this product will appear here."
          />
        </TabsContent>
      </Tabs>

      {editing && (
        <ProductFormDialog
          open={editing}
          onOpenChange={setEditing}
          mode="edit"
          initial={product}
          onSubmit={handleUpdate}
          pricing={pricing}
        />
      )}
    </div>
  );
}
