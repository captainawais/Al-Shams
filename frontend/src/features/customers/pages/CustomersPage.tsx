import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Eye } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { CrudPage } from "@/components/common/CrudPage";
import type { DataTableColumn } from "@/components/common/DataTable";
import { useListControls } from "@/hooks/use-list-controls";
import { formatCurrency, getInitials } from "@/lib/utils/format";
import { paths } from "@/app/router/paths";
import { customerHooks } from "@/features/customers/hooks";
import { CustomerFormDialog } from "@/features/customers/components/CustomerFormDialog";
import { CustomerFilterBar } from "@/features/customers/components/CustomerFilterBar";
import {
  CUSTOMER_TYPE_LABELS,
  SEGMENT_LABELS,
  SEGMENT_VARIANT,
  STATUS_META,
} from "@/features/customers/constants";
import type { Customer, CustomerInput, CustomerStatus, CustomerType } from "@/features/customers/types";

/** Customer directory: walk-in and regular customers with balances and credit. */
export default function CustomersPage() {
  const navigate = useNavigate();
  const [type, setType] = useState<CustomerType | "all">("all");
  const [status, setStatus] = useState<CustomerStatus | "all">("all");

  const { search, setSearch, setPage, filters } = useListControls({
    extra: {
      customer_type: type === "all" ? undefined : type,
      status: status === "all" ? undefined : status,
    },
  });

  const query = customerHooks.useList(filters);
  const createMutation = customerHooks.useCreate();
  const updateMutation = customerHooks.useUpdate();
  const removeMutation = customerHooks.useRemove();

  const columns: DataTableColumn<Customer>[] = [
    {
      id: "customer",
      header: "Customer",
      cell: (c) => (
        <div className="flex items-center gap-3">
          <Avatar className="h-9 w-9">
            <AvatarFallback>{getInitials(c.name)}</AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <p className="truncate font-medium text-foreground">{c.name}</p>
            <p className="truncate text-xs text-muted-foreground">
              {c.business_name ?? c.customer_code}
            </p>
          </div>
        </div>
      ),
    },
    {
      id: "contact",
      header: "Contact",
      cell: (c) => (
        <div className="text-sm">
          <p className="text-foreground">{c.phone ?? "—"}</p>
          <p className="text-xs text-muted-foreground">{c.city ?? "—"}</p>
        </div>
      ),
    },
    {
      id: "type",
      header: "Type",
      cell: (c) => (
        <div className="flex flex-wrap gap-1">
          <Badge variant="outline">{CUSTOMER_TYPE_LABELS[c.customer_type]}</Badge>
          <Badge variant={SEGMENT_VARIANT[c.segment]}>{SEGMENT_LABELS[c.segment]}</Badge>
        </div>
      ),
    },
    {
      id: "balance",
      header: "Outstanding",
      align: "right",
      cell: (c) => {
        const overLimit = c.credit_limit > 0 && c.outstanding_balance > c.credit_limit;
        return (
          <div>
            <p className={`font-medium tabular-nums ${overLimit ? "text-destructive" : "text-foreground"}`}>
              {formatCurrency(c.outstanding_balance)}
            </p>
            {c.credit_limit > 0 && (
              <p className="text-xs text-muted-foreground">Limit {formatCurrency(c.credit_limit)}</p>
            )}
          </div>
        );
      },
    },
    {
      id: "status",
      header: "Status",
      cell: (c) => <Badge variant={STATUS_META[c.status].variant}>{STATUS_META[c.status].label}</Badge>,
    },
  ];

  return (
    <CrudPage<Customer, CustomerInput>
      title="Customers"
      description="Walk-in and regular customers, their credit limits, and outstanding balances."
      entityLabel="Customer"
      query={query}
      createMutation={createMutation}
      updateMutation={updateMutation}
      removeMutation={removeMutation}
      columns={columns}
      search={search}
      onSearchChange={setSearch}
      onPageChange={setPage}
      searchPlaceholder="Search name, business, phone…"
      getRowLabel={(c) => c.name}
      onRowClick={(c) => navigate(paths.customerDetail(c.id))}
      extraRowActions={(c) => [
        { label: "View profile", icon: <Eye />, onClick: () => navigate(paths.customerDetail(c.id)) },
      ]}
      toolbarExtra={
        <CustomerFilterBar
          type={type}
          status={status}
          onTypeChange={(v) => { setType(v); setPage(1); }}
          onStatusChange={(v) => { setStatus(v); setPage(1); }}
        />
      }
      renderForm={(props) => <CustomerFormDialog {...props} />}
    />
  );
}
