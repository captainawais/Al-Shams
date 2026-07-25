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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { applyApiErrorsToForm } from "@/lib/api/form-errors";
import { CUSTOMER_TYPE_OPTIONS, SEGMENT_OPTIONS, STATUS_META } from "@/features/customers/constants";
import { customerSchema, emptyToNull, type CustomerFormValues } from "@/features/customers/schemas";
import type { CrudFormProps } from "@/components/common/CrudPage";
import type { Customer, CustomerInput } from "@/features/customers/types";

/**
 * Create/edit dialog for a customer profile. Fields are grouped into identity,
 * contact, and commercial sections. Walk-in customers hide the credit fields,
 * which only apply to ledgered regular customers.
 */
export function CustomerFormDialog({ open, onOpenChange, mode, initial, onSubmit }: CrudFormProps<Customer, CustomerInput>) {
  const form = useForm<CustomerFormValues>({
    resolver: zodResolver(customerSchema),
    defaultValues: {
      customer_type: initial?.customer_type ?? "regular",
      segment: initial?.segment ?? "retail",
      name: initial?.name ?? "",
      business_name: initial?.business_name ?? "",
      phone: initial?.phone ?? "",
      whatsapp: initial?.whatsapp ?? "",
      email: initial?.email ?? "",
      cnic: initial?.cnic ?? "",
      address: initial?.address ?? "",
      city: initial?.city ?? "",
      credit_limit: initial?.credit_limit ?? 0,
      notes: initial?.notes ?? "",
      status: initial?.status ?? "active",
      blocked_reason: initial?.blocked_reason ?? "",
      tags: (initial?.tags ?? []).join(", "),
    },
  });

  const customerType = form.watch("customer_type");
  const isWalkIn = customerType === "walk_in";
  const status = form.watch("status");

  const submit = async (values: CustomerFormValues) => {
    try {
      await onSubmit({
        customer_type: values.customer_type,
        segment: values.segment,
        name: values.name.trim(),
        business_name: emptyToNull(values.business_name),
        phone: emptyToNull(values.phone),
        whatsapp: emptyToNull(values.whatsapp),
        email: emptyToNull(values.email),
        cnic: emptyToNull(values.cnic),
        address: emptyToNull(values.address),
        city: emptyToNull(values.city),
        credit_limit: isWalkIn ? 0 : values.credit_limit,
        notes: emptyToNull(values.notes),
        status: values.status,
        blocked_reason: values.status === "blocked" ? emptyToNull(values.blocked_reason) : null,
        tags: values.tags
          ? values.tags.split(",").map((t) => t.trim()).filter(Boolean)
          : [],
      });
    } catch (error) {
      applyApiErrorsToForm(error, form.setError, [
        "customer_type", "segment", "name", "business_name", "phone",
        "whatsapp", "email", "cnic", "address", "city", "credit_limit", "notes",
        "status", "blocked_reason", "tags",
      ]);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{mode === "create" ? "New Customer" : "Edit Customer"}</DialogTitle>
          <DialogDescription>
            {isWalkIn
              ? "Walk-in customers are for quick billing and don't carry a credit ledger."
              : "Regular customers keep a permanent profile, ledger, and payment history."}
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(submit)} className="space-y-5">
            {/* Classification */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="customer_type"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Customer type</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {CUSTOMER_TYPE_OPTIONS.map((o) => (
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
                name="segment"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Segment</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {SEGMENT_OPTIONS.map((o) => (
                          <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormDescription>Used for pricing and campaigns.</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <Separator />

            {/* Identity */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Full name</FormLabel>
                    <FormControl><Input placeholder="Muhammad Aslam" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="business_name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Business name</FormLabel>
                    <FormControl><Input placeholder="Karachi General Store" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* Contact */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="phone"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Phone{!isWalkIn && " *"}</FormLabel>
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
                    <FormControl><Input type="email" placeholder="name@example.pk" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="cnic"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>CNIC</FormLabel>
                    <FormControl><Input placeholder="42101-1234567-1" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* Location */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <FormField
                control={form.control}
                name="address"
                render={({ field }) => (
                  <FormItem className="sm:col-span-2">
                    <FormLabel>Address</FormLabel>
                    <FormControl><Input placeholder="Shop 12, Jodia Bazar" {...field} /></FormControl>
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
                    <FormControl><Input placeholder="Karachi" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* Commercial — not applicable to walk-ins */}
            {!isWalkIn && (
              <FormField
                control={form.control}
                name="credit_limit"
                render={({ field }) => (
                  <FormItem className="sm:max-w-xs">
                    <FormLabel>Credit limit (PKR)</FormLabel>
                    <FormControl><Input type="number" min={0} step={1000} {...field} /></FormControl>
                    <FormDescription>Maximum outstanding balance allowed.</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}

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

            <FormField
              control={form.control}
              name="tags"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Tags</FormLabel>
                  <FormControl><Input placeholder="VIP, Wholesale, Late Payment…" {...field} /></FormControl>
                  <FormDescription>Comma-separated. Used for filtering and quick identification.</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <Separator />

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="status"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Status</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {(Object.keys(STATUS_META) as Array<keyof typeof STATUS_META>).map((key) => (
                          <SelectItem key={key} value={key}>{STATUS_META[key].label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              {status === "blocked" && (
                <FormField
                  control={form.control}
                  name="blocked_reason"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Reason for blocking</FormLabel>
                      <FormControl><Input placeholder="Repeatedly over credit limit" {...field} /></FormControl>
                      <FormDescription>Blocked customers cannot buy on credit.</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
              <Button type="submit" loading={form.formState.isSubmitting}>
                {mode === "create" ? "Create customer" : "Save changes"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
