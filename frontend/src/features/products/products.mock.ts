import { createMockStore, mockAudit } from "@/lib/api/mock-store";
import { UNIT_TYPES } from "@/constants/units";
import type { Product, ProductInput, StockStatus } from "./types";

/**
 * Development mock store for the products module, seeded with a realistic
 * Karyana / wholesale catalog. Only used when `env.useMocks` is true.
 */

/** Stock status is derived, never stored — it must always agree with stock. */
export function deriveStatus(stock: number, min: number): StockStatus {
  if (stock <= 0) return "out_of_stock";
  if (stock <= min) return "low_stock";
  return "in_stock";
}

interface Seed {
  sku: string;
  name: string;
  name_ur: string;
  aliases: string[];
  category: string;
  brand: string | null;
  unit: (typeof UNIT_TYPES)[keyof typeof UNIT_TYPES];
  bagWeight: number | null;
  purchase: number;
  wholesale: number;
  retail: number;
  stock: number;
  min: number;
}

const SEED: Seed[] = [
  { sku: "RICE-001", name: "Sona Basmati Rice", name_ur: "سونا باسمتی چاول", aliases: ["basmati chawal", "sona chawal"], category: "Rice", brand: "Sona", unit: UNIT_TYPES.BAG, bagWeight: 40, purchase: 6800, wholesale: 7200, retail: 7600, stock: 120, min: 20 },
  { sku: "ATTA-020", name: "Sunridge Chakki Atta 20kg", name_ur: "سن رج چکی آٹا ۲۰ کلو", aliases: ["chakki atta", "aata"], category: "Flour", brand: "Sunridge", unit: UNIT_TYPES.BAG, bagWeight: 20, purchase: 1980, wholesale: 2150, retail: 2300, stock: 64, min: 25 },
  { sku: "OIL-005", name: "Dalda Cooking Oil 5L", name_ur: "ڈالڈا کوکنگ آئل ۵ لیٹر", aliases: ["cooking oil", "tel"], category: "Oil & Ghee", brand: "Dalda", unit: UNIT_TYPES.CARTON, bagWeight: null, purchase: 5400, wholesale: 5700, retail: 6000, stock: 6, min: 15 },
  { sku: "SUG-001", name: "White Sugar (loose)", name_ur: "سفید چینی (کھلی)", aliases: ["cheeni", "chini"], category: "Sugar", brand: null, unit: UNIT_TYPES.KILOGRAM, bagWeight: null, purchase: 140, wholesale: 150, retail: 158, stock: 850, min: 100 },
  { sku: "DAAL-CH1", name: "Chana Daal", name_ur: "چنے کی دال", aliases: ["chana dal", "daal chana"], category: "Pulses", brand: null, unit: UNIT_TYPES.BAG, bagWeight: 25, purchase: 4200, wholesale: 4500, retail: 4800, stock: 4, min: 10 },
  { sku: "CHIL-100", name: "Red Chilli Powder", name_ur: "لال مرچ پاؤڈر", aliases: ["lal mirch", "mirch powder"], category: "Spices", brand: "National", unit: UNIT_TYPES.KILOGRAM, bagWeight: null, purchase: 520, wholesale: 560, retail: 620, stock: 2, min: 20 },
  { sku: "RICE-LOO", name: "Basmati Rice (loose)", name_ur: "باسمتی چاول (کھلا)", aliases: ["chawal", "basmati chawal"], category: "Rice", brand: null, unit: UNIT_TYPES.KILOGRAM, bagWeight: null, purchase: 165, wholesale: 178, retail: 190, stock: 0, min: 50 },
  { sku: "TEA-950", name: "Tapal Danedar 950g", name_ur: "ٹاپال دانیدار ۹۵۰ گرام", aliases: ["chai", "danedar"], category: "Tea", brand: "Tapal", unit: UNIT_TYPES.PACKET, bagWeight: null, purchase: 1150, wholesale: 1240, retail: 1350, stock: 88, min: 30 },
  { sku: "GHEE-1K", name: "Banaspati Ghee 1kg", name_ur: "بناسپتی گھی ۱ کلو", aliases: ["ghee", "ghi"], category: "Oil & Ghee", brand: "Dalda", unit: UNIT_TYPES.PIECE, bagWeight: null, purchase: 560, wholesale: 600, retail: 650, stock: 210, min: 40 },
  { sku: "SALT-800", name: "National Iodized Salt 800g", name_ur: "نیشنل آیوڈین والا نمک ۸۰۰ گرام", aliases: ["namak", "salt"], category: "Spices", brand: "National", unit: UNIT_TYPES.PACKET, bagWeight: null, purchase: 55, wholesale: 62, retail: 70, stock: 320, min: 60 },
  { sku: "MAAS-25", name: "Maash Daal", name_ur: "ماش کی دال", aliases: ["maash dal", "urad dal"], category: "Pulses", brand: null, unit: UNIT_TYPES.BAG, bagWeight: 25, purchase: 6100, wholesale: 6500, retail: 6900, stock: 18, min: 8 },
  { sku: "MILK-1L", name: "Olpers Milk 1L", name_ur: "اولپرز دودھ ۱ لیٹر", aliases: ["doodh", "milk"], category: "Dairy", brand: "Olpers", unit: UNIT_TYPES.PIECE, bagWeight: null, purchase: 260, wholesale: 275, retail: 290, stock: 140, min: 48 },
];

const PRODUCT_SEED: Product[] = SEED.map((seed, index) => ({
  id: index + 1,
  sku: seed.sku,
  name: seed.name,
  name_ur: seed.name_ur,
  aliases: seed.aliases,
  category_id: index + 100,
  category_name: seed.category,
  brand_id: seed.brand ? index + 200 : null,
  brand_name: seed.brand,
  base_unit: seed.unit,
  bag_weight_kg: seed.bagWeight,
  purchase_price: seed.purchase,
  wholesale_price: seed.wholesale,
  retail_price: seed.retail,
  stock: seed.stock,
  min_stock: seed.min,
  status: deriveStatus(seed.stock, seed.min),
  image_url: null,
  description: null,
  ...mockAudit(),
}));

export const productStore = createMockStore<Product, ProductInput>({
  seed: PRODUCT_SEED,
  searchFields: ["name", "name_ur", "aliases", "sku", "category_name", "brand_name"],
  extraFilter: (product, params) => {
    if (params.status && product.status !== params.status) return false;
    if (params.category_id && String(product.category_id) !== String(params.category_id)) return false;
    return true;
  },
  makeEntity: (input, id) => ({
    id,
    sku: input.sku,
    name: input.name,
    name_ur: input.name_ur ?? "",
    aliases: input.aliases ?? [],
    category_id: input.category_id,
    category_name: null,
    brand_id: input.brand_id,
    brand_name: null,
    base_unit: input.base_unit,
    bag_weight_kg: input.bag_weight_kg,
    purchase_price: input.purchase_price,
    wholesale_price: input.wholesale_price,
    retail_price: input.retail_price,
    // New products start with no stock; stock only moves via purchases/adjustments.
    stock: 0,
    min_stock: input.min_stock,
    status: deriveStatus(0, input.min_stock),
    image_url: null,
    description: input.description ?? null,
    ...mockAudit(),
  }),
  applyUpdate: (entity, input) => {
    const next = { ...entity, ...input, updated_at: new Date().toISOString() };
    // Keep the derived status consistent when min_stock changes.
    return { ...next, status: deriveStatus(next.stock, next.min_stock) };
  },
});
