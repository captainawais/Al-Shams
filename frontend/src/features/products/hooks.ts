import { makeCrudHooks } from "@/lib/api/use-crud";
import { queryKeys } from "@/lib/api/query-keys";
import { productsService } from "./products.service";
import type { Product, ProductFilters, ProductInput } from "./types";

/** Standard CRUD hooks for products. */
export const productHooks = makeCrudHooks<Product, ProductInput, ProductFilters>({
  service: productsService,
  keys: queryKeys.products,
  label: "Product",
});

/**
 * Paginated product list. Exposed under a stable name because it is consumed
 * outside the catalog module (e.g. the POS product grid).
 */
export const useProducts = productHooks.useList;
