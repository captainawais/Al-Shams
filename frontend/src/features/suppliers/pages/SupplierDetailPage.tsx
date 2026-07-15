import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, MessageCircle, Pencil, Phone, Wallet } from "lucide-react";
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
import { supplierHooks } from "@/features/suppliers/hooks";
import { SupplierFormDialog } from "@/features/suppliers/components/SupplierFormDialog";
import { SupplierProfileTab } from "@/features/suppliers/components/SupplierProfileTab";
import { SupplierLedgerTab } from "@/features/suppliers/components/SupplierLedgerTab";
import { SUPPLIER_STATUS_META } from "@/features/suppliers/constants";
import type { SupplierInput } from "@/features/suppliers/types";

/** Full supplier profile with details and the payable ledger. */
export default function SupplierDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);

  const { data: supplier, isLoading, isError, error } = supplierHooks.useDetail(id);
  const updateMutation = supplierHooks.useUpdate();

  if (isLoading) return <FullScreenLoader label="Loading supplier…" />;

  if (isError || !supplier) {
    return (
      <Card className="p-10 text-center">
        <p className="text-sm text-destructive">
          {error instanceof Error ? error.message : "This supplier could not be found."}
        </p>
        <Button variant="outline" className="mt-4" onClick={() => navigate(paths.suppliers)}>
          Back to suppliers
        </Button>
      </Card>
    );
  }

  const handleUpdate = async (values: SupplierInput) => {
    await updateMutation.mutateAsync({ id: supplier.id, input: values });
    setEditing(false);
  };

  return (
    <div className="space-y-6">
      <Button variant="ghost" size="sm" asChild className="-ml-2 w-fit text-muted-foreground">
        <Link to={paths.suppliers}>
          <ArrowLeft className="h-4 w-4" /> Back to suppliers
        </Link>
      </Button>

      <PageHeader
        eyebrow={
          <div className="flex items-center gap-3">
            <Avatar className="h-12 w-12">
              <AvatarFallback className="text-base">{getInitials(supplier.name)}</AvatarFallback>
            </Avatar>
            <div className="flex flex-wrap items-center gap-2">
              <code className="rounded bg-muted px-1.5 py-0.5 text-xs">{supplier.supplier_code}</code>
              <Badge variant={SUPPLIER_STATUS_META[supplier.status].variant}>
                {SUPPLIER_STATUS_META[supplier.status].label}
              </Badge>
            </div>
          </div>
        }
        title={supplier.name}
        description={supplier.business_name ?? "Supplier"}
        actions={
          <>
            {supplier.phone && (
              <Button variant="outline" asChild>
                <a href={`tel:${supplier.phone}`}>
                  <Phone className="h-4 w-4" /> Call
                </a>
              </Button>
            )}
            {supplier.whatsapp && (
              <Button variant="outline" asChild>
                <a
                  href={`https://wa.me/${supplier.whatsapp.replace(/[^\d]/g, "")}`}
                  target="_blank"
                  rel="noreferrer noopener"
                >
                  <MessageCircle className="h-4 w-4" /> WhatsApp
                </a>
              </Button>
            )}
            <Button onClick={() => setEditing(true)}>
              <Pencil className="h-4 w-4" /> Edit
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          label="Outstanding payable"
          value={formatCurrency(supplier.outstanding_payable)}
          icon={Wallet}
          accent={supplier.outstanding_payable > 0 ? "warning" : "success"}
        />
        <StatCard
          label="Payment terms"
          value={supplier.payment_terms_days === 0 ? "Cash on delivery" : `${supplier.payment_terms_days} days`}
          icon={Wallet}
          accent="info"
        />
        <StatCard label="City" value={supplier.city ?? "—"} icon={Wallet} accent="primary" />
      </div>

      <Tabs defaultValue="profile">
        <TabsList>
          <TabsTrigger value="profile">Profile</TabsTrigger>
          <TabsTrigger value="ledger">Ledger</TabsTrigger>
        </TabsList>
        <TabsContent value="profile">
          <SupplierProfileTab supplier={supplier} />
        </TabsContent>
        <TabsContent value="ledger">
          <SupplierLedgerTab supplierId={supplier.id} />
        </TabsContent>
      </Tabs>

      {editing && (
        <SupplierFormDialog
          open={editing}
          onOpenChange={setEditing}
          mode="edit"
          initial={supplier}
          onSubmit={handleUpdate}
        />
      )}
    </div>
  );
}
