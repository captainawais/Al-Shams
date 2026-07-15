import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { InfoField } from "@/components/common/InfoField";
import { formatCurrency, formatDate } from "@/lib/utils/format";
import type { Supplier } from "@/features/suppliers/types";

/** Read-only profile details for a supplier. */
export function SupplierProfileTab({ supplier }: { supplier: Supplier }) {
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Business</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-4">
          <InfoField label="Supplier ID" value={<code className="rounded bg-muted px-1.5 py-0.5 text-xs">{supplier.supplier_code}</code>} />
          <InfoField label="Registered" value={formatDate(supplier.registration_date)} />
          <InfoField label="Name" value={supplier.name} />
          <InfoField label="Business name" value={supplier.business_name} />
          <InfoField label="NTN / Tax number" value={supplier.tax_number} />
          <InfoField
            label="Payment terms"
            value={
              <Badge variant="outline">
                {supplier.payment_terms_days === 0 ? "Cash on delivery" : `${supplier.payment_terms_days} days`}
              </Badge>
            }
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Contact</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-4">
          <InfoField label="Contact person" value={supplier.contact_person} />
          <InfoField label="Phone" value={supplier.phone} />
          <InfoField label="WhatsApp" value={supplier.whatsapp} />
          <InfoField label="Email" value={supplier.email} />
          <InfoField label="City" value={supplier.city} />
          <InfoField label="Address" value={supplier.address} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Payables</CardTitle>
        </CardHeader>
        <CardContent>
          <InfoField
            label="Outstanding payable"
            value={
              <span className="text-lg font-semibold tabular-nums text-foreground">
                {formatCurrency(supplier.outstanding_payable)}
              </span>
            }
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Notes</CardTitle>
        </CardHeader>
        <CardContent>
          {supplier.notes ? (
            <p className="whitespace-pre-wrap text-sm text-foreground">{supplier.notes}</p>
          ) : (
            <p className="text-sm text-muted-foreground">No notes recorded for this supplier.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
