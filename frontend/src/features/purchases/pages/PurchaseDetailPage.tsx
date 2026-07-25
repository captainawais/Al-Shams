import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, PackageCheck, Printer, Truck, Undo2 } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { FullScreenLoader } from "@/components/common/FullScreenLoader";
import { InfoField } from "@/components/common/InfoField";
import { DocumentLinesTable } from "@/components/common/DocumentLinesTable";
import { DocumentTotalsPanel } from "@/components/common/DocumentTotalsPanel";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatCurrency, formatDate } from "@/lib/utils/format";
import { DOCUMENT_STATUS_META, PAYMENT_MODE_LABELS, PAYMENT_STATUS_META } from "@/constants/trade";
import { paths } from "@/app/router/paths";
import { usePurchase, useReceivePurchase } from "@/features/purchases/hooks";
import { CreatePurchaseReturnDialog } from "@/features/purchases/components/CreatePurchaseReturnDialog";
import type { PaymentMode } from "@/types/trade";
import { useReceiptProfile } from "@/lib/branding/useBranding";
import { useDefaultInvoiceTemplate } from "@/features/invoice-designer/hooks";
import { resolvePreviewStyle } from "@/features/invoice-designer/default-layout";
import { InvoicePreview, type InvoicePreviewData } from "@/features/invoice-designer/components/InvoicePreview";
import { PRODUCT_NAME } from "@/constants/app";

/** Full purchase document: supplier, line items, and totals. */
export default function PurchaseDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: purchase, isLoading, isError, error } = usePurchase(id);
  const { data: receiptProfile } = useReceiptProfile();
  const { data: defaultTemplate } = useDefaultInvoiceTemplate();
  const receiveMutation = useReceivePurchase(id);
  const [receiveOpen, setReceiveOpen] = useState(false);
  const [returnOpen, setReturnOpen] = useState(false);
  const [paidAmount, setPaidAmount] = useState("0");
  const [paymentMode, setPaymentMode] = useState<PaymentMode>("cash");

  if (isLoading) return <FullScreenLoader label="Loading purchase…" />;

  if (isError || !purchase) {
    return (
      <Card className="p-10 text-center">
        <p className="text-sm text-destructive">
          {error instanceof Error ? error.message : "This purchase could not be found."}
        </p>
        <Button variant="outline" className="mt-4" onClick={() => navigate(paths.purchases)}>
          Back to purchases
        </Button>
      </Card>
    );
  }

  const previewData: InvoicePreviewData = {
    business: {
      name: receiptProfile?.name?.trim() || PRODUCT_NAME,
      address: receiptProfile?.address,
      phone: receiptProfile?.phone,
      logoUrl: receiptProfile?.logo_url,
      taxNumber: receiptProfile?.tax_number,
    },
    customer: { name: purchase.supplier_name },
    invoice: {
      number: purchase.purchase_no,
      date: purchase.date,
      cashier: purchase.created_by,
      paymentMethod: PAYMENT_MODE_LABELS[purchase.payment_mode],
    },
    lines: purchase.lines.map((l) => ({
      name: l.product_name,
      qty: l.quantity,
      unitPrice: l.unit_price,
      discount: l.discount,
      total: l.line_total,
    })),
    totals: {
      subtotal: purchase.subtotal,
      discount: purchase.discount_total,
      tax: purchase.tax_amount,
      grandTotal: purchase.grand_total,
      paid: purchase.paid_amount,
      balanceDue: purchase.balance_due,
    },
  };

  return (
    <div className="space-y-6">
      <Button variant="ghost" size="sm" asChild className="-ml-2 w-fit text-muted-foreground">
        <Link to={paths.purchases}>
          <ArrowLeft className="h-4 w-4" /> Back to purchases
        </Link>
      </Button>

      <PageHeader
        eyebrow={
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={DOCUMENT_STATUS_META[purchase.status].variant}>
              {DOCUMENT_STATUS_META[purchase.status].label}
            </Badge>
            <Badge variant={PAYMENT_STATUS_META[purchase.payment_status].variant}>
              {PAYMENT_STATUS_META[purchase.payment_status].label}
            </Badge>
          </div>
        }
        title={purchase.purchase_no}
        description={
          purchase.status === "draft"
            ? `Drafted ${formatDate(purchase.date)} for ${purchase.warehouse_name} by ${purchase.created_by} — not yet received`
            : `Received ${formatDate(purchase.date)} into ${purchase.warehouse_name} by ${purchase.created_by}`
        }
        actions={
          <div className="flex gap-2">
            {purchase.status === "draft" && (
              <Button onClick={() => setReceiveOpen(true)}>
                <PackageCheck className="h-4 w-4" /> Receive
              </Button>
            )}
            {purchase.status === "completed" && (
              <Button variant="outline" onClick={() => setReturnOpen(true)}>
                <Undo2 className="h-4 w-4" /> Return Items
              </Button>
            )}
            <Button variant="outline" onClick={() => window.print()}>
              <Printer className="h-4 w-4" /> Print
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Truck className="h-4 w-4" /> Supplier
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <InfoField
              label="Supplier"
              value={
                <Link to={paths.supplierDetail(purchase.supplier_id)} className="font-medium text-primary hover:underline">
                  {purchase.supplier_name}
                </Link>
              }
            />
            <InfoField label="Supplier bill no." value={purchase.supplier_invoice_no} />
            <InfoField label="Payment mode" value={PAYMENT_MODE_LABELS[purchase.payment_mode]} />
            <InfoField label="Warehouse" value={purchase.warehouse_name} />
          </CardContent>
        </Card>

        <DocumentTotalsPanel totals={purchase} taxRate={purchase.tax_rate} />
      </div>

      <div className="space-y-2">
        <h2 className="text-sm font-semibold text-foreground">Line items</h2>
        <DocumentLinesTable lines={purchase.lines} showReturns={purchase.status === "completed"} />
      </div>

      {purchase.note && (
        <Card>
          <CardHeader>
            <CardTitle>Note</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="whitespace-pre-wrap text-sm text-muted-foreground">{purchase.note}</p>
          </CardContent>
        </Card>
      )}

      {/* Hidden on screen — becomes the sole visible content when printing
          (see .invoice-print-target in globals.css), fixing the prior bug
          where Print reproduced the whole app chrome. */}
      <div className="invoice-print-target hidden print:block">
        <InvoicePreview style={resolvePreviewStyle(defaultTemplate)} data={previewData} />
      </div>

      <Dialog open={receiveOpen} onOpenChange={setReceiveOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Receive {purchase.purchase_no}</DialogTitle>
            <DialogDescription>
              Stocks {purchase.warehouse_name} and posts the supplier ledger. Total{" "}
              <span className="font-medium text-foreground">{formatCurrency(purchase.grand_total)}</span>.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="receive-paid-amount">Paid now</Label>
              <Input
                id="receive-paid-amount"
                type="number"
                min={0}
                step="any"
                className="tabular-nums"
                value={paidAmount}
                onChange={(e) => setPaidAmount(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Mode</Label>
              <Select value={paymentMode} onValueChange={(v) => setPaymentMode(v as PaymentMode)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="cash">Cash</SelectItem>
                  <SelectItem value="credit">Credit</SelectItem>
                  <SelectItem value="bank_transfer">Bank Transfer</SelectItem>
                  <SelectItem value="card">Card</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setReceiveOpen(false)} disabled={receiveMutation.isPending}>
              Cancel
            </Button>
            <Button
              loading={receiveMutation.isPending}
              onClick={async () => {
                await receiveMutation.mutateAsync({
                  paid_amount: Number(paidAmount) || 0,
                  payment_mode: paymentMode,
                });
                setReceiveOpen(false);
              }}
            >
              <PackageCheck className="h-4 w-4" /> Confirm receipt
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <CreatePurchaseReturnDialog open={returnOpen} onOpenChange={setReturnOpen} initialPurchaseId={purchase.id} />
    </div>
  );
}
