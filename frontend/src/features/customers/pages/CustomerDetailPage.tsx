import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, MessageCircle, Merge, Pencil, Phone, Wallet } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { StatCard } from "@/components/common/StatCard";
import { FullScreenLoader } from "@/components/common/FullScreenLoader";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatCurrency, getInitials } from "@/lib/utils/format";
import { paths } from "@/app/router/paths";
import { customerHooks } from "@/features/customers/hooks";
import { CustomerFormDialog } from "@/features/customers/components/CustomerFormDialog";
import { CustomerProfileTab } from "@/features/customers/components/CustomerProfileTab";
import { CustomerInvoicesTab } from "@/features/customers/components/CustomerInvoicesTab";
import { CustomerLedgerTab } from "@/features/customers/components/CustomerLedgerTab";
import { CustomerTimelineTab } from "@/features/customers/components/CustomerTimelineTab";
import { MergeCustomerDialog } from "@/features/customers/components/MergeCustomerDialog";
import { STATUS_META } from "@/features/customers/constants";
import type { CustomerInput } from "@/features/customers/types";

/**
 * Full customer profile: header with key figures and tabbed sections for
 * details, the receivable ledger, and activity history. Each tab is its own
 * component to keep this page a thin composition layer.
 */
export default function CustomerDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const [merging, setMerging] = useState(false);

  const { data: customer, isLoading, isError, error } = customerHooks.useDetail(id);
  const updateMutation = customerHooks.useUpdate();

  if (isLoading) return <FullScreenLoader label="Loading customer…" />;

  if (isError || !customer) {
    return (
      <Card className="p-10 text-center">
        <p className="text-sm text-destructive">
          {error instanceof Error ? error.message : "This customer could not be found."}
        </p>
        <Button variant="outline" className="mt-4" onClick={() => navigate(paths.customers)}>
          Back to customers
        </Button>
      </Card>
    );
  }

  const availableCredit = Math.max(0, customer.credit_limit - customer.outstanding_balance);
  const overLimit = customer.credit_limit > 0 && customer.outstanding_balance > customer.credit_limit;

  const handleUpdate = async (values: CustomerInput) => {
    await updateMutation.mutateAsync({ id: customer.id, input: values });
    setEditing(false);
  };

  return (
    <div className="space-y-6">
      <Button variant="ghost" size="sm" asChild className="-ml-2 w-fit text-muted-foreground">
        <Link to={paths.customers}>
          <ArrowLeft className="h-4 w-4" /> Back to customers
        </Link>
      </Button>

      <PageHeader
        eyebrow={
          <div className="flex items-center gap-3">
            <Avatar className="h-12 w-12">
              <AvatarFallback className="text-base">{getInitials(customer.name)}</AvatarFallback>
            </Avatar>
            <div className="flex flex-wrap items-center gap-2">
              <code className="rounded bg-muted px-1.5 py-0.5 text-xs">{customer.customer_code}</code>
              <Badge variant={STATUS_META[customer.status].variant}>{STATUS_META[customer.status].label}</Badge>
              {overLimit && <Badge variant="destructive">Over credit limit</Badge>}
            </div>
          </div>
        }
        title={customer.name}
        description={customer.business_name ?? "Individual customer"}
        actions={
          <>
            {customer.phone && (
              <Button variant="outline" asChild>
                <a href={`tel:${customer.phone}`}>
                  <Phone className="h-4 w-4" /> Call
                </a>
              </Button>
            )}
            {customer.whatsapp && (
              <Button variant="outline" asChild>
                <a
                  href={`https://wa.me/${customer.whatsapp.replace(/[^\d]/g, "")}`}
                  target="_blank"
                  rel="noreferrer noopener"
                >
                  <MessageCircle className="h-4 w-4" /> WhatsApp
                </a>
              </Button>
            )}
            <Button variant="outline" onClick={() => setMerging(true)}>
              <Merge className="h-4 w-4" /> Merge duplicate
            </Button>
            <Button onClick={() => setEditing(true)}>
              <Pencil className="h-4 w-4" /> Edit
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          label="Outstanding balance"
          value={formatCurrency(customer.outstanding_balance)}
          icon={Wallet}
          accent={overLimit ? "destructive" : "primary"}
        />
        <StatCard label="Credit limit" value={formatCurrency(customer.credit_limit)} icon={Wallet} accent="info" />
        <StatCard label="Available credit" value={formatCurrency(availableCredit)} icon={Wallet} accent="success" />
      </div>

      <Tabs defaultValue="profile">
        <TabsList>
          <TabsTrigger value="profile">Profile</TabsTrigger>
          <TabsTrigger value="invoices">Invoices</TabsTrigger>
          <TabsTrigger value="ledger">Ledger</TabsTrigger>
          <TabsTrigger value="timeline">Timeline</TabsTrigger>
        </TabsList>
        <TabsContent value="profile">
          <CustomerProfileTab customer={customer} />
        </TabsContent>
        <TabsContent value="invoices">
          <CustomerInvoicesTab customerId={customer.id} />
        </TabsContent>
        <TabsContent value="ledger">
          <CustomerLedgerTab customerId={customer.id} />
        </TabsContent>
        <TabsContent value="timeline">
          <CustomerTimelineTab customerId={customer.id} />
        </TabsContent>
      </Tabs>

      {editing && (
        <CustomerFormDialog
          open={editing}
          onOpenChange={setEditing}
          mode="edit"
          initial={customer}
          onSubmit={handleUpdate}
        />
      )}

      <MergeCustomerDialog open={merging} onOpenChange={setMerging} target={customer} />
    </div>
  );
}
