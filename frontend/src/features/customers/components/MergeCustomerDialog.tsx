import { useState } from "react";
import { Merge, Search } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatCurrency } from "@/lib/utils/format";
import { customerHooks, useMergeCustomer } from "@/features/customers/hooks";
import type { Customer } from "@/features/customers/types";

interface MergeCustomerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The surviving customer — `source` is absorbed into this one. */
  target: Customer;
}

/**
 * Merge a duplicate customer into this one: search for the duplicate, confirm,
 * and its sales/ledger/balance move over while the duplicate is deactivated
 * (never deleted, so its history stays intact under its own row).
 */
export function MergeCustomerDialog({ open, onOpenChange, target }: MergeCustomerDialogProps) {
  const [search, setSearch] = useState("");
  const [source, setSource] = useState<Customer | null>(null);
  const results = customerHooks.useList({ search, pageSize: 8 });
  const mutation = useMergeCustomer(target.id);

  const close = () => {
    onOpenChange(false);
    setSearch("");
    setSource(null);
  };

  const confirm = async () => {
    if (!source) return;
    await mutation.mutateAsync(source.id);
    close();
  };

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? onOpenChange(next) : close())}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Merge className="h-4 w-4" /> Merge duplicate customer
          </DialogTitle>
          <DialogDescription>
            Search for the duplicate record. Its sales, ledger, and balance move into{" "}
            <span className="font-medium text-foreground">{target.name}</span>, and it's deactivated —
            never deleted, so nothing is lost.
          </DialogDescription>
        </DialogHeader>

        {!source ? (
          <div className="space-y-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                autoFocus
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by name, phone, or code…"
                className="pl-9"
              />
            </div>
            <div className="max-h-64 space-y-1 overflow-y-auto">
              {results.data?.items
                .filter((c) => String(c.id) !== String(target.id))
                .map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSource(c)}
                    className="flex w-full items-center justify-between rounded-md border border-border px-3 py-2 text-left text-sm transition-colors hover:bg-accent"
                  >
                    <span>
                      <span className="block font-medium text-foreground">{c.name}</span>
                      <span className="block text-xs text-muted-foreground">
                        {c.customer_code} — {c.phone ?? "no phone"}
                      </span>
                    </span>
                    <span className="tabular-nums text-muted-foreground">{formatCurrency(c.outstanding_balance)}</span>
                  </button>
                ))}
              {!results.isLoading && (results.data?.items.length ?? 0) === 0 && (
                <p className="p-4 text-center text-sm text-muted-foreground">No matching customers found.</p>
              )}
            </div>
          </div>
        ) : (
          <div className="rounded-md border border-warning/30 bg-warning/5 p-3 text-sm">
            <p>
              Merge <span className="font-medium text-foreground">{source.name}</span> ({source.customer_code}) into{" "}
              <span className="font-medium text-foreground">{target.name}</span>?
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {source.name}'s balance of {formatCurrency(source.outstanding_balance)} will be added to{" "}
              {target.name}'s. This cannot be undone.
            </p>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={close} disabled={mutation.isPending}>
            Cancel
          </Button>
          {source && (
            <Button loading={mutation.isPending} onClick={confirm}>
              <Merge className="h-4 w-4" /> Confirm merge
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
