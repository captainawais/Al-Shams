import { createCrudService } from "@/lib/api/crud-service";
import { apiGet, apiPost } from "@/lib/api/client";
import { endpoints } from "@/lib/api/endpoints";
import { env } from "@/config/env";
import type { ID } from "@/types/common";
import { buildCustomerLedger, buildCustomerSummary, customerStore, mergeCustomer } from "./customers.mock";
import type { Customer, CustomerFilters, CustomerInput, CustomerLedger, CustomerSummary } from "./types";

/**
 * Customer service: standard CRUD from the shared factory, plus a ledger
 * endpoint. The ledger is read-only aggregate data computed by the backend.
 */
const crud = createCrudService<Customer, CustomerInput, CustomerFilters>({
  endpoints: {
    collection: endpoints.parties.customers,
    detail: (id) => endpoints.parties.customerDetail(id),
  },
  mock: customerStore,
});

export const customersService = {
  ...crud,
  getLedger(id: ID): Promise<CustomerLedger> {
    if (env.useMocks) return buildCustomerLedger(id);
    return apiGet<CustomerLedger>(endpoints.parties.customerLedger(id));
  },

  getSummary(id: ID): Promise<CustomerSummary> {
    if (env.useMocks) return buildCustomerSummary(id);
    return apiGet<CustomerSummary>(endpoints.parties.customerSummary(id));
  },

  /** Merge `sourceId` into `id` — the source's sales and ledger move over, balances sum. */
  merge(id: ID, sourceId: ID): Promise<Customer> {
    if (env.useMocks) return mergeCustomer(id, sourceId);
    return apiPost<Customer>(endpoints.parties.customerMerge(id), { source_id: sourceId });
  },
};
