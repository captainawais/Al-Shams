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
import { useListControls } from "@/hooks/use-list-controls";
import { brandHooks, categoryHooks } from "@/features/catalog/hooks";
import { productSchema, type ProductFormValues } from "@/features/products/schemas";
import type { CrudFormProps } from "@/components/common/CrudPage";
import type { Product, ProductInput } from "@/features/products/types";

/**
 * Create/edit dialog for a product. Categories and brands are loaded from their
 * own services so the pickers always reflect live master data. The bag-weight
 * field appears only for bag-tracked goods, where it drives the backend's
 * bag ↔ kilogram conversion.
 */
export function ProductFormDialog({ open, onOpenChange, mode, initial, onSubmit }: CrudFormProps<Product, ProductInput>) {
  // Master data for the pickers (a single page is plenty for these lists).
  const { filters: categoryFilters } = useListControls({ pageSize: 100 });
  const { filters: brandFilters } = useListControls({ pageSize: 100 });
  const categories = categoryHooks.useList(categoryFilters);
  const brands = brandHooks.useList(brandFilters);

  const form = useForm<ProductFormValues>({
    resolver: zodResolver(productSchema),
    defaultValues: {
      sku: initial?.sku ?? "",
      name: initial?.name ?? "",
      name_ur: initial?.name_ur ?? "",
      aliases: initial?.aliases?.join(", ") ?? "",
      category_id: initial?.category_id != null ? String(initial.category_id) : "",
      brand_id: initial?.brand_id != null ? String(initial.brand_id) : "",
      base_unit: initial?.base_unit ?? UNIT_TYPES.PIECE,
      bag_weight_kg: initial?.bag_weight_kg ?? undefined,
      purchase_price: initial?.purchase_price ?? 0,
      wholesale_price: initial?.wholesale_price ?? 0,
      retail_price: initial?.retail_price ?? 0,
      min_stock: initial?.min_stock ?? 0,
      description: initial?.description ?? "",
    },
  });

  const baseUnit = form.watch("base_unit");
  const isBagTracked = baseUnit === UNIT_TYPES.BAG;

  const submit = async (values: ProductFormValues) => {
    try {
      await onSubmit({
        sku: values.sku.trim(),
        name: values.name.trim(),
        name_ur: values.name_ur?.trim() ?? "",
        aliases: values.aliases
          ? values.aliases.split(",").map((a) => a.trim()).filter(Boolean)
          : [],
        category_id: values.category_id ? Number(values.category_id) : null,
        brand_id: values.brand_id ? Number(values.brand_id) : null,
        base_unit: values.base_unit as UnitType,
        bag_weight_kg: isBagTracked ? (values.bag_weight_kg ?? null) : null,
        purchase_price: values.purchase_price,
        wholesale_price: values.wholesale_price,
        retail_price: values.retail_price,
        min_stock: values.min_stock,
        description: emptyToNull(values.description),
      });
    } catch (error) {
      applyApiErrorsToForm(error, form.setError, [
        "sku", "name", "name_ur", "aliases", "category_id", "brand_id", "base_unit", "bag_weight_kg",
        "purchase_price", "wholesale_price", "retail_price", "min_stock", "description",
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
                    <FormControl><Input placeholder="RICE-001" {...field} /></FormControl>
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
            </div>

            <Separator />

            {/* Pricing */}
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
                name="wholesale_price"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Wholesale price</FormLabel>
                    <FormControl><Input type="number" min={0} step="any" {...field} /></FormControl>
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
