import { useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, Save } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { applyApiErrorsToForm } from "@/lib/api/form-errors";
import { emptyToNull } from "@/lib/utils/validation";
import { formatCurrency } from "@/lib/utils/format";
import { useListControls } from "@/hooks/use-list-controls";
import { UNIT_TYPES, type UnitType } from "@/constants/units";
import { paths } from "@/app/router/paths";
import { useProducts } from "@/features/products/hooks";
import { supplierHooks } from "@/features/suppliers/hooks";
import { warehouseHooks } from "@/features/inventory/hooks";
import { useCreateDraftPurchase, useCreatePurchase } from "@/features/purchases/hooks";
import { PurchaseLinesEditor } from "@/features/purchases/components/PurchaseLinesEditor";
import { purchaseSchema, type PurchaseFormValues } from "@/features/purchases/schemas";
import type { PaymentMode } from "@/types/trade";

/**
 * Purchase entry — the screen that brings stock into the business.
 *
 * Totals shown here are a live preview; Django recomputes them and performs the
 * stock-in and supplier ledger posting atomically on submit.
 */
export default function NewPurchasePage() {
  const navigate = useNavigate();
  const mutation = useCreatePurchase();
  const draftMutation = useCreateDraftPurchase();

  // Master data for the pickers.
  const { filters: productFilters } = useListControls({ pageSize: 200 });
  const { filters: supplierFilters } = useListControls({ pageSize: 100 });
  const { filters: warehouseFilters } = useListControls({ pageSize: 50 });
  const products = useProducts(productFilters);
  const suppliers = supplierHooks.useList(supplierFilters);
  const warehouses = warehouseHooks.useList(warehouseFilters);

  const form = useForm<PurchaseFormValues>({
    resolver: zodResolver(purchaseSchema),
    defaultValues: {
      supplier_id: "",
      warehouse_id: "",
      supplier_invoice_no: "",
      date: new Date().toISOString().slice(0, 10),
      lines: [{ product_id: "", unit: UNIT_TYPES.PIECE, quantity: 1, unit_price: 0, discount: 0 }],
      order_discount: 0,
      tax_rate: 0,
      paid_amount: 0,
      payment_mode: "cash",
      note: "",
    },
  });

  const watched = form.watch();

  // Live preview of the bill; the server remains authoritative.
  const totals = useMemo(() => {
    const subtotal = (watched.lines ?? []).reduce(
      (sum, l) => sum + Math.max(0, Number(l.quantity || 0) * Number(l.unit_price || 0) - Number(l.discount || 0)),
      0
    );
    const afterDiscount = Math.max(0, subtotal - Number(watched.order_discount || 0));
    const tax = (afterDiscount * Number(watched.tax_rate || 0)) / 100;
    const grandTotal = afterDiscount + tax;
    const paid = Number(watched.paid_amount || 0);
    return {
      subtotal,
      tax,
      grandTotal,
      balance: Math.max(0, grandTotal - paid),
    };
  }, [watched]);

  const submit = async (values: PurchaseFormValues) => {
    try {
      const purchase = await mutation.mutateAsync({
        supplier_id: Number(values.supplier_id),
        warehouse_id: Number(values.warehouse_id),
        supplier_invoice_no: emptyToNull(values.supplier_invoice_no),
        date: new Date(values.date).toISOString(),
        lines: values.lines.map((l) => ({
          product_id: Number(l.product_id),
          unit: l.unit as UnitType,
          quantity: Number(l.quantity),
          unit_price: Number(l.unit_price),
          discount: Number(l.discount),
        })),
        order_discount: Number(values.order_discount),
        tax_rate: Number(values.tax_rate),
        paid_amount: Number(values.paid_amount),
        payment_mode: values.payment_mode as PaymentMode,
        note: emptyToNull(values.note),
      });
      navigate(paths.purchaseDetail(purchase.id));
    } catch (error) {
      applyApiErrorsToForm(error, form.setError, [
        "supplier_id", "warehouse_id", "supplier_invoice_no", "date",
        "order_discount", "tax_rate", "paid_amount", "payment_mode", "note",
      ]);
    }
  };

  const submitDraft = async () => {
    const valid = await form.trigger(["supplier_id", "warehouse_id", "lines", "order_discount", "tax_rate", "date"]);
    if (!valid) return;
    const values = form.getValues();
    try {
      const purchase = await draftMutation.mutateAsync({
        supplier_id: Number(values.supplier_id),
        warehouse_id: Number(values.warehouse_id),
        supplier_invoice_no: emptyToNull(values.supplier_invoice_no),
        date: new Date(values.date).toISOString(),
        lines: values.lines.map((l) => ({
          product_id: Number(l.product_id),
          unit: l.unit as UnitType,
          quantity: Number(l.quantity),
          unit_price: Number(l.unit_price),
          discount: Number(l.discount),
        })),
        order_discount: Number(values.order_discount),
        tax_rate: Number(values.tax_rate),
        note: emptyToNull(values.note),
      });
      navigate(paths.purchaseDetail(purchase.id));
    } catch (error) {
      applyApiErrorsToForm(error, form.setError, [
        "supplier_id", "warehouse_id", "supplier_invoice_no", "date", "order_discount", "tax_rate", "note",
      ]);
    }
  };

  return (
    <div className="space-y-6">
      <Button variant="ghost" size="sm" asChild className="-ml-2 w-fit text-muted-foreground">
        <Link to={paths.purchases}>
          <ArrowLeft className="h-4 w-4" /> Back to purchases
        </Link>
      </Button>

      <PageHeader title="New Purchase" description="Record a supplier bill and bring the stock into inventory." />

      <Form {...form}>
        <form onSubmit={form.handleSubmit(submit)} className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Bill details</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <FormField
                control={form.control}
                name="supplier_id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Supplier</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder={suppliers.isLoading ? "Loading…" : "Select supplier"} />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {suppliers.data?.items.map((s) => (
                          <SelectItem key={s.id} value={String(s.id)}>{s.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="warehouse_id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Warehouse</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder={warehouses.isLoading ? "Loading…" : "Select warehouse"} />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {warehouses.data?.items.map((w) => (
                          <SelectItem key={w.id} value={String(w.id)}>{w.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="supplier_invoice_no"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Supplier bill no.</FormLabel>
                    <FormControl><Input placeholder="SRM-8891" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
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
            </CardContent>
          </Card>

          <div className="space-y-2">
            <h2 className="text-sm font-semibold text-foreground">Items</h2>
            <PurchaseLinesEditor
              form={form}
              control={form.control}
              products={products.data?.items ?? []}
              productsLoading={products.isLoading}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle>Payment</CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <FormField
                  control={form.control}
                  name="order_discount"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Bill discount</FormLabel>
                      <FormControl><Input type="number" min={0} step="any" className="tabular-nums" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="tax_rate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Tax (%)</FormLabel>
                      <FormControl><Input type="number" min={0} max={100} step="any" className="tabular-nums" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="paid_amount"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Paid now</FormLabel>
                      <FormControl><Input type="number" min={0} step="any" className="tabular-nums" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="payment_mode"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Mode</FormLabel>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <FormControl>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="cash">Cash</SelectItem>
                          <SelectItem value="credit">Credit</SelectItem>
                          <SelectItem value="bank_transfer">Bank Transfer</SelectItem>
                          <SelectItem value="card">Card</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="note"
                  render={({ field }) => (
                    <FormItem className="sm:col-span-2 lg:col-span-4">
                      <FormLabel>Note</FormLabel>
                      <FormControl><Textarea rows={2} placeholder="Optional note for this bill…" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </CardContent>
            </Card>

            {/* Live totals preview */}
            <Card>
              <CardContent className="space-y-2 p-5">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Subtotal</span>
                  <span className="tabular-nums">{formatCurrency(totals.subtotal)}</span>
                </div>
                {Number(watched.order_discount) > 0 && (
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Bill discount</span>
                    <span className="tabular-nums">− {formatCurrency(Number(watched.order_discount))}</span>
                  </div>
                )}
                {totals.tax > 0 && (
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Tax</span>
                    <span className="tabular-nums">{formatCurrency(totals.tax)}</span>
                  </div>
                )}
                <Separator className="my-2" />
                <div className="flex justify-between">
                  <span className="text-sm font-medium">Grand total</span>
                  <span className="text-lg font-semibold tabular-nums text-primary">
                    {formatCurrency(totals.grandTotal)}
                  </span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Paid now</span>
                  <span className="tabular-nums text-success">{formatCurrency(Number(watched.paid_amount || 0))}</span>
                </div>
                {totals.balance > 0 && (
                  <div className="flex justify-between text-sm font-medium">
                    <span>Payable to supplier</span>
                    <span className="tabular-nums text-warning-foreground dark:text-warning">
                      {formatCurrency(totals.balance)}
                    </span>
                  </div>
                )}
                <Button type="submit" className="mt-3 w-full" size="lg" loading={mutation.isPending}>
                  <Save className="h-4 w-4" /> Record purchase
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  size="lg"
                  loading={draftMutation.isPending}
                  onClick={submitDraft}
                >
                  Save as draft
                </Button>
              </CardContent>
            </Card>
          </div>
        </form>
      </Form>
    </div>
  );
}
