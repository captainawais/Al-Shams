import { useQuery } from "@tanstack/react-query";
import { makeCrudHooks } from "@/lib/api/use-crud";
import { queryKeys } from "@/lib/api/query-keys";
import type { ID } from "@/types/common";
import { customersService } from "./customers.service";
import type { Customer, CustomerFilters, CustomerInput } from "./types";

/** Standard CRUD hooks for customers. */
export const customerHooks = makeCrudHooks<Customer, CustomerInput, CustomerFilters>({
  service: customersService,
  keys: queryKeys.customers,
  label: "Customer",
});

/** Ledger key lives under the customers namespace so it invalidates together. */
export const customerLedgerKey = (id: ID) => [...queryKeys.customers.all, "ledger", id] as const;

/** Read-only running ledger for a single customer. */
export function useCustomerLedger(id: ID | undefined) {
  return useQuery({
    queryKey: customerLedgerKey(id ?? ""),
    queryFn: () => customersService.getLedger(id as ID),
    enabled: id !== undefined && id !== null && id !== "",
  });
}
