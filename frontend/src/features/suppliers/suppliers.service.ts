import { createCrudService } from "@/lib/api/crud-service";
import { apiGet } from "@/lib/api/client";
import { endpoints } from "@/lib/api/endpoints";
import { env } from "@/config/env";
import type { ID } from "@/types/common";
import { buildSupplierLedger, supplierStore } from "./suppliers.mock";
import type { Supplier, SupplierFilters, SupplierInput, SupplierLedger } from "./types";

/** Supplier service: shared CRUD factory plus the read-only payable ledger. */
const crud = createCrudService<Supplier, SupplierInput, SupplierFilters>({
  endpoints: {
    collection: endpoints.parties.suppliers,
    detail: (id) => endpoints.parties.supplierDetail(id),
  },
  mock: supplierStore,
});

export const suppliersService = {
  ...crud,
  getLedger(id: ID): Promise<SupplierLedger> {
    if (env.useMocks) return buildSupplierLedger(id);
    return apiGet<SupplierLedger>(endpoints.parties.supplierLedger(id));
  },
};
