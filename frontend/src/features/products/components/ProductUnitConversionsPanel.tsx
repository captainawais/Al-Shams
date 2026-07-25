import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useCreateProductUnitConversion,
  useProductUnitConversions,
  useRemoveProductUnitConversion,
} from "@/features/products/unit-conversions.hooks";
import type { ID } from "@/types/common";

/**
 * Optional alternate selling units for a counted product — e.g. "1 Carton =
 * 24" on a piece-tracked product. Only shown for counted (non-weight)
 * products, which already have their own bag↔kg conversion via bag weight.
 *
 * This is deliberately a separate, self-contained panel (its own CRUD calls,
 * not part of the product form's save action) rather than a dynamic
 * react-hook-form array — a conversion row is its own record with its own
 * lifecycle, the same way Stock Adjustment is a separate action from editing
 * a product rather than a field on its form.
 */
export function ProductUnitConversionsPanel({ productId }: { productId: ID }) {
  const [label, setLabel] = useState("");
  const [ratio, setRatio] = useState("");

  const { data, isLoading } = useProductUnitConversions({ product: productId });
  const createMutation = useCreateProductUnitConversion();
  const removeMutation = useRemoveProductUnitConversion();

  const conversions = data?.items ?? [];

  const handleAdd = async () => {
    if (!label.trim() || !ratio || Number(ratio) <= 0) return;
    await createMutation.mutateAsync({
      product_id: productId,
      alternate_unit_label: label.trim(),
      conversion_ratio: Number(ratio),
    });
    setLabel("");
    setRatio("");
  };

  return (
    <div className="space-y-3 rounded-lg border border-dashed p-3">
      <div>
        <Label className="text-sm font-medium">Alternate selling units</Label>
        <p className="text-xs text-muted-foreground">
          Optional — e.g. "Carton = 24" lets POS/purchases sell in cartons while stock stays tracked
          in the base unit.
        </p>
      </div>

      {isLoading ? (
        <Skeleton className="h-8 w-full" />
      ) : (
        conversions.length > 0 && (
          <ul className="space-y-1.5">
            {conversions.map((c) => (
              <li key={c.id} className="flex items-center justify-between rounded-md bg-muted/40 px-2.5 py-1.5 text-sm">
                <span>
                  1 <span className="font-medium text-foreground">{c.alternate_unit_label}</span> = {c.conversion_ratio}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6"
                  disabled={removeMutation.isPending}
                  onClick={() => removeMutation.mutate(c.id)}
                  aria-label={`Remove ${c.alternate_unit_label}`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </li>
            ))}
          </ul>
        )
      )}

      <div className="flex items-end gap-2">
        <div className="flex-1 space-y-1">
          <Label className="text-xs font-normal">Label</Label>
          <Input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Carton" className="h-8" />
        </div>
        <div className="w-24 space-y-1">
          <Label className="text-xs font-normal">Ratio</Label>
          <Input
            type="number"
            min={0}
            step="any"
            value={ratio}
            onChange={(e) => setRatio(e.target.value)}
            placeholder="24"
            className="h-8"
          />
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleAdd}
          loading={createMutation.isPending}
          disabled={!label.trim() || !ratio}
        >
          <Plus className="h-3.5 w-3.5" /> Add
        </Button>
      </div>
    </div>
  );
}
