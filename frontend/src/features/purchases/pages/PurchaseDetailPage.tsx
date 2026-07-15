import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Printer, Truck } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { FullScreenLoader } from "@/components/common/FullScreenLoader";
import { InfoField } from "@/components/common/InfoField";
import { DocumentLinesTable } from "@/components/common/DocumentLinesTable";
import { DocumentTotalsPanel } from "@/components/common/DocumentTotalsPanel";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDate } from "@/lib/utils/format";
import { DOCUMENT_STATUS_META, PAYMENT_MODE_LABELS, PAYMENT_STATUS_META } from "@/constants/trade";
import { paths } from "@/app/router/paths";
import { usePurchase } from "@/features/purchases/hooks";

/** Full purchase document: supplier, line items, and totals. */
export default function PurchaseDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: purchase, isLoading, isError, error } = usePurchase(id);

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
        description={`Received ${formatDate(purchase.date)} into ${purchase.warehouse_name} by ${purchase.created_by}`}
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
        <DocumentLinesTable lines={purchase.lines} />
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
    </div>
  );
}
