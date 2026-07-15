/**
 * Unit-of-measure definitions for the inventory system.
 *
 * Products in Karyana / Gala Mandi businesses are traded in mixed units — a bag
 * (thaila) of flour, loose kilograms, pieces, packets, dozens. Each product
 * defines a base unit and (for weight-based goods) a standard bag weight so the
 * backend can convert bags <-> kilograms during sales and stock adjustments.
 */

export const UNIT_TYPES = {
  BAG: "bag",
  KILOGRAM: "kg",
  GRAM: "g",
  PIECE: "piece",
  PACKET: "packet",
  DOZEN: "dozen",
  LITRE: "litre",
  CARTON: "carton",
} as const;

export type UnitType = (typeof UNIT_TYPES)[keyof typeof UNIT_TYPES];

export interface UnitDefinition {
  type: UnitType;
  /** Full name shown in forms. */
  label: string;
  /** Local/Urdu-friendly alias where relevant. */
  aliasUrdu?: string;
  /** Short suffix used in tables and receipts (e.g. "kg"). */
  short: string;
  /** Whether this unit represents weight (enables bag <-> kg conversion). */
  isWeight: boolean;
}

export const UNITS: Record<UnitType, UnitDefinition> = {
  [UNIT_TYPES.BAG]: { type: UNIT_TYPES.BAG, label: "Bag", aliasUrdu: "Thaila", short: "bag", isWeight: false },
  [UNIT_TYPES.KILOGRAM]: { type: UNIT_TYPES.KILOGRAM, label: "Kilogram", short: "kg", isWeight: true },
  [UNIT_TYPES.GRAM]: { type: UNIT_TYPES.GRAM, label: "Gram", short: "g", isWeight: true },
  [UNIT_TYPES.PIECE]: { type: UNIT_TYPES.PIECE, label: "Piece", short: "pc", isWeight: false },
  [UNIT_TYPES.PACKET]: { type: UNIT_TYPES.PACKET, label: "Packet", short: "pkt", isWeight: false },
  [UNIT_TYPES.DOZEN]: { type: UNIT_TYPES.DOZEN, label: "Dozen", short: "dz", isWeight: false },
  [UNIT_TYPES.LITRE]: { type: UNIT_TYPES.LITRE, label: "Litre", short: "L", isWeight: false },
  [UNIT_TYPES.CARTON]: { type: UNIT_TYPES.CARTON, label: "Carton", short: "ctn", isWeight: false },
};

export const UNIT_OPTIONS = Object.values(UNITS).map((u) => ({
  label: u.aliasUrdu ? `${u.label} (${u.aliasUrdu})` : u.label,
  value: u.type,
}));
