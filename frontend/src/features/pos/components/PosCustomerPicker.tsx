import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Check, ChevronDown, Plus, Search, UserPlus, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useListControls } from "@/hooks/use-list-controls";
import { customerHooks } from "@/features/customers/hooks";
import { SEGMENT_LABELS } from "@/features/customers/constants";
import { formatCurrency } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";
import type { Customer } from "@/features/customers/types";

interface PosCustomerPickerProps {
  selected: Customer | null;
  onSelect: (customer: Customer | null) => void;
}

/**
 * Customer selector for the POS. Defaults to a walk-in sale (no customer);
 * choosing a regular customer enables credit payment and their price tier.
 */
export function PosCustomerPicker({ selected, onSelect }: PosCustomerPickerProps) {
  const { t } = useTranslation("pos");
  const [open, setOpen] = useState(false);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [quickName, setQuickName] = useState("");
  const [quickPhone, setQuickPhone] = useState("");
  const { search, setSearch, filters } = useListControls({ pageSize: 8 });
  const { data, isLoading } = customerHooks.useList(filters);
  const createMutation = customerHooks.useCreate();

  const choose = (customer: Customer | null) => {
    onSelect(customer);
    setOpen(false);
    setSearch("");
  };

  const quickAdd = async () => {
    if (!quickName.trim()) return;
    const created = await createMutation.mutateAsync({
      customer_type: "regular",
      segment: "retail",
      name: quickName.trim(),
      phone: quickPhone.trim() || undefined,
      credit_limit: 0,
    });
    setQuickAddOpen(false);
    setQuickName("");
    setQuickPhone("");
    choose(created);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button id="pos-customer-picker-trigger" variant="outline" className="h-11 w-full justify-between">
          <span className="flex min-w-0 items-center gap-2">
            <UserRound className="h-4 w-4 shrink-0 text-muted-foreground" />
            <span className="truncate">{selected ? selected.name : t("walkInCustomer")}</span>
            {selected && (
              <Badge variant="secondary" className="shrink-0">{SEGMENT_LABELS[selected.segment]}</Badge>
            )}
          </span>
          <ChevronDown className="h-4 w-4 shrink-0 opacity-60" />
        </Button>
      </PopoverTrigger>

      <PopoverContent align="start" className="w-[--radix-popover-trigger-width] p-0">
        {quickAddOpen ? (
          <div className="space-y-2 p-3">
            <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <UserPlus className="h-3.5 w-3.5" /> New customer
            </p>
            <Input
              autoFocus
              value={quickName}
              onChange={(e) => setQuickName(e.target.value)}
              placeholder="Name"
              className="h-9"
            />
            <Input
              value={quickPhone}
              onChange={(e) => setQuickPhone(e.target.value)}
              placeholder="Phone (optional)"
              className="h-9"
            />
            <div className="flex justify-end gap-2 pt-1">
              <Button variant="ghost" size="sm" onClick={() => setQuickAddOpen(false)}>
                Cancel
              </Button>
              <Button
                size="sm"
                loading={createMutation.isPending}
                disabled={!quickName.trim()}
                onClick={quickAdd}
              >
                Add &amp; select
              </Button>
            </div>
          </div>
        ) : (
          <>
            <div className="flex items-center gap-1 border-b border-border p-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  autoFocus
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t("searchCustomers")}
                  className="h-9 pl-8"
                />
              </div>
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="h-9 w-9 shrink-0"
                title="New customer"
                onClick={() => setQuickAddOpen(true)}
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>

        <div className="max-h-64 overflow-y-auto p-1 custom-scrollbar">
          {/* Walk-in is always available and needs no record. */}
          <button
            type="button"
            onClick={() => choose(null)}
            className="flex w-full items-center gap-2 rounded-sm px-2 py-2 text-left text-sm transition-colors hover:bg-accent"
          >
            <span className="flex h-4 w-4 items-center justify-center">
              {selected === null && <Check className="h-4 w-4 text-primary" />}
            </span>
            <span className="font-medium">{t("walkInCustomer")}</span>
            <span className="ml-auto text-xs text-muted-foreground">{t("cashOnly")}</span>
          </button>

          {isLoading &&
            Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="m-2 h-9" />)}

          {!isLoading && data?.items.length === 0 && (
            <p className="px-3 py-6 text-center text-sm text-muted-foreground">{t("noCustomersFound")}</p>
          )}

          {!isLoading &&
            data?.items.map((customer) => {
              const overLimit =
                customer.credit_limit > 0 && customer.outstanding_balance > customer.credit_limit;
              return (
                <button
                  key={customer.id}
                  type="button"
                  onClick={() => choose(customer)}
                  className={cn(
                    "flex w-full items-center gap-2 rounded-sm px-2 py-2 text-left text-sm transition-colors hover:bg-accent",
                    customer.status === "blocked" && "opacity-60"
                  )}
                >
                  <span className="flex h-4 w-4 shrink-0 items-center justify-center">
                    {selected?.id === customer.id && <Check className="h-4 w-4 text-primary" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-foreground">{customer.name}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {customer.business_name ?? customer.customer_code}
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className={cn("block text-xs tabular-nums", overLimit ? "text-destructive" : "text-muted-foreground")}>
                      {formatCurrency(customer.outstanding_balance)}
                    </span>
                    {customer.status === "blocked" && (
                      <Badge variant="destructive" className="mt-0.5">{t("blocked")}</Badge>
                    )}
                  </span>
                </button>
              );
            })}
            </div>
          </>
        )}
      </PopoverContent>
    </Popover>
  );
}
