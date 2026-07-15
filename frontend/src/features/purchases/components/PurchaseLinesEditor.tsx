import { Plus, Trash2 } from "lucide-react";
import { useFieldArray, type Control, type UseFormReturn } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormControl, FormField, FormItem, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { formatCurrency } from "@/lib/utils/format";
import { UNITS, UNIT_TYPES, type UnitType } from "@/constants/units";
import type { Product } from "@/features/products/types";
import type { PurchaseFormValues } from "../schemas";

interface PurchaseLinesEditorProps {
  form: UseFormReturn<PurchaseFormValues>;
  control: Control<PurchaseFormValues>;
  products: Product[];
  productsLoading: boolean;
}

/**
 * Dynamic line editor for a purchase.
 *
 * Selecting a product pre-fills its unit and last purchase price, which is what
 * a storekeeper expects when entering a supplier bill. Bag-tracked goods can be
 * received either as bags or loose kilograms.
 */
export function PurchaseLinesEditor({ form, control, products, productsLoading }: PurchaseLinesEditorProps) {
  const { fields, append, remove } = useFieldArray({ control, name: "lines" });
  const lines = form.watch("lines");

  const productById = (id: string) => products.find((p) => String(p.id) === id);

  /** Pre-fill unit + cost from the chosen product to save keystrokes. */
  const handleProductChange = (index: number, productId: string) => {
    const product = productById(productId);
    form.setValue(`lines.${index}.product_id`, productId);
    if (product) {
      form.setValue(`lines.${index}.unit`, product.base_unit);
      form.setValue(`lines.${index}.unit_price`, product.purchase_price);
    }
  };

  const unitOptionsFor = (productId: string): UnitType[] => {
    const product = productById(productId);
    if (!product) return [UNIT_TYPES.PIECE];
    const supportsKg = product.base_unit === UNIT_TYPES.BAG && (product.bag_weight_kg ?? 0) > 0;
    return supportsKg ? [UNIT_TYPES.BAG, UNIT_TYPES.KILOGRAM] : [product.base_unit];
  };

  const lineTotal = (index: number) => {
    const line = lines?.[index];
    if (!line) return 0;
    return Math.max(0, Number(line.quantity || 0) * Number(line.unit_price || 0) - Number(line.discount || 0));
  };

  return (
    <Card>
      <CardContent className="space-y-3 p-4">
        {/* Column headers (desktop only) */}
        <div className="hidden gap-2 px-1 text-xs font-medium uppercase tracking-wide text-muted-foreground lg:grid lg:grid-cols-[1fr_110px_100px_120px_110px_100px_40px]">
          <span>Product</span>
          <span>Unit</span>
          <span className="text-right">Qty</span>
          <span className="text-right">Cost</span>
          <span className="text-right">Discount</span>
          <span className="text-right">Total</span>
          <span />
        </div>

        {fields.map((field, index) => (
          <div
            key={field.id}
            className="grid grid-cols-2 items-start gap-2 rounded-lg border border-border p-2 lg:grid-cols-[1fr_110px_100px_120px_110px_100px_40px] lg:border-0 lg:p-0"
          >
            <FormField
              control={control}
              name={`lines.${index}.product_id`}
              render={({ field: f }) => (
                <FormItem className="col-span-2 lg:col-span-1">
                  <Select value={f.value} onValueChange={(v) => handleProductChange(index, v)}>
                    <FormControl>
                      <SelectTrigger className="h-9">
                        <SelectValue placeholder={productsLoading ? "Loading…" : "Select product"} />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {products.map((p) => (
                        <SelectItem key={p.id} value={String(p.id)}>
                          {p.name} · {p.sku}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={control}
              name={`lines.${index}.unit`}
              render={({ field: f }) => {
                const options = unitOptionsFor(lines?.[index]?.product_id ?? "");
                return (
                  <FormItem>
                    <Select value={f.value} onValueChange={f.onChange} disabled={options.length === 1}>
                      <FormControl>
                        <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {options.map((u) => (
                          <SelectItem key={u} value={u}>{UNITS[u].label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                );
              }}
            />

            <FormField
              control={control}
              name={`lines.${index}.quantity`}
              render={({ field: f }) => (
                <FormItem>
                  <FormControl>
                    <Input type="number" min={0} step="any" className="h-9 text-right tabular-nums" {...f} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={control}
              name={`lines.${index}.unit_price`}
              render={({ field: f }) => (
                <FormItem>
                  <FormControl>
                    <Input type="number" min={0} step="any" className="h-9 text-right tabular-nums" {...f} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={control}
              name={`lines.${index}.discount`}
              render={({ field: f }) => (
                <FormItem>
                  <FormControl>
                    <Input type="number" min={0} step="any" className="h-9 text-right tabular-nums" {...f} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="flex h-9 items-center justify-end px-1 text-sm font-medium tabular-nums text-foreground">
              {formatCurrency(lineTotal(index))}
            </div>

            <div className="flex h-9 items-center justify-end">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-muted-foreground hover:text-destructive"
                onClick={() => remove(index)}
                disabled={fields.length === 1}
                aria-label="Remove line"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          </div>
        ))}

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => append({ product_id: "", unit: UNIT_TYPES.PIECE, quantity: 1, unit_price: 0, discount: 0 })}
        >
          <Plus className="h-4 w-4" /> Add item
        </Button>

        {form.formState.errors.lines?.root && (
          <p className="text-xs font-medium text-destructive">{form.formState.errors.lines.root.message}</p>
        )}
      </CardContent>
    </Card>
  );
}
