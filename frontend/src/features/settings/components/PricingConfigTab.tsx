import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Save, Tag } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { applyApiErrorsToForm } from "@/lib/api/form-errors";
import { useUpdateSettings } from "@/features/settings/hooks";
import type { PricingConfiguration } from "@/features/settings/types";

const schema = z.object({
  enable_wholesale_pricing: z.boolean(),
  enable_vip_pricing: z.boolean(),
});

type FormValues = z.infer<typeof schema>;

/**
 * Which pricing tiers this business uses. Retail is always available and
 * never shown here — it's the fallback price everywhere, so there's nothing
 * to toggle. Disabling a tier hides its price field from the product form
 * and POS, and stops validating it (e.g. "below purchase price" no longer
 * fires for a tier the business doesn't use).
 */
export function PricingConfigTab({ pricing }: { pricing: PricingConfiguration }) {
  const mutation = useUpdateSettings();

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: pricing,
  });

  const submit = async (values: FormValues) => {
    try {
      await mutation.mutateAsync({ pricing: values });
      form.reset(values);
    } catch (error) {
      applyApiErrorsToForm(error, form.setError, ["enable_wholesale_pricing", "enable_vip_pricing"]);
    }
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(submit)} className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Tag className="h-4 w-4" /> Pricing tiers
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Retail pricing is always available. Turn on the tiers your business actually uses —
              disabled tiers are hidden from the product form and POS, and are never required.
            </p>
            <FormField
              control={form.control}
              name="enable_wholesale_pricing"
              render={({ field }) => (
                <FormItem className="flex items-center justify-between rounded-lg border border-border p-3">
                  <div className="space-y-0.5">
                    <FormLabel>Wholesale pricing</FormLabel>
                    <FormDescription>
                      Lets products carry a separate wholesale price, auto-selected at POS for
                      wholesale customers.
                    </FormDescription>
                  </div>
                  <FormControl><Switch checked={field.value} onCheckedChange={field.onChange} /></FormControl>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="enable_vip_pricing"
              render={({ field }) => (
                <FormItem className="flex items-center justify-between rounded-lg border border-border p-3">
                  <div className="space-y-0.5">
                    <FormLabel>VIP pricing</FormLabel>
                    <FormDescription>
                      Lets products carry a separate VIP price, auto-selected at POS for VIP
                      customers.
                    </FormDescription>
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
