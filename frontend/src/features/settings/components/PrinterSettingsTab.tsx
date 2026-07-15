import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Printer, Save } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { applyApiErrorsToForm } from "@/lib/api/form-errors";
import { useUpdateSettings } from "@/features/settings/hooks";
import type { PrinterSettings, ReceiptWidth } from "@/features/settings/types";

const schema = z.object({
  receipt_width: z.enum(["58mm", "80mm", "a4"]),
  auto_print: z.boolean(),
  print_logo: z.boolean(),
  print_tax_number: z.boolean(),
  copies: z.coerce.number().int("Use a whole number").min(1, "At least one copy").max(5, "Five copies maximum"),
});

type FormValues = z.infer<typeof schema>;

const WIDTH_LABELS: Record<ReceiptWidth, string> = {
  "58mm": "58 mm thermal roll",
  "80mm": "80 mm thermal roll",
  a4: "A4 sheet (invoice)",
};

/**
 * Printer & receipt template settings.
 *
 * Printing goes through the browser's print pipeline against the OS printer, so
 * any thermal printer already installed on the machine works without a driver
 * integration. These options control the template, not the device.
 */
export function PrinterSettingsTab({ printer }: { printer: PrinterSettings }) {
  const mutation = useUpdateSettings();

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      receipt_width: printer.receipt_width,
      auto_print: printer.auto_print,
      print_logo: printer.print_logo,
      print_tax_number: printer.print_tax_number,
      copies: printer.copies,
    },
  });

  const submit = async (values: FormValues) => {
    try {
      await mutation.mutateAsync({ printer: values });
      form.reset(values);
    } catch (error) {
      applyApiErrorsToForm(error, form.setError, ["receipt_width", "auto_print", "print_logo", "print_tax_number", "copies"]);
    }
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(submit)} className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Printer className="h-4 w-4" /> Receipt printing
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="receipt_width"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Paper size</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {(Object.keys(WIDTH_LABELS) as ReceiptWidth[]).map((w) => (
                          <SelectItem key={w} value={w}>{WIDTH_LABELS[w]}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormDescription>Match your counter printer's roll width.</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="copies"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Copies per sale</FormLabel>
                    <FormControl><Input type="number" min={1} max={5} {...field} /></FormControl>
                    <FormDescription>e.g. 2 for customer + shop copy.</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="auto_print"
              render={({ field }) => (
                <FormItem className="flex items-center justify-between rounded-lg border border-border p-3">
                  <div className="space-y-0.5">
                    <FormLabel>Print automatically after each sale</FormLabel>
                    <FormDescription>Skips the confirmation step at the counter.</FormDescription>
                  </div>
                  <FormControl><Switch checked={field.value} onCheckedChange={field.onChange} /></FormControl>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="print_logo"
              render={({ field }) => (
                <FormItem className="flex items-center justify-between rounded-lg border border-border p-3">
                  <div className="space-y-0.5">
                    <FormLabel>Print business logo</FormLabel>
                    <FormDescription>Uses more paper on thermal rolls.</FormDescription>
                  </div>
                  <FormControl><Switch checked={field.value} onCheckedChange={field.onChange} /></FormControl>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="print_tax_number"
              render={({ field }) => (
                <FormItem className="flex items-center justify-between rounded-lg border border-border p-3">
                  <div className="space-y-0.5">
                    <FormLabel>Print NTN / tax number</FormLabel>
                    <FormDescription>Required on tax invoices.</FormDescription>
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
