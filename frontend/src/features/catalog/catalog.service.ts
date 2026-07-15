import { createCrudService } from "@/lib/api/crud-service";
import { endpoints } from "@/lib/api/endpoints";
import { categoryStore, brandStore, unitStore } from "./catalog.mock";
import type {
  Brand,
  BrandInput,
  CatalogFilters,
  Category,
  CategoryInput,
  Unit,
  UnitInput,
} from "./types";

/**
 * Catalog services (categories, brands, units). Each is a thin CRUD service
 * produced by the shared factory, wired to its endpoint and dev mock store.
 */
export const categoriesService = createCrudService<Category, CategoryInput, CatalogFilters>({
  endpoints: { collection: endpoints.catalog.categories, detail: (id) => `${endpoints.catalog.categories}${id}/` },
  mock: categoryStore,
});

export const brandsService = createCrudService<Brand, BrandInput, CatalogFilters>({
  endpoints: { collection: endpoints.catalog.brands, detail: (id) => `${endpoints.catalog.brands}${id}/` },
  mock: brandStore,
});

export const unitsService = createCrudService<Unit, UnitInput, CatalogFilters>({
  endpoints: { collection: endpoints.catalog.units, detail: (id) => `${endpoints.catalog.units}${id}/` },
  mock: unitStore,
});
