import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Eye } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CrudPage } from "@/components/common/CrudPage";
import type { DataTableColumn } from "@/components/common/DataTable";
import { useListControls } from "@/hooks/use-list-controls";
import { formatCurrency, getInitials } from "@/lib/utils/format";
import { paths } from "@/app/router/paths";
import { supplierHooks } from "@/features/suppliers/hooks";
import { SupplierFormDialog } from "@/features/suppliers/components/SupplierFormDialog";
import { SUPPLIER_STATUS_META } from "@/features/suppliers/constants";
import type { Supplier, SupplierInput, SupplierStatus } from "@/features/suppliers/types";

/** Supplier directory with outstanding payables and payment terms. */
export default function SuppliersPage() {
  const navigate = useNavigate();
  const [status, setStatus] = useState<SupplierStatus | "all">("all");

  const { search, setSearch, setPage, filters } = useListControls({
    extra: { status: status === "all" ? undefined : status },
  });

  const query = supplierHooks.useList(filters);
  const createMutation = supplierHooks.useCreate();
  const updateMutation = supplierHooks.useUpdate();
  const removeMutation = supplierHooks.useRemove();

  const columns: DataTableColumn<Supplier>[] = [
    {
      id: "supplier",
      header: "Supplier",
      cell: (s) => (
        <div className="flex items-center gap-3">
          <Avatar className="h-9 w-9">
            <AvatarFallback>{getInitials(s.name)}</AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <p className="truncate font-medium text-foreground">{s.name}</p>
            <p className="truncate text-xs text-muted-foreground">{s.business_name ?? s.supplier_code}</p>
          </div>
        </div>
      ),
    },
    {
      id: "contact",
      header: "Contact",
      cell: (s) => (
        <div className="text-sm">
          <p className="text-foreground">{s.contact_person ?? "—"}</p>
          <p className="text-xs text-muted-foreground">{s.phone ?? "—"}</p>
        </div>
      ),
    },
    { id: "city", header: "City", cell: (s) => s.city ?? "—" },
    {
      id: "terms",
      header: "Terms",
      cell: (s) => (
        <Badge variant="outline">{s.payment_terms_days === 0 ? "Cash on delivery" : `${s.payment_terms_days} days`}</Badge>
      ),
    },
    {
      id: "payable",
      header: "Payable",
      align: "right",
      cell: (s) => (
        <span className={`font-medium tabular-nums ${s.outstanding_payable > 0 ? "text-warning-foreground dark:text-warning" : "text-foreground"}`}>
          {formatCurrency(s.outstanding_payable)}
        </span>
      ),
    },
    {
      id: "status",
      header: "Status",
      cell: (s) => <Badge variant={SUPPLIER_STATUS_META[s.status].variant}>{SUPPLIER_STATUS_META[s.status].label}</Badge>,
    },
  ];

  return (
    <CrudPage<Supplier, SupplierInput>
      title="Suppliers"
      description="Vendors you purchase from, their payment terms, and outstanding payables."
      entityLabel="Supplier"
      query={query}
      createMutation={createMutation}
      updateMutation={updateMutation}
      removeMutation={removeMutation}
      columns={columns}
      search={search}
      onSearchChange={setSearch}
      onPageChange={setPage}
      searchPlaceholder="Search name, contact, phone…"
      getRowLabel={(s) => s.name}
      onRowClick={(s) => navigate(paths.supplierDetail(s.id))}
      extraRowActions={(s) => [
        { label: "View profile", icon: <Eye />, onClick: () => navigate(paths.supplierDetail(s.id)) },
      ]}
      toolbarExtra={
        <Select
          value={status}
          onValueChange={(v) => {
            setStatus(v as SupplierStatus | "all");
            setPage(1);
          }}
        >
          <SelectTrigger className="h-10 w-[150px]">
            <SelectValue placeholder="All statuses" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="inactive">Inactive</SelectItem>
            <SelectItem value="blocked">Blocked</SelectItem>
          </SelectContent>
        </Select>
      }
      renderForm={(props) => <SupplierFormDialog {...props} />}
    />
  );
}
