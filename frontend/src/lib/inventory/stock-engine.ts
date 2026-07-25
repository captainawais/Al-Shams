import { UNIT_TYPES, type UnitType } from "@/constants/units";

/**
 * The single source of truth for stock arithmetic.
 *
 * ONE inventory, expressed as ONE number. Bags, kilograms, and grams are three
 * *views* of that number, never three separate stocks — separate counters would
 * inevitably drift apart with no way to say which was right.
 *
 * ---------------------------------------------------------------------------
 * Canonical unit
 * ---------------------------------------------------------------------------
 * For a weight product the canonical quantity is **kilograms**, and a bag is
 * only packaging. This is deliberate and load-bearing:
 *
 *   Storing bags cannot represent grams exactly. 500 g of a 40 kg bag is
 *   0.0125 bags, and 59.5 kg is 1.4875 bags — which rounds at 3dp to 1.488
 *   bags = 59.52 kg. The stock would silently drift by 20 g on a single sale.
 *
 *   Kilograms at 3dp are exact: 0.001 kg IS 1 gram. Every quantity the business
 *   can transact is representable with no rounding at all.
 *
 * For a count product (piece / packet / dozen / carton) the canonical quantity
 * is simply the count.
 *
 * Bags are therefore ALWAYS derived, never stored. That is what makes it
 * impossible for the bag count and the weight to disagree.
 *
 * ---------------------------------------------------------------------------
 * Usage
 * ---------------------------------------------------------------------------
 * Every screen derives its display from `describeStock()`. No component may do
 * its own conversion arithmetic.
 *
 * These functions mirror the Django implementation in
 * `backend/apps/inventory/services.py`. The backend is authoritative for what is
 * *persisted*; this module lets the UI preview and validate without a
 * round-trip. If the two ever disagree, the backend wins.
 */

/** Grams in a kilogram. Named rather than inlined so the intent is unmissable. */
export const GRAMS_PER_KG = 1000;

/** Weights are carried to 3dp, which is exactly one gram. */
const QUANTITY_DP = 3;

/** Round to the stored precision, avoiding float artefacts (0.1 + 0.2). */
export function roundQuantity(value: number): number {
  const factor = 10 ** QUANTITY_DP;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

/** Whether a unit measures weight (and therefore participates in conversion). */
export function isWeightUnit(unit: UnitType): boolean {
  return unit === UNIT_TYPES.KILOGRAM || unit === UNIT_TYPES.GRAM;
}

/**
 * A product's unit configuration.
 *
 * A narrow structural type (not the full Product) so the engine serves the POS
 * cart, stock screens, purchase entry, and returns without dragging a model in.
 */
export interface StockUnitConfig {
  /**
   * How the shopkeeper thinks of this product. For BAG/KG/GRAM this is a
   * *display* preference — storage is always kilograms. For counted goods it is
   * the canonical unit.
   */
  baseUnit: UnitType;
  /** Weight of one bag in kg. Required to show or sell bags. */
  bagWeightKg: number | null;
}

/** Raised when a conversion is not defined — we refuse rather than guess. */
export class UnitConversionError extends Error {
  readonly code: string;
  constructor(message: string, code = "unsupported_unit_conversion") {
    super(message);
    this.name = "UnitConversionError";
    this.code = code;
  }
}

/** Whether this product's stock is measured by weight rather than counted. */
export function isWeightBased(config: StockUnitConfig): boolean {
  return (
    config.baseUnit === UNIT_TYPES.BAG ||
    config.baseUnit === UNIT_TYPES.KILOGRAM ||
    config.baseUnit === UNIT_TYPES.GRAM
  );
}

/**
 * The canonical unit stock is stored in: kilograms for weight products, or the
 * product's own unit for counted goods.
 */
export function canonicalUnit(config: StockUnitConfig): UnitType {
  return isWeightBased(config) ? UNIT_TYPES.KILOGRAM : config.baseUnit;
}

/**
 * Convert `quantity` of `unit` into the canonical stock quantity.
 *
 * This is the rule the whole business rests on, and the reason a cashier never
 * calculates anything: selling 500 g simply removes 0.5 from the kilogram
 * stock; selling 1 bag of a 40 kg product removes 40.
 */
export function toCanonical(quantity: number, unit: UnitType, config: StockUnitConfig): number {
  if (!isWeightBased(config)) {
    if (unit !== config.baseUnit) {
      throw new UnitConversionError(
        `This product is counted in ${config.baseUnit} and cannot be measured in ${unit}.`,
        "not_weight_based",
      );
    }
    return roundQuantity(quantity);
  }

  // Weight product: everything resolves to kilograms.
  switch (unit) {
    case UNIT_TYPES.KILOGRAM:
      return roundQuantity(quantity);
    case UNIT_TYPES.GRAM:
      return roundQuantity(quantity / GRAMS_PER_KG);
    case UNIT_TYPES.BAG: {
      if (!config.bagWeightKg || config.bagWeightKg <= 0) {
        throw new UnitConversionError(
          "This product has no bag weight set, so bags cannot be converted to weight.",
          "missing_bag_weight",
        );
      }
      return roundQuantity(quantity * config.bagWeightKg);
    }
    default:
      throw new UnitConversionError(
        `Cannot convert ${unit} to kilograms for this product.`,
      );
  }
}

/** A stock position broken into the parts a shopkeeper actually recognises. */
export interface StockBreakdown {
  /** The canonical quantity — kg for weight products, a count otherwise. */
  quantity: number;
  isWeightBased: boolean;
  /** Total weight in kg (weight products only). */
  totalKg: number | null;
  /** Total weight in grams (weight products only). */
  totalGrams: number | null;
  /** Whole unopened bags. Null when no bag weight is configured. */
  bags: number | null;
  /** Whole kilograms remaining after the full bags. */
  looseKg: number | null;
  /** Grams remaining after the whole kilograms. */
  looseGrams: number | null;
}

/**
 * Break a canonical stock quantity into bags + loose kg + loose grams.
 *
 * The ONLY place that split is computed. Given 59.25 kg of a 40 kg-bag product
 * it yields 1 bag + 19 kg + 250 g — exactly what the shelf looks like.
 */
export function describeStock(quantity: number, config: StockUnitConfig): StockBreakdown {
  if (!isWeightBased(config)) {
    return {
      quantity: roundQuantity(quantity),
      isWeightBased: false,
      totalKg: null,
      totalGrams: null,
      bags: null,
      looseKg: null,
      looseGrams: null,
    };
  }

  const totalKg = roundQuantity(quantity);
  // Work in integer grams from here: float maths on 59.25 must never render as
  // "19 kg 249 g".
  const totalGrams = Math.round(totalKg * GRAMS_PER_KG);
  const bagWeightKg = config.bagWeightKg;

  // Weight product with no bag concept (e.g. loose sugar): kg + g only.
  if (!bagWeightKg || bagWeightKg <= 0) {
    const wholeKg = Math.trunc(totalGrams / GRAMS_PER_KG);
    return {
      quantity: totalKg,
      isWeightBased: true,
      totalKg,
      totalGrams,
      bags: null,
      looseKg: wholeKg,
      looseGrams: totalGrams - wholeKg * GRAMS_PER_KG,
    };
  }

  // Peel off whole bags, then whole kg, then grams.
  const gramsPerBag = Math.round(bagWeightKg * GRAMS_PER_KG);
  const bags = Math.trunc(totalGrams / gramsPerBag);
  const remainderGrams = totalGrams - bags * gramsPerBag;
  const looseKg = Math.trunc(remainderGrams / GRAMS_PER_KG);
  const looseGrams = remainderGrams - looseKg * GRAMS_PER_KG;

  return {
    quantity: totalKg,
    isWeightBased: true,
    totalKg,
    totalGrams,
    bags,
    looseKg,
    looseGrams,
  };
}

/**
 * An optional, named "sell in N of these at once" convenience for a counted
 * product (e.g. "1 Carton = 24 Piece") — mirrors
 * `apps.catalog.models.ProductUnitConversion` on the backend. Deliberately NOT
 * a `UnitType` — the base unit never changes; this only resolves an
 * alternate-unit quantity to the base unit *before* it's added to a cart or
 * purchase line, which is why it lives in this pure module rather than a
 * component.
 */
export interface AlternateUnitConversion {
  alternateUnitLabel: string;
  conversionRatio: number;
}

/**
 * Resolve "N of `alternateUnitLabel`" to a base-unit quantity, e.g. 2 Carton
 * at a 24 ratio → 48. Throws if the label isn't one of this product's defined
 * conversions — silently falling back to 1:1 would corrupt stock.
 */
export function toBaseUnitQuantity(
  alternateQuantity: number,
  alternateUnitLabel: string,
  conversions: AlternateUnitConversion[],
): number {
  const match = conversions.find((c) => c.alternateUnitLabel === alternateUnitLabel);
  if (!match) {
    throw new UnitConversionError(
      `No conversion is defined for "${alternateUnitLabel}".`,
      "unknown_alternate_unit",
    );
  }
  return roundQuantity(alternateQuantity * match.conversionRatio);
}

/** Units this product may be transacted in. Drives every unit picker. */
export function sellableUnits(config: StockUnitConfig): UnitType[] {
  if (!isWeightBased(config)) return [config.baseUnit];
  // A weight product can always be sold by kg and g; bags need a bag weight.
  return config.bagWeightKg && config.bagWeightKg > 0
    ? [UNIT_TYPES.BAG, UNIT_TYPES.KILOGRAM, UNIT_TYPES.GRAM]
    : [UNIT_TYPES.KILOGRAM, UNIT_TYPES.GRAM];
}

/**
 * Price for one `unit`, given the price of one `priceUnit`.
 *
 * Prices are quoted in whatever unit the shop quotes them in (per bag for rice,
 * per kg for loose sugar); this derives every other unit from that one figure,
 * so a price can never disagree with itself across units.
 */
export function unitPriceFor(
  price: number,
  priceUnit: UnitType,
  targetUnit: UnitType,
  config: StockUnitConfig,
): number {
  if (priceUnit === targetUnit) return price;
  const priceUnitInCanonical = toCanonical(1, priceUnit, config);
  if (priceUnitInCanonical === 0) return 0;
  const pricePerCanonical = price / priceUnitInCanonical;
  const targetInCanonical = toCanonical(1, targetUnit, config);
  return Math.round(pricePerCanonical * targetInCanonical * 100) / 100;
}

/**
 * Render a breakdown the way a shopkeeper reads it: "1 bag + 19 kg + 250 g".
 * Zero components are omitted so an exact 2 bags reads "2 bag", not
 * "2 bag + 0 kg + 0 g".
 */
export function formatStockBreakdown(
  breakdown: StockBreakdown,
  labels: { bag: string; kg: string; g: string } = { bag: "bag", kg: "kg", g: "g" },
): string {
  if (!breakdown.isWeightBased) return String(breakdown.quantity);

  const parts: string[] = [];
  if (breakdown.bags) parts.push(`${breakdown.bags} ${labels.bag}`);
  if (breakdown.looseKg) parts.push(`${breakdown.looseKg} ${labels.kg}`);
  if (breakdown.looseGrams) parts.push(`${breakdown.looseGrams} ${labels.g}`);

  // Everything was zero — say so in the most meaningful unit available.
  if (parts.length === 0) return `0 ${breakdown.bags === null ? labels.kg : labels.bag}`;
  return parts.join(" + ");
}
