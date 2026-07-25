import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { InfoField } from "@/components/common/InfoField";
import { formatCurrency, formatDate } from "@/lib/utils/format";
import { CUSTOMER_TYPE_LABELS, SEGMENT_LABELS, SEGMENT_VARIANT } from "@/features/customers/constants";
import { useCustomerSummary } from "@/features/customers/hooks";
import type { Customer } from "@/features/customers/types";

/** Read-only profile details for a customer (identity, contact, commercial). */
export function CustomerProfileTab({ customer }: { customer: Customer }) {
  const { data: summary, isLoading: summaryLoading } = useCustomerSummary(customer.id);

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Identity</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-4">
          <InfoField label="Customer ID" value={<code className="rounded bg-muted px-1.5 py-0.5 text-xs">{customer.customer_code}</code>} />
          <InfoField label="Registered" value={formatDate(customer.registration_date)} />
          <InfoField label="Full name" value={customer.name} />
          <InfoField label="Business name" value={customer.business_name} />
          <InfoField label="CNIC" value={customer.cnic} />
          <InfoField
            label="Type"
            value={
              <div className="flex gap-1">
                <Badge variant="outline">{CUSTOMER_TYPE_LABELS[customer.customer_type]}</Badge>
                <Badge variant={SEGMENT_VARIANT[customer.segment]}>{SEGMENT_LABELS[customer.segment]}</Badge>
              </div>
            }
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Contact</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-4">
          <InfoField label="Phone" value={customer.phone} />
          <InfoField label="WhatsApp" value={customer.whatsapp} />
          <InfoField label="Email" value={customer.email} />
          <InfoField label="City" value={customer.city} />
          <InfoField label="Address" value={customer.address} className="col-span-2" />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Commercial</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-4">
          <InfoField label="Credit limit" value={<span className="tabular-nums">{formatCurrency(customer.credit_limit)}</span>} />
          <InfoField
            label="Outstanding balance"
            value={
              <span
                className={`tabular-nums font-medium ${
                  customer.credit_limit > 0 && customer.outstanding_balance > customer.credit_limit
                    ? "text-destructive"
                    : "text-foreground"
                }`}
              >
                {formatCurrency(customer.outstanding_balance)}
              </span>
            }
          />
          <InfoField
            label="Available credit"
            value={
              <span className="tabular-nums">
                {formatCurrency(Math.max(0, customer.credit_limit - customer.outstanding_balance))}
              </span>
            }
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Tags &amp; notes</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {customer.status === "blocked" && customer.blocked_reason && (
            <div className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
              Blocked: {customer.blocked_reason}
            </div>
          )}
          {customer.tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {customer.tags.map((tag) => (
                <Badge key={tag} variant="outline">{tag}</Badge>
              ))}
            </div>
          )}
          {customer.notes ? (
            <p className="whitespace-pre-wrap text-sm text-foreground">{customer.notes}</p>
          ) : (
            <p className="text-sm text-muted-foreground">No notes recorded for this customer.</p>
          )}
        </CardContent>
      </Card>

      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle>Purchase analytics</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          {summaryLoading ? (
            Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-10" />)
          ) : (
            <>
              <InfoField label="Total purchases" value={<span className="tabular-nums">{formatCurrency(summary?.total_purchases ?? 0)}</span>} />
              <InfoField label="Total paid" value={<span className="tabular-nums">{formatCurrency(summary?.total_paid ?? 0)}</span>} />
              <InfoField label="Invoice count" value={<span className="tabular-nums">{summary?.invoice_count ?? 0}</span>} />
              <InfoField label="Average sale" value={<span className="tabular-nums">{formatCurrency(summary?.average_sale ?? 0)}</span>} />
              <InfoField label="Last purchase" value={summary?.last_purchase_date ? formatDate(summary.last_purchase_date) : "—"} />
              <InfoField label="Last payment" value={summary?.last_payment_date ? formatDate(summary.last_payment_date) : "—"} />
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
