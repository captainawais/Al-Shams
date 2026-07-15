import { makeCrudHooks } from "@/lib/api/use-crud";
import { queryKeys } from "@/lib/api/query-keys";
import { brandsService, categoriesService, unitsService } from "./catalog.service";
import type {
  Brand,
  BrandInput,
  CatalogFilters,
  Category,
  CategoryInput,
  Unit,
  UnitInput,
} from "./types";

/** CRUD hooks for each catalog resource, generated from the shared factory. */
export const categoryHooks = makeCrudHooks<Category, CategoryInput, CatalogFilters>({
  service: categoriesService,
  keys: queryKeys.categories,
  label: "Category",
});

export const brandHooks = makeCrudHooks<Brand, BrandInput, CatalogFilters>({
  service: brandsService,
  keys: queryKeys.brands,
  label: "Brand",
});

export const unitHooks = makeCrudHooks<Unit, UnitInput, CatalogFilters>({
  service: unitsService,
  keys: queryKeys.units,
  label: "Unit",
});
