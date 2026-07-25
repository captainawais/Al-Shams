import { createMockStore, mockAudit } from "@/lib/api/mock-store";
import { UNIT_TYPES, UNITS } from "@/constants/units";
import type { Brand, BrandInput, Category, CategoryInput, Unit, UnitInput } from "./types";

/**
 * Development mock stores for catalog resources. Each mirrors a DRF ViewSet so
 * the CRUD service behaves identically against mocks or the real API. Dev-only.
 */

const CATEGORY_SEED: Category[] = [
  { id: 1, name: "Rice", name_ur: "چاول", aliases: ["chawal", "chaval"], description: "Basmati, sella and loose rice", parent_id: null, parent_name: null, sort_order: 0, product_count: 12, ...mockAudit() },
  { id: 2, name: "Flour", name_ur: "آٹا", aliases: ["atta", "aata"], description: "Atta, maida and besan", parent_id: null, parent_name: null, sort_order: 0, product_count: 8, ...mockAudit() },
  { id: 3, name: "Oil & Ghee", name_ur: "تیل و گھی", aliases: ["tel", "ghee", "ghi"], description: "Cooking oil and banaspati", parent_id: null, parent_name: null, sort_order: 0, product_count: 15, ...mockAudit() },
  { id: 4, name: "Sugar", name_ur: "چینی", aliases: ["cheeni", "chini"], description: null, parent_id: null, parent_name: null, sort_order: 0, product_count: 3, ...mockAudit() },
  { id: 5, name: "Pulses", name_ur: "دالیں", aliases: ["daal", "dal", "daalain"], description: "Daal and lentils", parent_id: null, parent_name: null, sort_order: 0, product_count: 18, ...mockAudit() },
  { id: 6, name: "Spices", name_ur: "مصالحہ جات", aliases: ["masala", "masale"], description: "Whole and ground spices", parent_id: null, parent_name: null, sort_order: 0, product_count: 34, ...mockAudit() },
  { id: 7, name: "Tea", name_ur: "چائے", aliases: ["chai", "chaye"], description: null, parent_id: null, parent_name: null, sort_order: 0, product_count: 6, ...mockAudit() },
  { id: 8, name: "Dairy", name_ur: "دودھ کی مصنوعات", aliases: ["doodh", "dodh", "milk"], description: "Milk, cream and butter", parent_id: null, parent_name: null, sort_order: 0, product_count: 9, ...mockAudit() },
];

export const categoryStore = createMockStore<Category, CategoryInput>({
  seed: CATEGORY_SEED,
  searchFields: ["name", "name_ur", "aliases", "description"],
  makeEntity: (input, id) => {
    const parent = input.parent_id
      ? CATEGORY_SEED.find((c) => String(c.id) === String(input.parent_id))
      : null;
    return {
      id,
      name: input.name,
      name_ur: input.name_ur ?? "",
      aliases: input.aliases ?? [],
      description: input.description ?? null,
      parent_id: input.parent_id ?? null,
      parent_name: parent?.name ?? null,
      sort_order: input.sort_order ?? 0,
      product_count: 0,
      ...mockAudit(),
    };
  },
  applyUpdate: (entity, input) => ({
    ...entity,
    ...input,
    description: input.description ?? entity.description,
    updated_at: new Date().toISOString(),
  }),
});

const BRAND_SEED: Brand[] = [
  { id: 1, name: "National", name_ur: "نیشنل", aliases: [], description: "Spices & recipe mixes", sort_order: 0, product_count: 22, ...mockAudit() },
  { id: 2, name: "Dalda", name_ur: "ڈالڈا", aliases: [], description: "Cooking oil & ghee", sort_order: 0, product_count: 11, ...mockAudit() },
  { id: 3, name: "Sunridge", name_ur: "سن رج", aliases: [], description: "Flour & rice", sort_order: 0, product_count: 7, ...mockAudit() },
  { id: 4, name: "Tapal", name_ur: "ٹاپال", aliases: [], description: "Tea", sort_order: 0, product_count: 5, ...mockAudit() },
  { id: 5, name: "Olpers", name_ur: "اولپرز", aliases: [], description: "Dairy", sort_order: 0, product_count: 6, ...mockAudit() },
  { id: 6, name: "Sona", name_ur: "سونا", aliases: [], description: "Basmati rice", sort_order: 0, product_count: 4, ...mockAudit() },
];

export const brandStore = createMockStore<Brand, BrandInput>({
  seed: BRAND_SEED,
  searchFields: ["name", "name_ur", "description"],
  makeEntity: (input, id) => ({
    id,
    name: input.name,
    name_ur: input.name_ur ?? "",
    aliases: input.aliases ?? [],
    description: input.description ?? null,
    sort_order: input.sort_order ?? 0,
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
