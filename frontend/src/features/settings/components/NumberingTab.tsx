import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Hash, Save } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { applyApiErrorsToForm } from "@/lib/api/form-errors";
import { useUpdateSettings } from "@/features/settings/hooks";
import type { NumberingPrefixes } from "@/features/settings/types";

const schema = z.object({
  invoice_prefix: z.string().trim().min(1, "Required").max(10, "At most 10 characters"),
  purchase_prefix: z.string().trim().min(1, "Required").max(10, "At most 10 characters"),
  customer_prefix: z.string().trim().min(1, "Required").max(10, "At most 10 characters"),
  supplier_prefix: z.string().trim().min(1, "Required").max(10, "At most 10 characters"),
});

type FormValues = z.infer<typeof schema>;

const ROWS: Array<{ key: keyof FormValues; label: string; sample: string }> = [
  { key: "invoice_prefix", label: "Sales invoice", sample: "30001" },
  { key: "purchase_prefix", label: "Purchase order", sample: "30001" },
  { key: "customer_prefix", label: "Customer code", sample: "0001" },
  { key: "supplier_prefix", label: "Supplier code", sample: "0001" },
];

/**
 * Document numbering prefixes. Only affects records created after a change —
 * existing invoice/purchase/customer/supplier numbers are never renumbered.
 */
export function NumberingTab({ numbering }: { numbering: NumberingPrefixes }) {
  const mutation = useUpdateSettings();

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: numbering,
  });

  const watched = form.watch();

  const submit = async (values: FormValues) => {
    try {
      await mutation.mutateAsync({ numbering: values });
      form.reset(values);
    } catch (error) {
      applyApiErrorsToForm(error, form.setError, [
        "invoice_prefix", "purchase_prefix", "customer_prefix", "supplier_prefix",
      ]);
    }
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(submit)} className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Hash className="h-4 w-4" /> Document numbering
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Changing a prefix only affects documents created from now on — existing numbers are
              never renumbered.
            </p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {ROWS.map((row) => (
                <FormField
                  key={row.key}
                  control={form.control}
                  name={row.key}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{row.label} prefix</FormLabel>
                      <FormControl><Input {...field} /></FormControl>
                      <FormDescription>
                        Next number will look like{" "}
                        <span className="font-medium text-foreground">
                          {(watched[row.key] || row.key).toString().toUpperCase()}-{row.sample}
                        </span>
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              ))}
            </div>
          </CardContent>
        </Card>

        <div className="flex justify-end">
          <Button type="submit" loading={mutation.isPending} disabled={!form.formState.isDirty}>
            <Save className="h-4 w-4" /> Save changes
          </Button>
        </div>
      </form>
    </Form>
  );
}
