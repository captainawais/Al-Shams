import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useTranslation } from "react-i18next";
import { Coins, Languages, Save, SlidersHorizontal } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { applyApiErrorsToForm } from "@/lib/api/form-errors";
import { optionalText } from "@/lib/utils/validation";
import { useUpdateSettings } from "@/features/settings/hooks";
import { useLanguage } from "@/app/providers/language-provider";
import { LANGUAGE_META, SUPPORTED_LANGUAGES, type SupportedLanguage } from "@/lib/i18n/config";
import type { BusinessPreferences, CompanyProfile } from "@/features/settings/types";

const schema = z.object({
  default_tax_rate: z.coerce.number().min(0, "Cannot be negative").max(100, "Cannot exceed 100%"),
  allow_below_cost: z.boolean(),
  enforce_credit_limit: z.boolean(),
  warn_negative_stock: z.boolean(),
  overdue_after_days: z.coerce.number().int("Use whole days").min(1, "At least one day").max(365, "At most a year"),
  currency_symbol: optionalText(5),
  currency_position: z.enum(["before", "after"]),
  decimal_places: z.coerce.number().int("Whole number only").min(0, "Cannot be negative").max(4, "At most 4"),
  thousands_separator: optionalText(1),
});

type FormValues = z.infer<typeof schema>;

/**
 * Business rules that shape POS and invoicing behaviour.
 *
 * These are UX guardrails and defaults — the Django backend enforces the same
 * rules server-side, so toggling them here never weakens actual data integrity.
 */
export function PreferencesTab({
  preferences,
  company,
}: {
  preferences: BusinessPreferences;
  company: CompanyProfile;
}) {
  const { t } = useTranslation("settings");
  const { language, setLanguage } = useLanguage();
  const mutation = useUpdateSettings();

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      ...preferences,
      currency_symbol: company.currency_symbol,
      currency_position: company.currency_position,
      decimal_places: company.decimal_places,
      thousands_separator: company.thousands_separator,
    },
  });

  const watched = form.watch();
  const previewAmount = (() => {
    if (!watched.currency_symbol) return null;
    const fixed = (152340.5).toFixed(watched.decimal_places ?? 2);
    const [intPart, fracPart] = fixed.split(".");
    const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, watched.thousands_separator || ",");
    const amount = fracPart ? `${grouped}.${fracPart}` : grouped;
    return watched.currency_position === "after" ? `${amount} ${watched.currency_symbol}` : `${watched.currency_symbol} ${amount}`;
  })();

  const submit = async (values: FormValues) => {
    const { currency_symbol, currency_position, decimal_places, thousands_separator, ...prefValues } = values;
    try {
      await mutation.mutateAsync({
        preferences: prefValues,
        company: { ...company, currency_symbol: currency_symbol ?? "", currency_position, decimal_places, thousands_separator: thousands_separator ?? "," },
      });
      form.reset(values);
    } catch (error) {
      applyApiErrorsToForm(error, form.setError, [
        "default_tax_rate", "allow_below_cost", "enforce_credit_limit", "warn_negative_stock", "overdue_after_days",
        "currency_symbol", "currency_position", "decimal_places", "thousands_separator",
      ]);
    }
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Languages className="h-4 w-4" /> {t("language")}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between rounded-lg border border-border p-3">
            <div className="space-y-0.5">
              <p className="text-sm font-medium text-foreground">{t("language")}</p>
              <p className="text-sm text-muted-foreground">{t("languageDescription")}</p>
            </div>
            <Select value={language} onValueChange={(value) => setLanguage(value as SupportedLanguage)}>
              <SelectTrigger className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {SUPPORTED_LANGUAGES.map((lng) => (
                  <SelectItem key={lng} value={lng}>
                    {LANGUAGE_META[lng].nativeLabel}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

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

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Coins className="h-4 w-4" /> Currency formatting
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Leave the symbol blank to use the standard format for your currency code. Set it to
              control exactly how amounts are displayed.
            </p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="currency_symbol"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Currency symbol</FormLabel>
                    <FormControl><Input placeholder="e.g. Rs" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="currency_position"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Symbol position</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="before">Before amount (Rs 100)</SelectItem>
                        <SelectItem value="after">After amount (100 Rs)</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="decimal_places"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Decimal places</FormLabel>
                    <FormControl><Input type="number" min={0} max={4} {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="thousands_separator"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Thousands separator</FormLabel>
                    <FormControl><Input maxLength={1} placeholder="," {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            {previewAmount && (
              <div className="rounded-lg border border-dashed border-border p-3 text-sm">
                <span className="text-muted-foreground">Preview: </span>
                <span className="font-medium tabular-nums text-foreground">{previewAmount}</span>
              </div>
            )}
          </CardContent>
        </Card>

        <div className="flex justify-end">
          <Button type="submit" loading={mutation.isPending} disabled={!form.formState.isDirty}>
            <Save className="h-4 w-4" /> Save changes
          </Button>
        </div>
      </form>
      </Form>
    </div>
  );
}
