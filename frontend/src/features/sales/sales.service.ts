import { apiGet } from "@/lib/api/client";
import { endpoints } from "@/lib/api/endpoints";
import { env } from "@/config/env";
import { toPage } from "@/lib/api/pagination";
import type { Page, PaginatedResponse } from "@/lib/api/types";
import type { ID } from "@/types/common";
import { salesMock } from "./sales.mock";
import type { Sale, SaleDetail, SaleFilters, SalesReturn, SalesReturnFilters } from "./types";

/**
 * Sales service. Invoices are created by the POS (`posService.checkout`), so
 * this module is read-oriented: listing, detail, and returns.
 */
export const salesService = {
  async list(filters: SaleFilters = {}): Promise<Page<Sale>> {
    if (env.useMocks) return salesMock.list(filters);
    const page = filters.page ?? 1;
    const pageSize = filters.pageSize ?? 10;
    const response = await apiGet<PaginatedResponse<Sale>>(endpoints.sales.orders, {
      params: {
        page,
        page_size: pageSize,
        search: filters.search || undefined,
        payment_status: filters.payment_status || undefined,
        status: filters.status || undefined,
        customer: filters.customer_id || undefined,
      },
    });
    return toPage(response, page, pageSize);
  },

  get(id: ID): Promise<SaleDetail> {
    if (env.useMocks) return salesMock.get(id);
    return apiGet<SaleDetail>(endpoints.sales.orderDetail(id));
  },

  async listReturns(filters: SalesReturnFilters = {}): Promise<Page<SalesReturn>> {
    if (env.useMocks) return salesMock.listReturns(filters);
    const page = filters.page ?? 1;
    const pageSize = filters.pageSize ?? 10;
    const response = await apiGet<PaginatedResponse<SalesReturn>>(endpoints.sales.returns, {
      params: {
        page,
        page_size: pageSize,
        search: filters.search || undefined,
        status: filters.status || undefined,
      },
    });
    return toPage(response, page, pageSize);
  },
};
