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
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { applyApiErrorsToForm } from "@/lib/api/form-errors";
import { emptyToNull, optionalText } from "@/lib/utils/validation";
import type { Option } from "@/types/common";
import { PAYMENT_METHOD_OPTIONS } from "@/features/accounting/constants";
import type { CrudFormProps } from "@/components/common/CrudPage";

const schema = z.object({
  date: z.string().min(1, "Date is required"),
  category: z.string().min(1, "Select a category"),
  description: z.string().trim().min(1, "Description is required").max(200, "Description is too long"),
  amount: z.coerce
    .number({ invalid_type_error: "Amount must be a number" })
    .positive("Amount must be greater than zero")
    .max(100_000_000, "Amount is unrealistically high"),
  payment_method: z.string().min(1, "Select a payment method"),
  reference: optionalText(60),
});

type FormValues = z.infer<typeof schema>;

/**
 * The common shape of an expense or income record. `category` and
 * `payment_method` are widened to `string` here so one dialog can serve both
 * modules; each caller narrows them back to its own union on submit.
 */
export interface CashEntry {
  date: string;
  category: string;
  description: string;
  amount: number;
  payment_method: string;
  reference: string | null;
}

interface CashEntryFormDialogProps extends Pick<CrudFormProps<CashEntry, CashEntry>, "open" | "onOpenChange" | "mode"> {
  initial?: CashEntry;
  onSubmit: (values: CashEntry) => Promise<void>;
  entityLabel: string;
  /** The category list for this module; also constrains what can be produced. */
  categoryOptions: Option<string>[];
}

/**
 * Shared create/edit dialog for expense and income entries.
 *
 * Both records carry identical fields and differ only in their category list,
 * so one dialog serves both modules — parameterised by `categoryOptions` and
 * the entity label (DRY / Open-Closed).
 */
export function CashEntryFormDialog({
  open,
  onOpenChange,
  mode,
  initial,
  onSubmit,
  entityLabel,
  categoryOptions,
}: CashEntryFormDialogProps) {
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      // Dates arrive as ISO strings but <input type="date"> needs yyyy-mm-dd.
      date: initial?.date ? initial.date.slice(0, 10) : new Date().toISOString().slice(0, 10),
      category: initial?.category ?? categoryOptions[0]?.value ?? "",
      description: initial?.description ?? "",
      amount: initial?.amount ?? 0,
      payment_method: initial?.payment_method ?? "cash",
      reference: initial?.reference ?? "",
    },
  });

  const submit = async (values: FormValues) => {
    try {
      await onSubmit({
        date: new Date(values.date).toISOString(),
        category: values.category,
        description: values.description.trim(),
        amount: values.amount,
        payment_method: values.payment_method,
        reference: emptyToNull(values.reference),
      });
    } catch (error) {
      applyApiErrorsToForm(error, form.setError, [
        "date", "category", "description", "amount", "payment_method", "reference",
      ]);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{mode === "create" ? `New ${entityLabel}` : `Edit ${entityLabel}`}</DialogTitle>
          <DialogDescription>Recorded against the cash book on the selected date.</DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(submit)} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="date"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Date</FormLabel>
                    <FormControl><Input type="date" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="category"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Category</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {categoryOptions.map((o) => (
                          <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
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
                  <FormControl><Input placeholder="What was this for?" {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="amount"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Amount (PKR)</FormLabel>
                    <FormControl><Input type="number" min={0} step="any" className="tabular-nums" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="payment_method"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Payment method</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {PAYMENT_METHOD_OPTIONS.map((o) => (
                          <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="reference"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Reference</FormLabel>
                  <FormControl><Input placeholder="Cheque no. / transaction id (optional)" {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
              <Button type="submit" loading={form.formState.isSubmitting}>
                {mode === "create" ? "Record" : "Save changes"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
