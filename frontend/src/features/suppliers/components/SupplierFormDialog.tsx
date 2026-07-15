import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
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
import { Separator } from "@/components/ui/separator";
import { applyApiErrorsToForm } from "@/lib/api/form-errors";
import { emptyToNull } from "@/lib/utils/validation";
import { supplierSchema, type SupplierFormValues } from "@/features/suppliers/schemas";
import type { CrudFormProps } from "@/components/common/CrudPage";
import type { Supplier, SupplierInput } from "@/features/suppliers/types";

/** Create/edit dialog for a supplier profile. */
export function SupplierFormDialog({ open, onOpenChange, mode, initial, onSubmit }: CrudFormProps<Supplier, SupplierInput>) {
  const form = useForm<SupplierFormValues>({
    resolver: zodResolver(supplierSchema),
    defaultValues: {
      name: initial?.name ?? "",
      business_name: initial?.business_name ?? "",
      contact_person: initial?.contact_person ?? "",
      phone: initial?.phone ?? "",
      whatsapp: initial?.whatsapp ?? "",
      email: initial?.email ?? "",
      tax_number: initial?.tax_number ?? "",
      address: initial?.address ?? "",
      city: initial?.city ?? "",
      payment_terms_days: initial?.payment_terms_days ?? 30,
      notes: initial?.notes ?? "",
    },
  });

  const submit = async (values: SupplierFormValues) => {
    try {
      await onSubmit({
        name: values.name.trim(),
        business_name: emptyToNull(values.business_name),
        contact_person: emptyToNull(values.contact_person),
        phone: emptyToNull(values.phone),
        whatsapp: emptyToNull(values.whatsapp),
        email: emptyToNull(values.email),
        tax_number: emptyToNull(values.tax_number),
        address: emptyToNull(values.address),
        city: emptyToNull(values.city),
        payment_terms_days: values.payment_terms_days,
        notes: emptyToNull(values.notes),
      });
    } catch (error) {
      applyApiErrorsToForm(error, form.setError, [
        "name", "business_name", "contact_person", "phone", "whatsapp",
        "email", "tax_number", "address", "city", "payment_terms_days", "notes",
      ]);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{mode === "create" ? "New Supplier" : "Edit Supplier"}</DialogTitle>
          <DialogDescription>
            Suppliers you purchase stock from. Their payable ledger tracks what you owe.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(submit)} className="space-y-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Supplier name</FormLabel>
                    <FormControl><Input placeholder="Sona Rice Mills" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="business_name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Registered business name</FormLabel>
                    <FormControl><Input placeholder="Sona Rice Mills (Pvt) Ltd" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <Separator />

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="contact_person"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Contact person</FormLabel>
                    <FormControl><Input placeholder="Tariq Mehmood" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="phone"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Phone *</FormLabel>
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
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email</FormLabel>
                    <FormControl><Input type="email" placeholder="orders@supplier.pk" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <FormField
                control={form.control}
                name="address"
                render={({ field }) => (
                  <FormItem className="sm:col-span-2">
                    <FormLabel>Address</FormLabel>
                    <FormControl><Input placeholder="Industrial Estate" {...field} /></FormControl>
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
                    <FormControl><Input placeholder="Sheikhupura" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="tax_number"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>NTN / Tax number</FormLabel>
                    <FormControl><Input placeholder="1234567-8" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="payment_terms_days"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Payment terms (days)</FormLabel>
                    <FormControl><Input type="number" min={0} max={365} {...field} /></FormControl>
                    <FormDescription>0 means cash on delivery.</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="notes"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Notes</FormLabel>
                  <FormControl><Textarea rows={2} placeholder="Optional internal notes…" {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
              <Button type="submit" loading={form.formState.isSubmitting}>
                {mode === "create" ? "Create supplier" : "Save changes"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
