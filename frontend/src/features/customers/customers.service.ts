import { createCrudService } from "@/lib/api/crud-service";
import { apiGet } from "@/lib/api/client";
import { endpoints } from "@/lib/api/endpoints";
import { env } from "@/config/env";
import type { ID } from "@/types/common";
import { buildCustomerLedger, customerStore } from "./customers.mock";
import type { Customer, CustomerFilters, CustomerInput, CustomerLedger } from "./types";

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
};
