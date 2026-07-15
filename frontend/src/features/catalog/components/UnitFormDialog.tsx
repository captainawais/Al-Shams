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
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { applyApiErrorsToForm } from "@/lib/api/form-errors";
import { UNIT_OPTIONS, UNIT_TYPES, type UnitType } from "@/constants/units";
import type { CrudFormProps } from "@/components/common/CrudPage";
import type { Unit, UnitInput } from "@/features/catalog/types";

const schema = z.object({
  name: z.string().min(1, "Name is required").max(60),
  short_code: z.string().min(1, "Short code is required").max(10),
  unit_type: z.string().min(1, "Select a unit type"),
  is_weight: z.boolean(),
});

type FormValues = z.infer<typeof schema>;

/** Create/edit dialog for a unit of measure (bag, kg, piece, packet, dozen…). */
export function UnitFormDialog({ open, onOpenChange, mode, initial, onSubmit }: CrudFormProps<Unit, UnitInput>) {
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: initial?.name ?? "",
      short_code: initial?.short_code ?? "",
      unit_type: initial?.unit_type ?? UNIT_TYPES.PIECE,
      is_weight: initial?.is_weight ?? false,
    },
  });

  const submit = async (values: FormValues) => {
    try {
      await onSubmit({
        name: values.name,
        short_code: values.short_code,
        unit_type: values.unit_type as UnitType,
        is_weight: values.is_weight,
      });
    } catch (error) {
      applyApiErrorsToForm(error, form.setError, ["name", "short_code", "unit_type", "is_weight"]);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{mode === "create" ? "New Unit" : "Edit Unit"}</DialogTitle>
          <DialogDescription>Define a unit of measure used when adding products.</DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(submit)} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Name</FormLabel>
                    <FormControl>
                      <Input placeholder="Kilogram" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="short_code"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Short code</FormLabel>
                    <FormControl>
                      <Input placeholder="kg" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="unit_type"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Unit type</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select unit type" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {UNIT_OPTIONS.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="is_weight"
              render={({ field }) => (
                <FormItem className="flex items-center justify-between rounded-lg border border-border p-3">
                  <div className="space-y-0.5">
                    <FormLabel>Weight-based unit</FormLabel>
                    <FormDescription>Enables bag ↔ kilogram conversion for this unit.</FormDescription>
                  </div>
                  <FormControl>
                    <Switch checked={field.value} onCheckedChange={field.onChange} />
                  </FormControl>
                </FormItem>
              )}
            />

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" loading={form.formState.isSubmitting}>
                {mode === "create" ? "Create" : "Save changes"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
