import { createMockStore, mockAudit } from "@/lib/api/mock-store";
import { UNIT_TYPES, UNITS } from "@/constants/units";
import type { Brand, BrandInput, Category, CategoryInput, Unit, UnitInput } from "./types";

/**
 * Development mock stores for catalog resources. Each mirrors a DRF ViewSet so
 * the CRUD service behaves identically against mocks or the real API. Dev-only.
 */

const CATEGORY_SEED: Category[] = [
  { id: 1, name: "Rice", description: "Basmati, sella and loose rice", product_count: 12, ...mockAudit() },
  { id: 2, name: "Flour", description: "Atta, maida and besan", product_count: 8, ...mockAudit() },
  { id: 3, name: "Oil & Ghee", description: "Cooking oil and banaspati", product_count: 15, ...mockAudit() },
  { id: 4, name: "Sugar", description: null, product_count: 3, ...mockAudit() },
  { id: 5, name: "Pulses", description: "Daal and lentils", product_count: 18, ...mockAudit() },
  { id: 6, name: "Spices", description: "Whole and ground spices", product_count: 34, ...mockAudit() },
  { id: 7, name: "Tea", description: null, product_count: 6, ...mockAudit() },
  { id: 8, name: "Dairy", description: "Milk, cream and butter", product_count: 9, ...mockAudit() },
];

export const categoryStore = createMockStore<Category, CategoryInput>({
  seed: CATEGORY_SEED,
  searchFields: ["name", "description"],
  makeEntity: (input, id) => ({
    id,
    name: input.name,
    description: input.description ?? null,
    product_count: 0,
    ...mockAudit(),
  }),
  applyUpdate: (entity, input) => ({
    ...entity,
    ...input,
    description: input.description ?? entity.description,
    updated_at: new Date().toISOString(),
  }),
});

const BRAND_SEED: Brand[] = [
  { id: 1, name: "National", description: "Spices & recipe mixes", product_count: 22, ...mockAudit() },
  { id: 2, name: "Dalda", description: "Cooking oil & ghee", product_count: 11, ...mockAudit() },
  { id: 3, name: "Sunridge", description: "Flour & rice", product_count: 7, ...mockAudit() },
  { id: 4, name: "Tapal", description: "Tea", product_count: 5, ...mockAudit() },
  { id: 5, name: "Olpers", description: "Dairy", product_count: 6, ...mockAudit() },
  { id: 6, name: "Sona", description: "Basmati rice", product_count: 4, ...mockAudit() },
];

export const brandStore = createMockStore<Brand, BrandInput>({
  seed: BRAND_SEED,
  searchFields: ["name", "description"],
  makeEntity: (input, id) => ({
    id,
    name: input.name,
    description: input.description ?? null,
    product_count: 0,
    ...mockAudit(),
  }),
  applyUpdate: (entity, input) => ({
    ...entity,
    ...input,
    description: input.description ?? entity.description,
    updated_at: new Date().toISOString(),
  }),
});

const UNIT_SEED: Unit[] = Object.values(UNITS).map((def, index) => ({
  id: index + 1,
  name: def.label,
  short_code: def.short,
  unit_type: def.type,
  is_weight: def.isWeight,
  ...mockAudit(),
}));

export const unitStore = createMockStore<Unit, UnitInput>({
  seed: UNIT_SEED,
  searchFields: ["name", "short_code"],
  makeEntity: (input, id) => ({
    id,
    name: input.name,
    short_code: input.short_code,
    unit_type: input.unit_type ?? UNIT_TYPES.PIECE,
    is_weight: input.is_weight ?? false,
    ...mockAudit(),
  }),
  applyUpdate: (entity, input) => ({
    ...entity,
    ...input,
    updated_at: new Date().toISOString(),
  }),
});
