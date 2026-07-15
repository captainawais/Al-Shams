import { createMockStore, mockAudit, type MockListParams } from "@/lib/api/mock-store";
import { UNIT_TYPES } from "@/constants/units";
import type { Page } from "@/lib/api/types";
import { describeStock, roundQuantity, toCanonical } from "@/lib/inventory/stock-engine";
import { productStore } from "@/features/products/products.mock";
import { deriveStatus } from "@/features/products/products.mock";
import type {
  StockAdjustmentInput,
  StockItem,
  StockMovement,
  Warehouse,
  WarehouseInput,
} from "./types";

/** Dev mocks for inventory. Stock positions derive from the product catalog. */

const WAREHOUSE_SEED: Warehouse[] = [
  { id: 1, name: "Main Store", code: "WH-MAIN", address: "Shop 4, Jodia Bazar", city: "Karachi", is_default: true, product_count: 12, stock_value: 3_120_000, ...mockAudit() },
  { id: 2, name: "Godown A", code: "WH-GDA", address: "Plot 22, SITE", city: "Karachi", is_default: false, product_count: 8, stock_value: 1_700_000, ...mockAudit() },
];

export const warehouseStore = createMockStore<Warehouse, WarehouseInput>({
  seed: WAREHOUSE_SEED,
  searchFields: ["name", "code", "city"],
  makeEntity: (input, id) => ({
    id,
    name: input.name,
    code: input.code,
    address: input.address ?? null,
    city: input.city ?? null,
    is_default: input.is_default,
    product_count: 0,
    stock_value: 0,
    ...mockAudit(),
  }),
  applyUpdate: (entity, input) => ({ ...entity, ...input, updated_at: new Date().toISOString() }),
});

/**
 * Build live stock positions from the product catalog (default warehouse).
 *
 * `product.stock` is stored in the product's base unit (how the shopkeeper
 * thinks), so it is converted to the canonical unit here — exactly as the real
 * API returns it. Every derived field comes from the shared stock engine, so
 * the mock and the backend cannot drift apart.
 */
function buildStockItems(): StockItem[] {
  return productStore.raw().map((product, index) => {
    const config = { baseUnit: product.base_unit, bagWeightKg: product.bag_weight_kg };

    // Canonical quantity (kg for weight goods, a count otherwise).
    let quantity = toCanonical(product.stock, product.base_unit, config);
    // Leave a realistic opened-bag remainder on some rows: 16 kg out of a bag.
    if (product.base_unit === UNIT_TYPES.BAG && index % 3 === 0) {
      quantity = roundQuantity(quantity + 16);
    }

    const breakdown = describeStock(quantity, config);
    const minStockCanonical = toCanonical(product.min_stock, product.base_unit, config);

    return {
      id: product.id,
      product_id: product.id,
      sku: product.sku,
      product_name: product.name,
      warehouse_id: 1,
      warehouse_name: "Main Store",
      base_unit: product.base_unit,
      bag_weight_kg: product.bag_weight_kg,
      is_weight_based: breakdown.isWeightBased,
      bags: breakdown.bags,
      loose_kg: breakdown.looseKg,
      loose_grams: breakdown.looseGrams,
      total_grams: breakdown.totalGrams,
      quantity,
      min_stock: product.min_stock,
      // Compared in canonical units — a raw comparison would misreport status.
      status: deriveStatus(quantity, minStockCanonical),
      stock_value: Math.round(quantity * pricePerCanonical(product)),
      last_movement_at: new Date().toISOString(),
    };
  });
}

/**
 * Purchase price per canonical unit. `purchase_price` is quoted per base unit
 * (per bag for rice) while quantity is canonical (kg), so valuing without this
 * would price a 40 kg bag as if it were one kilogram.
 */
function pricePerCanonical(product: { base_unit: string; bag_weight_kg: number | null; purchase_price: number }): number {
  if (product.base_unit === UNIT_TYPES.BAG && product.bag_weight_kg) {
    return product.purchase_price / product.bag_weight_kg;
  }
  if (product.base_unit === UNIT_TYPES.GRAM) return product.purchase_price * 1000;
  return product.purchase_price;
}

function delay<T>(value: T, ms = 350): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(value), ms));
}

export const inventoryMock = {
  listStock(params: MockListParams): Promise<Page<StockItem>> {
    const page = Number(params.page ?? 1);
    const pageSize = Number(params.pageSize ?? 10);
    const search = String(params.search ?? "").trim().toLowerCase();

    const rows = buildStockItems().filter((item) => {
      const matchesSearch =
        !search ||
        item.product_name.toLowerCase().includes(search) ||
        item.sku.toLowerCase().includes(search);
      const matchesStatus = !params.status || item.status === params.status;
      const matchesWarehouse =
        !params.warehouse_id || String(item.warehouse_id) === String(params.warehouse_id);
      return matchesSearch && matchesStatus && matchesWarehouse;
    });

    const start = (page - 1) * pageSize;
    return delay({
      items: rows.slice(start, start + pageSize),
      total: rows.length,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(rows.length / pageSize)),
    });
  },

  listMovements(params: MockListParams): Promise<Page<StockMovement>> {
    const page = Number(params.page ?? 1);
    const pageSize = Number(params.pageSize ?? 10);
    const search = String(params.search ?? "").trim().toLowerCase();

    const products = productStore.raw();
    // Annotate the literal directly so `type`/`unit` keep their literal types.
    const allMovements: StockMovement[] = [
      { id: 1, date: "2026-07-14T09:12:00Z", product_id: 1, product_name: "Sona Basmati Rice", sku: "RICE-001", warehouse_name: "Main Store", type: "purchase", quantity: 60, unit: UNIT_TYPES.BAG, reference: "PO-3390", balance_after: 120, performed_by: "Bilal Ahmed", note: null },
      { id: 2, date: "2026-07-14T11:40:00Z", product_id: 1, product_name: "Sona Basmati Rice", sku: "RICE-001", warehouse_name: "Main Store", type: "sale", quantity: -4, unit: UNIT_TYPES.BAG, reference: "INV-24817", balance_after: 116, performed_by: "Usman Ali", note: null },
      { id: 3, date: "2026-07-14T13:05:00Z", product_id: 4, product_name: "White Sugar (loose)", sku: "SUG-001", warehouse_name: "Main Store", type: "sale", quantity: -25, unit: UNIT_TYPES.KILOGRAM, reference: "INV-24816", balance_after: 850, performed_by: "Usman Ali", note: null },
      { id: 4, date: "2026-07-13T16:22:00Z", product_id: 6, product_name: "Red Chilli Powder", sku: "CHIL-100", warehouse_name: "Main Store", type: "damage", quantity: -3, unit: UNIT_TYPES.KILOGRAM, reference: null, balance_after: 2, performed_by: "Haji Muhammad Shams", note: "Water damage in storage" },
      { id: 5, date: "2026-07-13T10:00:00Z", product_id: 5, product_name: "Chana Daal", sku: "DAAL-CH1", warehouse_name: "Main Store", type: "adjustment_out", quantity: -2, unit: UNIT_TYPES.BAG, reference: null, balance_after: 4, performed_by: "Haji Muhammad Shams", note: "Physical count correction" },
      { id: 6, date: "2026-07-12T15:30:00Z", product_id: 7, product_name: "Basmati Rice (loose)", sku: "RICE-LOO", warehouse_name: "Main Store", type: "sale", quantity: -40, unit: UNIT_TYPES.KILOGRAM, reference: "INV-24790", balance_after: 0, performed_by: "Usman Ali", note: null },
      { id: 7, date: "2026-07-12T09:15:00Z", product_id: 2, product_name: "Sunridge Chakki Atta 20kg", sku: "ATTA-020", warehouse_name: "Godown A", type: "transfer_in", quantity: 30, unit: UNIT_TYPES.BAG, reference: "TRF-0021", balance_after: 64, performed_by: "Bilal Ahmed", note: null },
      { id: 8, date: "2026-07-11T14:48:00Z", product_id: 3, product_name: "Dalda Cooking Oil 5L", sku: "OIL-005", warehouse_name: "Main Store", type: "sale_return", quantity: 2, unit: UNIT_TYPES.CARTON, reference: "SR-0091", balance_after: 6, performed_by: "Usman Ali", note: "Customer returned unopened" },
    ];

    const seed = allMovements.filter((m) => products.some((p) => String(p.id) === String(m.product_id)));

    const rows = seed.filter((m) => {
      const matchesSearch =
        !search || m.product_name.toLowerCase().includes(search) || m.sku.toLowerCase().includes(search) ||
        (m.reference ?? "").toLowerCase().includes(search);
      const matchesType = !params.type || m.type === params.type;
      const matchesProduct = !params.product_id || String(m.product_id) === String(params.product_id);
      return matchesSearch && matchesType && matchesProduct;
    });

    const start = (page - 1) * pageSize;
    return delay({
      items: rows.slice(start, start + pageSize),
      total: rows.length,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(rows.length / pageSize)),
    });
  },

  /**
   * Apply an adjustment to the mock product store so the change is visible
   * across stock, products, and the POS — mirroring a real backend write.
   */
  createAdjustment(input: StockAdjustmentInput): Promise<StockMovement> {
    const product = productStore.raw().find((p) => String(p.id) === String(input.product_id));
    if (!product) return Promise.reject(new Error("Product not found"));

    const config = { baseUnit: product.base_unit, bagWeightKg: product.bag_weight_kg };

    // Conversion is delegated to the shared engine — the mock must never carry
    // its own copy of the bag/kg/g rule, or it would drift from the backend.
    const deltaCanonical = toCanonical(input.quantity, input.unit, config);
    const currentCanonical = toCanonical(product.stock, product.base_unit, config);
    const newCanonical = Math.max(0, roundQuantity(currentCanonical + deltaCanonical));

    // `product.stock` is held in base units, so convert the result back.
    const kgPerBase = toCanonical(1, product.base_unit, config);
    const newStock = roundQuantity(kgPerBase === 0 ? newCanonical : newCanonical / kgPerBase);
    product.stock = newStock;
    product.status = deriveStatus(newStock, product.min_stock);

    return delay({
      id: Date.now(),
      date: new Date().toISOString(),
      product_id: product.id,
      product_name: product.name,
      sku: product.sku,
      warehouse_name: "Main Store",
      type: input.quantity >= 0 ? "adjustment_in" : "adjustment_out",
      quantity: input.quantity,
      unit: input.unit,
      reference: null,
      balance_after: newStock,
      performed_by: "You",
      note: input.note ?? null,
    } as StockMovement);
  },
};
