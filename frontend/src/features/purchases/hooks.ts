import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { queryKeys } from "@/lib/api/query-keys";
import type { ID } from "@/types/common";
import { purchasesService } from "./purchases.service";
import type {
  PurchaseDraftInput,
  PurchaseFilters,
  PurchaseInput,
  PurchaseReceivePayload,
  PurchaseReturnFilters,
  PurchaseReturnInput,
} from "./types";

/** Paginated purchases. */
export function usePurchases(filters: PurchaseFilters) {
  return useQuery({
    queryKey: queryKeys.purchases.list(filters),
    queryFn: () => purchasesService.list(filters),
    placeholderData: keepPreviousData,
  });
}

/** A single purchase with its lines. */
export function usePurchase(id: ID | undefined) {
  return useQuery({
    queryKey: queryKeys.purchases.detail(id ?? ""),
    queryFn: () => purchasesService.get(id as ID),
    enabled: id !== undefined && id !== null && id !== "",
  });
}

/**
 * Record a purchase. Invalidates purchases, products, inventory, suppliers, and
 * the dashboard, because a stock-in touches all of them.
 */
export function useCreatePurchase() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: PurchaseInput) => purchasesService.create(input),
    onSuccess: (purchase) => {
      qc.invalidateQueries({ queryKey: queryKeys.purchases.all });
      qc.invalidateQueries({ queryKey: queryKeys.products.all });
      qc.invalidateQueries({ queryKey: ["inventory"] });
      qc.invalidateQueries({ queryKey: queryKeys.suppliers.all });
      qc.invalidateQueries({ queryKey: queryKeys.dashboard.all });
      toast.success(`Purchase ${purchase.purchase_no} recorded.`);
    },
  });
}

/**
 * Create a draft PO — priced and line-itemized, posts nothing to stock/ledger
 * yet. Only purchases/dashboard need refreshing; nothing else has moved.
 */
export function useCreateDraftPurchase() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: PurchaseDraftInput) => purchasesService.createDraft(input),
    onSuccess: (purchase) => {
      qc.invalidateQueries({ queryKey: queryKeys.purchases.all });
      toast.success(`Draft ${purchase.purchase_no} saved.`);
    },
  });
}

/**
 * Receive a draft PO. Invalidates the same set as `useCreatePurchase` since
 * this is the point stock and the supplier ledger actually move.
 */
export function useReceivePurchase(id: ID | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: PurchaseReceivePayload) => purchasesService.receive(id as ID, payload),
    onSuccess: (purchase) => {
      qc.invalidateQueries({ queryKey: queryKeys.purchases.all });
      qc.invalidateQueries({ queryKey: queryKeys.products.all });
      qc.invalidateQueries({ queryKey: ["inventory"] });
      qc.invalidateQueries({ queryKey: queryKeys.suppliers.all });
      qc.invalidateQueries({ queryKey: queryKeys.dashboard.all });
      toast.success(`${purchase.purchase_no} received.`);
    },
  });
}

/** Paginated purchase returns (debit notes). */
export function usePurchaseReturns(filters: PurchaseReturnFilters) {
  return useQuery({
    queryKey: [...queryKeys.purchases.all, "returns", filters],
    queryFn: () => purchasesService.listReturns(filters),
    placeholderData: keepPreviousData,
  });
}

/**
 * Raise a purchase return. Invalidates purchases (available-to-return
 * quantities change), products/inventory (restocked), and suppliers (credited).
 */
export function useCreatePurchaseReturn() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: PurchaseReturnInput) => purchasesService.createReturn(input),
    onSuccess: (purchaseReturn) => {
      qc.invalidateQueries({ queryKey: queryKeys.purchases.all });
      qc.invalidateQueries({ queryKey: queryKeys.products.all });
      qc.invalidateQueries({ queryKey: ["inventory"] });
      qc.invalidateQueries({ queryKey: queryKeys.suppliers.all });
      qc.invalidateQueries({ queryKey: queryKeys.dashboard.all });
      toast.success(`Return ${purchaseReturn.return_no} recorded.`);
    },
  });
}
