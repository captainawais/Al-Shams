import { useState } from "react";
import { RotateCcw, Search, Undo2 } from "lucide-react";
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
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { FullScreenLoader } from "@/components/common/FullScreenLoader";
import { formatCurrency, formatDate } from "@/lib/utils/format";
import { applyApiErrorsToForm } from "@/lib/api/form-errors";
import { usePurchase, usePurchases, useCreatePurchaseReturn } from "@/features/purchases/hooks";
import type { ID } from "@/types/common";

interface CreatePurchaseReturnDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Pre-select a purchase (used by the "Return Items" button on Purchase Detail). */
  initialPurchaseId?: ID;
}

/**
 * Purchase Return creation workflow: search a completed purchase → see each
 * line's purchased/already-returned/still-available quantity → pick what's
 * coming back and why → post it. Drives the existing backend `create_return()`
 * service, which restocks inventory and credits the supplier ledger.
 */
export function CreatePurchaseReturnDialog({ open, onOpenChange, initialPurchaseId }: CreatePurchaseReturnDialogProps) {
  const [selectedId, setSelectedId] = useState<ID | undefined>(initialPurchaseId);
  const [search, setSearch] = useState("");
  const [reason, setReason] = useState("");
  const [quantities, setQuantities] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const searchResults = usePurchases({ search, status: "completed", pageSize: 8 });
  const { data: purchase, isLoading: isLoadingPurchase } = usePurchase(selectedId);
  const mutation = useCreatePurchaseReturn();

  const reset = () => {
    setSelectedId(initialPurchaseId);
    setSearch("");
    setReason("");
    setQuantities({});
    setFormError(null);
  };

  const close = () => {
    onOpenChange(false);
    reset();
  };

  const submit = async () => {
    if (!purchase) return;
    setFormError(null);

    const lines = purchase.lines
      .map((line) => ({
        product_id: line.product_id,
        unit: line.unit,
        quantity: Number(quantities[String(line.id)] ?? 0),
        unit_price: line.unit_price,
      }))
      .filter((line) => line.quantity > 0);

    if (lines.length === 0) {
      setFormError("Enter a quantity to return for at least one product.");
      return;
    }
    if (!reason.trim()) {
      setFormError("A reason is required.");
      return;
    }

    try {
      await mutation.mutateAsync({ purchase_id: purchase.id, reason: reason.trim(), lines });
      close();
    } catch (error) {
      applyApiErrorsToForm(error, () => {}, []);
      setFormError(error instanceof Error ? error.message : "Could not record the return.");
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? onOpenChange(next) : close())}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Undo2 className="h-4 w-4" /> Create Purchase Return
          </DialogTitle>
          <DialogDescription>
            Goods sent back to a supplier — restocks inventory and credits the supplier ledger.
          </DialogDescription>
        </DialogHeader>

        {!selectedId ? (
          <div className="space-y-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                autoFocus
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by purchase no., supplier, or bill no…"
                className="pl-9"
              />
            </div>
            <div className="max-h-72 space-y-1 overflow-y-auto">
              {searchResults.isLoading && <p className="p-4 text-sm text-muted-foreground">Searching…</p>}
              {!searchResults.isLoading && (searchResults.data?.items.length ?? 0) === 0 && (
                <p className="p-4 text-center text-sm text-muted-foreground">
                  No completed purchases found.
                </p>
              )}
              {searchResults.data?.items.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedId(p.id)}
                  className="flex w-full items-center justify-between rounded-md border border-border px-3 py-2 text-left text-sm transition-colors hover:bg-accent"
                >
                  <span>
                    <span className="block font-medium text-foreground">{p.purchase_no}</span>
                    <span className="block text-xs text-muted-foreground">
                      {p.supplier_name} — {formatDate(p.date)}
                    </span>
                  </span>
                  <span className="tabular-nums text-muted-foreground">{formatCurrency(p.grand_total)}</span>
                </button>
              ))}
            </div>
          </div>
        ) : isLoadingPurchase || !purchase ? (
          <FullScreenLoader label="Loading purchase…" />
        ) : (
          <div className="space-y-4">
            <Card className="p-3 text-sm">
              <p className="font-medium text-foreground">{purchase.purchase_no}</p>
              <p className="text-xs text-muted-foreground">
                {purchase.supplier_name} — {formatDate(purchase.date)}
              </p>
              {!initialPurchaseId && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="mt-1 h-auto p-0 text-xs"
                  onClick={() => setSelectedId(undefined)}
                >
                  <RotateCcw className="h-3 w-3" /> Choose a different purchase
                </Button>
              )}
            </Card>

            <div className="max-h-64 space-y-2 overflow-y-auto">
              {purchase.lines.map((line) => {
                const available = line.available_to_return ?? line.quantity;
                return (
                  <div
                    key={line.id}
                    className="grid grid-cols-[1fr_auto] items-center gap-3 rounded-md border border-border p-3"
                  >
                    <div>
                      <p className="text-sm font-medium text-foreground">{line.product_name}</p>
                      <p className="text-xs text-muted-foreground">
                        Purchased {line.quantity} {line.unit} — returned {line.returned_quantity ?? 0} — available{" "}
                        <span className="font-medium text-foreground">{available}</span>
                      </p>
                    </div>
                    <Input
                      type="number"
                      min={0}
                      max={available}
                      step="any"
                      disabled={available <= 0}
                      className="w-28 tabular-nums"
                      placeholder="0"
                      value={quantities[String(line.id)] ?? ""}
                      onChange={(e) =>
                        setQuantities((prev) => ({ ...prev, [String(line.id)]: e.target.value }))
                      }
                    />
                  </div>
                );
              })}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="return-reason">Reason</Label>
              <Textarea
                id="return-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Damaged, expired, wrong product, supplier error…"
                rows={2}
              />
            </div>

            {formError && <p className="text-sm text-destructive">{formError}</p>}
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={close} disabled={mutation.isPending}>
            Cancel
          </Button>
          {selectedId && purchase && (
            <Button loading={mutation.isPending} onClick={submit}>
              <Undo2 className="h-4 w-4" /> Record return
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
