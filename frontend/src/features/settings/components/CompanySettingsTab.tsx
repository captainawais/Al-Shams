import { useRef } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Save, Upload } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { applyApiErrorsToForm } from "@/lib/api/form-errors";
import {
  NTN_REGEX,
  PHONE_REGEX,
  emptyToNull,
  optionalEmail,
  optionalMatching,
  optionalText,
} from "@/lib/utils/validation";
import { useUpdateSettings, useUploadLogo } from "@/features/settings/hooks";
import type { CompanyProfile } from "@/features/settings/types";

const schema = z.object({
  name: z.string().trim().min(1, "Business name is required").max(120),
  legal_name: optionalText(120),
  business_type: optionalText(100),
  tax_number: optionalMatching(NTN_REGEX, "NTN must look like 1234567-8"),
  phone: optionalMatching(PHONE_REGEX, "Enter a valid mobile number"),
  whatsapp: optionalMatching(PHONE_REGEX, "Enter a valid WhatsApp number"),
  email: optionalEmail(),
  address: optionalText(),
  city: optionalText(80),
  receipt_header: optionalText(300),
  receipt_footer: optionalText(300),
});

type FormValues = z.infer<typeof schema>;

/**
 * Company / business profile. These values are printed on every receipt and
 * invoice, which is why the receipt footer lives here rather than in printing.
 */
export function CompanySettingsTab({ company }: { company: CompanyProfile }) {
  const mutation = useUpdateSettings();
  const uploadLogo = useUploadLogo();
  const logoInputRef = useRef<HTMLInputElement>(null);

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: company.name,
      legal_name: company.legal_name ?? "",
      business_type: company.business_type ?? "",
      tax_number: company.tax_number ?? "",
      phone: company.phone ?? "",
      whatsapp: company.whatsapp ?? "",
      email: company.email ?? "",
      address: company.address ?? "",
      city: company.city ?? "",
      receipt_header: company.receipt_header ?? "",
      receipt_footer: company.receipt_footer ?? "",
    },
  });

  const submit = async (values: FormValues) => {
    try {
      await mutation.mutateAsync({
        company: {
          ...company,
          name: values.name.trim(),
          legal_name: emptyToNull(values.legal_name),
          business_type: emptyToNull(values.business_type),
          tax_number: emptyToNull(values.tax_number),
          phone: emptyToNull(values.phone),
          whatsapp: emptyToNull(values.whatsapp),
          email: emptyToNull(values.email),
          address: emptyToNull(values.address),
          city: emptyToNull(values.city),
          receipt_header: emptyToNull(values.receipt_header),
          receipt_footer: emptyToNull(values.receipt_footer),
        },
      });
      form.reset(values);
    } catch (error) {
      applyApiErrorsToForm(error, form.setError, [
        "name", "legal_name", "business_type", "tax_number", "phone", "whatsapp", "email", "address", "city",
        "receipt_header", "receipt_footer",
      ]);
    }
  };

  const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) uploadLogo.mutate(file);
    e.target.value = "";
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(submit)} className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle>Business profile</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex items-center gap-4 sm:col-span-2">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-dashed border-border bg-muted">
                {company.logo_url ? (
                  <img src={company.logo_url} alt="Business logo" className="h-full w-full object-cover" />
                ) : (
                  <Upload className="h-5 w-5 text-muted-foreground" />
                )}
              </div>
              <div className="space-y-1">
                <p className="text-sm font-medium text-foreground">Business logo</p>
                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleLogoChange}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  loading={uploadLogo.isPending}
                  onClick={() => logoInputRef.current?.click()}
                >
                  Change logo
                </Button>
              </div>
            </div>
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Business name</FormLabel>
                  <FormControl><Input {...field} /></FormControl>
                  <FormDescription>Shown on receipts and in the sidebar.</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="business_type"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Business type</FormLabel>
                  <FormControl><Input placeholder="e.g. Grocery Wholesale" {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="legal_name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Registered legal name</FormLabel>
                  <FormControl><Input {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="tax_number"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>NTN / Tax number</FormLabel>
                  <FormControl><Input placeholder="3456789-1" {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Email</FormLabel>
                  <FormControl><Input type="email" {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="phone"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Phone</FormLabel>
                  <FormControl><Input placeholder="0300 1234567" {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="whatsapp"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>WhatsApp</FormLabel>
                  <FormControl><Input placeholder="0300 1234567" {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="address"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Address</FormLabel>
                  <FormControl><Input {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="city"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>City</FormLabel>
                  <FormControl><Input {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="receipt_header"
              render={({ field }) => (
                <FormItem className="sm:col-span-2">
                  <FormLabel>Receipt header</FormLabel>
                  <FormControl><Textarea rows={2} {...field} /></FormControl>
                  <FormDescription>Printed at the top of every receipt, below the logo.</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="receipt_footer"
              render={({ field }) => (
                <FormItem className="sm:col-span-2">
                  <FormLabel>Receipt footer</FormLabel>
                  <FormControl><Textarea rows={2} {...field} /></FormControl>
                  <FormDescription>Printed at the bottom of every receipt — e.g. your returns policy.</FormDescription>
                  <FormMessage />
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
