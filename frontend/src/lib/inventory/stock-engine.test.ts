import { describe, expect, it } from "vitest";
import { UNIT_TYPES } from "@/constants/units";
import {
  describeStock,
  formatStockBreakdown,
  sellableUnits,
  toBaseUnitQuantity,
  toCanonical,
  unitPriceFor,
  UnitConversionError,
  type StockUnitConfig,
} from "./stock-engine";

/**
 * These cases are taken verbatim from the business specification. They are the
 * contract for the whole inventory system — if one breaks, stock is wrong.
 */
const RICE: StockUnitConfig = { baseUnit: UNIT_TYPES.BAG, bagWeightKg: 40 };

describe("stock engine — the specification's worked example", () => {
  // Opening: 2 bags = 80 kg = 80,000 g.
  const opening = toCanonical(2, UNIT_TYPES.BAG, RICE);

  it("opens at 2 bags = 80 kg = 80,000 g", () => {
    expect(opening).toBe(80);
    const s = describeStock(opening, RICE);
    expect(s.totalKg).toBe(80);
    expect(s.totalGrams).toBe(80_000);
    expect(s.bags).toBe(2);
    expect(s.looseKg).toBe(0);
    expect(s.looseGrams).toBe(0);
  });

  it("sells 20 kg -> 60 kg -> 1 bag + 20 kg", () => {
    const after = opening - toCanonical(20, UNIT_TYPES.KILOGRAM, RICE);
    expect(after).toBe(60);
    const s = describeStock(after, RICE);
    expect(s.bags).toBe(1);
    expect(s.looseKg).toBe(20);
    expect(s.looseGrams).toBe(0);
    expect(formatStockBreakdown(s)).toBe("1 bag + 20 kg");
  });

  it("then sells 500 g -> 59.5 kg -> 1 bag + 19 kg + 500 g", () => {
    const after = 60 - toCanonical(500, UNIT_TYPES.GRAM, RICE);
    expect(after).toBe(59.5);
    const s = describeStock(after, RICE);
    expect(s.bags).toBe(1);
    expect(s.looseKg).toBe(19);
    expect(s.looseGrams).toBe(500);
    expect(formatStockBreakdown(s)).toBe("1 bag + 19 kg + 500 g");
  });

  it("then sells 250 g -> 59.25 kg -> 1 bag + 19 kg + 250 g", () => {
    const after = 59.5 - toCanonical(250, UNIT_TYPES.GRAM, RICE);
    expect(after).toBe(59.25);
    const s = describeStock(after, RICE);
    expect(s.bags).toBe(1);
    expect(s.looseKg).toBe(19);
    expect(s.looseGrams).toBe(250);
  });

  it("then sells 1 full bag -> 19.25 kg -> 19 kg + 250 g", () => {
    const after = 59.25 - toCanonical(1, UNIT_TYPES.BAG, RICE);
    expect(after).toBe(19.25);
    const s = describeStock(after, RICE);
    expect(s.bags).toBe(0);
    expect(s.looseKg).toBe(19);
    expect(s.looseGrams).toBe(250);
    expect(formatStockBreakdown(s)).toBe("19 kg + 250 g");
  });
});

describe("stock engine — precision", () => {
  it("keeps one gram exact (the bug that storing bags would cause)", () => {
    // 1 g must be exactly 0.001 kg, not a rounded approximation.
    expect(toCanonical(1, UNIT_TYPES.GRAM, RICE)).toBe(0.001);
  });

  it("does not drift over many small gram sales", () => {
    // 1,000 sales of 1 g must remove exactly 1 kg — no accumulated error.
    let stock = 80;
    for (let i = 0; i < 1000; i += 1) {
      stock = Math.round((stock - toCanonical(1, UNIT_TYPES.GRAM, RICE)) * 1000) / 1000;
    }
    expect(stock).toBe(79);
    expect(describeStock(stock, RICE).totalGrams).toBe(79_000);
  });

  it("renders an awkward bag weight without gram drift", () => {
    // A 33.3 kg bag would break naive float maths; integer grams must not.
    const odd: StockUnitConfig = { baseUnit: UNIT_TYPES.BAG, bagWeightKg: 33.3 };
    const s = describeStock(66.7, odd);
    expect(s.bags).toBe(2);          // 66,700 g / 33,300 g = 2 bags
    expect(s.looseKg).toBe(0);       // remainder 100 g
    expect(s.looseGrams).toBe(100);
  });
});

describe("stock engine — non-bag and counted products", () => {
  const SUGAR: StockUnitConfig = { baseUnit: UNIT_TYPES.KILOGRAM, bagWeightKg: null };
  const MILK: StockUnitConfig = { baseUnit: UNIT_TYPES.PIECE, bagWeightKg: null };

  it("reports loose weight with no bag concept", () => {
    const s = describeStock(12.75, SUGAR);
    expect(s.bags).toBeNull();
    expect(s.looseKg).toBe(12);
    expect(s.looseGrams).toBe(750);
  });

  it("treats counted goods as a plain count", () => {
    const s = describeStock(140, MILK);
    expect(s.isWeightBased).toBe(false);
    expect(s.totalKg).toBeNull();
    expect(s.bags).toBeNull();
    expect(formatStockBreakdown(s)).toBe("140");
  });

  it("refuses to weigh a counted product rather than guessing", () => {
    expect(() => toCanonical(5, UNIT_TYPES.KILOGRAM, MILK)).toThrow(UnitConversionError);
  });

  it("refuses bags when no bag weight is configured", () => {
    expect(() => toCanonical(1, UNIT_TYPES.BAG, SUGAR)).toThrow(UnitConversionError);
  });
});

describe("stock engine — sellable units", () => {
  it("offers bag, kg, and g for a bag-weight product", () => {
    expect(sellableUnits(RICE)).toEqual([UNIT_TYPES.BAG, UNIT_TYPES.KILOGRAM, UNIT_TYPES.GRAM]);
  });

  it("offers only kg and g when there is no bag weight", () => {
    expect(sellableUnits({ baseUnit: UNIT_TYPES.KILOGRAM, bagWeightKg: null }))
      .toEqual([UNIT_TYPES.KILOGRAM, UNIT_TYPES.GRAM]);
  });

  it("offers only its own unit for counted goods", () => {
    expect(sellableUnits({ baseUnit: UNIT_TYPES.PIECE, bagWeightKg: null }))
      .toEqual([UNIT_TYPES.PIECE]);
  });
});

describe("stock engine — pricing", () => {
  it("derives kg and gram prices from a per-bag price", () => {
    // Rs 7,600 per 40 kg bag => Rs 190/kg => Rs 0.19/g.
    expect(unitPriceFor(7600, UNIT_TYPES.BAG, UNIT_TYPES.KILOGRAM, RICE)).toBe(190);
    expect(unitPriceFor(7600, UNIT_TYPES.BAG, UNIT_TYPES.GRAM, RICE)).toBe(0.19);
  });

  it("derives a bag price from a per-kg price", () => {
    expect(unitPriceFor(190, UNIT_TYPES.KILOGRAM, UNIT_TYPES.BAG, RICE)).toBe(7600);
  });

  it("is identity for the same unit", () => {
    expect(unitPriceFor(7600, UNIT_TYPES.BAG, UNIT_TYPES.BAG, RICE)).toBe(7600);
  });
});

describe("stock engine — alternate unit conversion", () => {
  const CONVERSIONS = [
    { alternateUnitLabel: "Carton", conversionRatio: 24 },
    { alternateUnitLabel: "Dozen", conversionRatio: 12 },
  ];

  it("resolves N of an alternate unit to the base unit", () => {
    expect(toBaseUnitQuantity(2, "Carton", CONVERSIONS)).toBe(48);
    expect(toBaseUnitQuantity(1, "Dozen", CONVERSIONS)).toBe(12);
  });

  it("throws for a label with no defined conversion, rather than assuming 1:1", () => {
    expect(() => toBaseUnitQuantity(1, "Pallet", CONVERSIONS)).toThrow(UnitConversionError);
  });
});
