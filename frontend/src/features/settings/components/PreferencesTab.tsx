import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Save, SlidersHorizontal } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { applyApiErrorsToForm } from "@/lib/api/form-errors";
import { useUpdateSettings } from "@/features/settings/hooks";
import type { BusinessPreferences } from "@/features/settings/types";

const schema = z.object({
  default_tax_rate: z.coerce.number().min(0, "Cannot be negative").max(100, "Cannot exceed 100%"),
  allow_below_cost: z.boolean(),
  enforce_credit_limit: z.boolean(),
  warn_negative_stock: z.boolean(),
  overdue_after_days: z.coerce.number().int("Use whole days").min(1, "At least one day").max(365, "At most a year"),
});

type FormValues = z.infer<typeof schema>;

/**
 * Business rules that shape POS and invoicing behaviour.
 *
 * These are UX guardrails and defaults — the Django backend enforces the same
 * rules server-side, so toggling them here never weakens actual data integrity.
 */
export function PreferencesTab({ preferences }: { preferences: BusinessPreferences }) {
  const mutation = useUpdateSettings();

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: preferences,
  });

  const submit = async (values: FormValues) => {
    try {
      await mutation.mutateAsync({ preferences: values });
      form.reset(values);
    } catch (error) {
      applyApiErrorsToForm(error, form.setError, [
        "default_tax_rate", "allow_below_cost", "enforce_credit_limit", "warn_negative_stock", "overdue_after_days",
      ]);
    }
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(submit)} className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4" /> Business rules
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="default_tax_rate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Default sales tax (%)</FormLabel>
                    <FormControl><Input type="number" min={0} max={100} step="any" {...field} /></FormControl>
                    <FormDescription>Pre-filled on every new POS sale.</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="overdue_after_days"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Mark invoices overdue after (days)</FormLabel>
                    <FormControl><Input type="number" min={1} max={365} {...field} /></FormControl>
                    <FormDescription>Drives recovery reminders and dashboard alerts.</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="enforce_credit_limit"
              render={({ field }) => (
                <FormItem className="flex items-center justify-between rounded-lg border border-border p-3">
                  <div className="space-y-0.5">
                    <FormLabel>Enforce customer credit limits</FormLabel>
                    <FormDescription>Blocks credit sales that would exceed a customer's limit.</FormDescription>
                  </div>
                  <FormControl><Switch checked={field.value} onCheckedChange={field.onChange} /></FormControl>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="warn_negative_stock"
              render={({ field }) => (
                <FormItem className="flex items-center justify-between rounded-lg border border-border p-3">
                  <div className="space-y-0.5">
                    <FormLabel>Warn on negative stock</FormLabel>
                    <FormDescription>Flags sales that would take stock below zero.</FormDescription>
                  </div>
                  <FormControl><Switch checked={field.value} onCheckedChange={field.onChange} /></FormControl>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="allow_below_cost"
              render={({ field }) => (
                <FormItem className="flex items-center justify-between rounded-lg border border-border p-3">
                  <div className="space-y-0.5">
                    <FormLabel>Allow selling below cost</FormLabel>
                    <FormDescription>Leave off to prevent accidental loss-making prices.</FormDescription>
                  </div>
                  <FormControl><Switch checked={field.value} onCheckedChange={field.onChange} /></FormControl>
                </FormItem>
              )}
            />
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
