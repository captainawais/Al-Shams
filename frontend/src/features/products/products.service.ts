import { createCrudService } from "@/lib/api/crud-service";
import { endpoints } from "@/lib/api/endpoints";
import { productStore } from "./products.mock";
import type { Product, ProductFilters, ProductInput } from "./types";

/**
 * Products service — the boundary between the catalog UI and the backend.
 * Built from the shared CRUD factory, which maps UI filters to DRF query
 * params and normalises the paginated response.
 */
export const productsService = createCrudService<Product, ProductInput, ProductFilters>({
  endpoints: {
    collection: endpoints.catalog.products,
    detail: (id) => endpoints.catalog.productDetail(id),
  },
  mock: productStore,
});
