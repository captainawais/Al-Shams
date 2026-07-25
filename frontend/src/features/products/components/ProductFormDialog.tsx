import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { applyApiErrorsToForm } from "@/lib/api/form-errors";
import { emptyToNull } from "@/lib/utils/validation";
import { UNIT_OPTIONS, UNIT_TYPES, type UnitType } from "@/constants/units";
import { isWeightBased } from "@/lib/inventory/stock-engine";
import { useListControls } from "@/hooks/use-list-controls";
import { brandHooks, categoryHooks } from "@/features/catalog/hooks";
import { supplierHooks } from "@/features/suppliers/hooks";
import { buildProductSchema, type ProductFormValues } from "@/features/products/schemas";
import { ProductUnitConversionsPanel } from "@/features/products/components/ProductUnitConversionsPanel";
import type { CrudFormProps } from "@/components/common/CrudPage";
import type { Product, ProductInput } from "@/features/products/types";
import type { PricingConfiguration } from "@/features/settings/types";

/**
 * Create/edit dialog for a product. Categories and brands are loaded from their
 * own services so the pickers always reflect live master data. The bag-weight
 * field appears only for bag-tracked goods, where it drives the backend's
 * bag ↔ kilogram conversion. Wholesale/VIP price fields only appear when the
 * business has enabled that tier (Settings → Pricing).
 */
export function ProductFormDialog({
  open,
  onOpenChange,
  mode,
  initial,
  onSubmit,
  pricing,
}: CrudFormProps<Product, ProductInput> & { pricing: PricingConfiguration }) {
  // Master data for the pickers (a single page is plenty for these lists).
  const { filters: categoryFilters } = useListControls({ pageSize: 100 });
  const { filters: brandFilters } = useListControls({ pageSize: 100 });
  const { filters: supplierFilters } = useListControls({ pageSize: 100 });
  const categories = categoryHooks.useList(categoryFilters);
  const brands = brandHooks.useList(brandFilters);
  const suppliers = supplierHooks.useList(supplierFilters);

  const form = useForm<ProductFormValues>({
    resolver: zodResolver(buildProductSchema(pricing)),
    defaultValues: {
      sku: initial?.sku ?? "",
      name: initial?.name ?? "",
      name_ur: initial?.name_ur ?? "",
      aliases: initial?.aliases?.join(", ") ?? "",
      barcode: initial?.barcode ?? "",
      category_id: initial?.category_id != null ? String(initial.category_id) : "",
      brand_id: initial?.brand_id != null ? String(initial.brand_id) : "",
      supplier_id: initial?.supplier_id != null ? String(initial.supplier_id) : "",
      base_unit: initial?.base_unit ?? UNIT_TYPES.PIECE,
      bag_weight_kg: initial?.bag_weight_kg ?? undefined,
      purchase_price: initial?.purchase_price ?? 0,
      wholesale_price: initial?.wholesale_price ?? 0,
      retail_price: initial?.retail_price ?? 0,
      vip_price: initial?.vip_price ?? 0,
      dealer_price: initial?.dealer_price ?? 0,
      min_stock: initial?.min_stock ?? 0,
      max_stock: initial?.max_stock ?? undefined,
      reorder_level: initial?.reorder_level ?? undefined,
      opening_stock: 0,
      description: initial?.description ?? "",
      expiry_date: initial?.expiry_date ?? "",
      batch_number: initial?.batch_number ?? "",
    },
  });

  const baseUnit = form.watch("base_unit");
  const isBagTracked = baseUnit === UNIT_TYPES.BAG;

  const submit = async (values: ProductFormValues) => {
    try {
      await onSubmit({
        sku: values.sku?.trim() || undefined,
        name: values.name.trim(),
        name_ur: values.name_ur?.trim() ?? "",
        aliases: values.aliases
          ? values.aliases.split(",").map((a) => a.trim()).filter(Boolean)
          : [],
        barcode: emptyToNull(values.barcode),
        category_id: values.category_id ? Number(values.category_id) : null,
        brand_id: values.brand_id ? Number(values.brand_id) : null,
        supplier_id: values.supplier_id ? Number(values.supplier_id) : null,
        base_unit: values.base_unit as UnitType,
        bag_weight_kg: isBagTracked ? (values.bag_weight_kg ?? null) : null,
        purchase_price: values.purchase_price,
        wholesale_price: values.wholesale_price,
        retail_price: values.retail_price,
        vip_price: values.vip_price,
        dealer_price: values.dealer_price,
        min_stock: values.min_stock,
        max_stock: values.max_stock ?? null,
        reorder_level: values.reorder_level ?? null,
        ...(mode === "create" ? { opening_stock: values.opening_stock ?? 0 } : {}),
        description: emptyToNull(values.description),
        expiry_date: emptyToNull(values.expiry_date),
        batch_number: emptyToNull(values.batch_number),
      });
    } catch (error) {
      applyApiErrorsToForm(error, form.setError, [
        "sku", "name", "name_ur", "aliases", "barcode", "category_id", "brand_id", "supplier_id",
        "base_unit", "bag_weight_kg", "purchase_price", "wholesale_price", "retail_price", "vip_price",
        "dealer_price", "min_stock", "max_stock", "reorder_level", "opening_stock",
        "description", "expiry_date", "batch_number",
      ]);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{mode === "create" ? "New Product" : "Edit Product"}</DialogTitle>
          <DialogDescription>
            {mode === "create"
              ? "Add a product to your catalog. Stock is added later via purchases or adjustments."
              : "Update this product's details and pricing."}
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(submit)} className="space-y-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem className="sm:col-span-2">
                    <FormLabel>Product name</FormLabel>
                    <FormControl><Input placeholder="Sona Basmati Rice" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="sku"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>SKU</FormLabel>
                    <FormControl><Input placeholder="Auto-generated if left blank" {...field} /></FormControl>
                    <FormDescription>Leave blank to auto-generate a unique code.</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="name_ur"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Urdu name</FormLabel>
                    <FormControl><Input dir="rtl" placeholder="سونا باسمتی چاول" {...field} /></FormControl>
                    <FormDescription>Shown when the UI language is Urdu.</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="aliases"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Search aliases</FormLabel>
                    <FormControl><Input placeholder="chawal, basmati chawal" {...field} /></FormControl>
                    <FormDescription>Comma-separated alternate spellings so search finds this product regardless of script.</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="category_id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Category</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder={categories.isLoading ? "Loading…" : "Select a category"} />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {categories.data?.items.map((c) => (
                          <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="brand_id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Brand</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder={brands.isLoading ? "Loading…" : "Select a brand (optional)"} />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {brands.data?.items.map((b) => (
                          <SelectItem key={b.id} value={String(b.id)}>{b.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="barcode"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Barcode</FormLabel>
                    <FormControl><Input placeholder="Optional — scanned EAN/UPC" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="supplier_id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Default supplier</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder={suppliers.isLoading ? "Loading…" : "Select a supplier (optional)"} />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {suppliers.data?.items.map((s) => (
                          <SelectItem key={s.id} value={String(s.id)}>{s.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormDescription>Used for reordering — not enforced on purchases.</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <Separator />

            {/* Units — bag weight unlocks bag <-> kg selling */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <FormField
                control={form.control}
                name="base_unit"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Base unit</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {UNIT_OPTIONS.map((o) => (
                          <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormDescription>How stock is tracked.</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              {isBagTracked && (
                <FormField
                  control={form.control}
                  name="bag_weight_kg"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Bag weight (kg)</FormLabel>
                      <FormControl>
                        <Input type="number" min={0} step="any" placeholder="40" {...field} value={field.value ?? ""} />
                      </FormControl>
                      <FormDescription>Enables selling loose by kg.</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}
              <FormField
                control={form.control}
                name="min_stock"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Minimum stock</FormLabel>
                    <FormControl><Input type="number" min={0} step="any" {...field} /></FormControl>
                    <FormDescription>Triggers low-stock alerts.</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="max_stock"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Maximum stock</FormLabel>
                    <FormControl>
                      <Input type="number" min={0} step="any" placeholder="Optional" {...field} value={field.value ?? ""} />
                    </FormControl>
                    <FormDescription>Optional upper stocking target.</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="reorder_level"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Reorder level</FormLabel>
                    <FormControl>
                      <Input type="number" min={0} step="any" placeholder="Optional" {...field} value={field.value ?? ""} />
                    </FormControl>
                    <FormDescription>Distinct from minimum stock — optional.</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              {mode === "create" ? (
                <FormField
                  control={form.control}
                  name="opening_stock"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Opening stock</FormLabel>
                      <FormControl>
                        <Input type="number" min={0} step="any" {...field} value={field.value ?? 0} />
                      </FormControl>
                      <FormDescription>Quantity currently in stock, if any.</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              ) : (
                <div className="space-y-2">
                  <p className="text-sm font-medium leading-none">Opening stock</p>
                  <p className="rounded-md border border-dashed px-3 py-2 text-sm text-muted-foreground">
                    This product already has inventory transactions. Please use Stock Adjustment to
                    increase or decrease stock.
                  </p>
                </div>
              )}
            </div>

            <Separator />

            {/* Pricing — only the tiers enabled in Settings → Pricing appear here */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <FormField
                control={form.control}
                name="purchase_price"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Purchase price</FormLabel>
                    <FormControl><Input type="number" min={0} step="any" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="dealer_price"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Dealer price</FormLabel>
                    <FormControl><Input type="number" min={0} step="any" {...field} /></FormControl>
                    <FormDescription>Reference cost only — not used in POS pricing.</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="retail_price"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Retail price</FormLabel>
                    <FormControl><Input type="number" min={0} step="any" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              {pricing.enable_wholesale_pricing && (
                <FormField
                  control={form.control}
                  name="wholesale_price"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Wholesale price</FormLabel>
                      <FormControl><Input type="number" min={0} step="any" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}
              {pricing.enable_vip_pricing && (
                <FormField
                  control={form.control}
                  name="vip_price"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>VIP price</FormLabel>
                      <FormControl><Input type="number" min={0} step="any" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}
            </div>

            {mode === "edit" && initial &&
              !isWeightBased({ baseUnit: baseUnit as UnitType, bagWeightKg: initial.bag_weight_kg }) && (
              <ProductUnitConversionsPanel productId={initial.id} />
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="expiry_date"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Expiry date</FormLabel>
                    <FormControl><Input type="date" {...field} /></FormControl>
                    <FormDescription>Optional — for perishable or pharmacy-style inventory.</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="batch_number"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Batch / lot number</FormLabel>
                    <FormControl><Input placeholder="Optional" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Description</FormLabel>
                  <FormControl><Textarea rows={2} placeholder="Optional product notes…" {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
              <Button type="submit" loading={form.formState.isSubmitting}>
                {mode === "create" ? "Create product" : "Save changes"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
