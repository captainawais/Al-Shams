import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { applyApiErrorsToForm } from "@/lib/api/form-errors";
import { emptyToNull } from "@/lib/utils/validation";
import { UNITS, UNIT_TYPES, type UnitType } from "@/constants/units";
import { formatNumber } from "@/lib/utils/format";
import { useCreateAdjustment } from "@/features/inventory/hooks";
import type { AdjustmentReason, StockItem } from "@/features/inventory/types";

const REASON_OPTIONS: Array<{ value: AdjustmentReason; label: string }> = [
  { value: "stock_count", label: "Physical stock count" },
  { value: "damage", label: "Damaged goods" },
  { value: "expiry", label: "Expired goods" },
  { value: "theft", label: "Theft / loss" },
  { value: "opening_stock", label: "Opening stock" },
  { value: "correction", label: "Data correction" },
];

const schema = z.object({
  direction: z.enum(["in", "out"]),
  quantity: z.coerce
    .number({ invalid_type_error: "Quantity must be a number" })
    .positive("Quantity must be greater than zero"),
  unit: z.string().min(1),
  reason: z.string().min(1, "Select a reason"),
  note: z.string().trim().max(500).optional().or(z.literal("")),
});

type FormValues = z.infer<typeof schema>;

/**
 * Manual stock correction for a single product.
 *
 * Direction and magnitude are captured separately (rather than a signed number)
 * because "add 5" vs "remove 5" is far less error-prone at a counter than
 * remembering a minus sign. Bag-tracked products may be adjusted in kilograms —
 * Django converts using the product's bag weight.
 */
export function StockAdjustmentDialog({
  open,
  onOpenChange,
  item,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  item: StockItem;
}) {
  const mutation = useCreateAdjustment();
  const supportsKg = item.base_unit === UNIT_TYPES.BAG && (item.bag_weight_kg ?? 0) > 0;
  const unitOptions: UnitType[] = supportsKg ? [UNIT_TYPES.BAG, UNIT_TYPES.KILOGRAM] : [item.base_unit];

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { direction: "in", quantity: 1, unit: item.base_unit, reason: "stock_count", note: "" },
  });

  const submit = async (values: FormValues) => {
    try {
      await mutation.mutateAsync({
        product_id: item.product_id,
        warehouse_id: item.warehouse_id,
        // Direction is folded into the sign only at the API boundary.
        quantity: values.direction === "out" ? -values.quantity : values.quantity,
        unit: values.unit as UnitType,
        reason: values.reason as AdjustmentReason,
        note: emptyToNull(values.note),
      });
      onOpenChange(false);
    } catch (error) {
      applyApiErrorsToForm(error, form.setError, ["quantity", "unit", "reason", "note"]);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Adjust stock</DialogTitle>
          <DialogDescription>
            {item.product_name} · currently{" "}
            <span className="font-medium text-foreground">
              {formatNumber(item.quantity)} {UNITS[item.base_unit]?.short}
            </span>{" "}
            in {item.warehouse_name}
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(submit)} className="space-y-4">
            <FormField
              control={form.control}
              name="direction"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Direction</FormLabel>
                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      type="button"
                      variant={field.value === "in" ? "default" : "outline"}
                      onClick={() => field.onChange("in")}
                    >
                      Add stock
                    </Button>
                    <Button
                      type="button"
                      variant={field.value === "out" ? "destructive" : "outline"}
                      onClick={() => field.onChange("out")}
                    >
                      Remove stock
                    </Button>
                  </div>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="quantity"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Quantity</FormLabel>
                    <FormControl><Input type="number" min={0} step="any" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="unit"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Unit</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange} disabled={unitOptions.length === 1}>
                      <FormControl>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {unitOptions.map((u) => (
                          <SelectItem key={u} value={u}>{UNITS[u].label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {supportsKg && <FormDescription>Bag weight: {item.bag_weight_kg} kg</FormDescription>}
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="reason"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Reason</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {REASON_OPTIONS.map((o) => (
                        <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="note"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Note</FormLabel>
                  <FormControl><Textarea rows={2} placeholder="Optional explanation for the audit trail…" {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
              <Button type="submit" loading={mutation.isPending}>Record adjustment</Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
