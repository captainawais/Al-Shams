import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Printer, User } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { FullScreenLoader } from "@/components/common/FullScreenLoader";
import { InfoField } from "@/components/common/InfoField";
import { DocumentLinesTable } from "@/components/common/DocumentLinesTable";
import { DocumentTotalsPanel } from "@/components/common/DocumentTotalsPanel";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDateTime } from "@/lib/utils/format";
import { DOCUMENT_STATUS_META, PAYMENT_MODE_LABELS, PAYMENT_STATUS_META } from "@/constants/trade";
import { paths } from "@/app/router/paths";
import { useSale } from "@/features/sales/hooks";
import { useReceiptProfile } from "@/lib/branding/useBranding";
import { useDefaultInvoiceTemplate } from "@/features/invoice-designer/hooks";
import { resolvePreviewStyle } from "@/features/invoice-designer/default-layout";
import { InvoicePreview, type InvoicePreviewData } from "@/features/invoice-designer/components/InvoicePreview";
import { PRODUCT_NAME } from "@/constants/app";

/** Full sales invoice: header, line items, and totals. */
export default function SaleDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: sale, isLoading, isError, error } = useSale(id);
  const { data: receiptProfile } = useReceiptProfile();
  const { data: defaultTemplate } = useDefaultInvoiceTemplate();

  if (isLoading) return <FullScreenLoader label="Loading invoice…" />;

  if (isError || !sale) {
    return (
      <Card className="p-10 text-center">
        <p className="text-sm text-destructive">
          {error instanceof Error ? error.message : "This invoice could not be found."}
        </p>
        <Button variant="outline" className="mt-4" onClick={() => navigate(paths.sales)}>
          Back to sales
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
    customer: { name: sale.customer_name },
    invoice: {
      number: sale.invoice_no,
      date: sale.date,
      cashier: sale.created_by,
      paymentMethod: PAYMENT_MODE_LABELS[sale.payment_mode],
    },
    lines: sale.lines.map((l) => ({
      name: l.product_name,
      qty: l.quantity,
      unitPrice: l.unit_price,
      discount: l.discount,
      total: l.line_total,
    })),
    totals: {
      subtotal: sale.subtotal,
      discount: sale.discount_total,
      tax: sale.tax_amount,
      grandTotal: sale.grand_total,
      paid: sale.paid_amount,
      balanceDue: sale.balance_due,
    },
  };

  return (
    <div className="space-y-6">
      <Button variant="ghost" size="sm" asChild className="-ml-2 w-fit text-muted-foreground">
        <Link to={paths.sales}>
          <ArrowLeft className="h-4 w-4" /> Back to sales
        </Link>
      </Button>

      <PageHeader
        eyebrow={
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={DOCUMENT_STATUS_META[sale.status].variant}>{DOCUMENT_STATUS_META[sale.status].label}</Badge>
            <Badge variant={PAYMENT_STATUS_META[sale.payment_status].variant}>
              {PAYMENT_STATUS_META[sale.payment_status].label}
            </Badge>
          </div>
        }
        title={sale.invoice_no}
        description={`Issued ${formatDateTime(sale.date)} by ${sale.created_by}`}
        actions={
          <Button variant="outline" onClick={() => window.print()}>
            <Printer className="h-4 w-4" /> Print
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User className="h-4 w-4" /> Customer
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <InfoField
              label="Billed to"
              value={
                sale.customer_id ? (
                  <Link to={paths.customerDetail(sale.customer_id)} className="font-medium text-primary hover:underline">
                    {sale.customer_name}
                  </Link>
                ) : (
                  sale.customer_name
                )
              }
            />
            <InfoField label="Payment mode" value={PAYMENT_MODE_LABELS[sale.payment_mode]} />
            <InfoField label="Items" value={sale.item_count} />
            <InfoField label="Cashier" value={sale.created_by} />
          </CardContent>
        </Card>

        <DocumentTotalsPanel totals={sale} taxRate={sale.tax_rate} />
      </div>

      <div className="space-y-2">
        <h2 className="text-sm font-semibold text-foreground">Line items</h2>
        <DocumentLinesTable lines={sale.lines} />
      </div>

      {sale.note && (
        <Card>
          <CardHeader>
            <CardTitle>Note</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="whitespace-pre-wrap text-sm text-muted-foreground">{sale.note}</p>
          </CardContent>
        </Card>
      )}

      {/* Hidden on screen — becomes the sole visible content when printing
          (see .invoice-print-target in globals.css), fixing the prior bug
          where Print reproduced the whole app chrome. */}
      <div className="invoice-print-target hidden print:block">
        <InvoicePreview style={resolvePreviewStyle(defaultTemplate)} data={previewData} />
      </div>
    </div>
  );
}
