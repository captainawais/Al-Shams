import { useCallback, useMemo, useReducer } from "react";
import type { UnitType } from "@/constants/units";
import type { ID } from "@/types/common";
import type { Product } from "@/features/products/types";
import type { CartLine, PriceTier } from "../types";
import { computeTotals } from "../utils/cart-math";

/**
 * POS cart state.
 *
 * Implemented with a reducer because cart mutations are numerous and
 * interdependent (add/merge, quantity, unit, price tier). A reducer keeps every
 * transition explicit and testable, and prevents the stale-closure bugs that
 * plague multi-setState carts on a fast keyboard-driven screen.
 */
interface CartState {
  lines: CartLine[];
  orderDiscount: number;
  taxRate: number;
  priceTier: PriceTier;
}

type CartAction =
  | { type: "ADD"; product: Product; unit: UnitType; quantity: number }
  | { type: "REMOVE"; lineId: string }
  | { type: "SET_QUANTITY"; lineId: string; quantity: number }
  | { type: "SET_UNIT"; lineId: string; unit: UnitType; unitPrice: number }
  | { type: "SET_PRICE"; lineId: string; unitPrice: number }
  | { type: "SET_LINE_DISCOUNT"; lineId: string; discount: number }
  | { type: "SET_ORDER_DISCOUNT"; amount: number }
  | { type: "SET_TAX_RATE"; rate: number }
  | { type: "SET_PRICE_TIER"; tier: PriceTier }
  | { type: "CLEAR" };

const initialState: CartState = {
  lines: [],
  orderDiscount: 0,
  taxRate: 0,
  priceTier: "retail",
};

/**
 * Price for a product at a given tier and unit.
 *
 * A tier price of 0 means the owner never set one for this product — falls
 * back to the retail price rather than charging nothing.
 */
export function priceFor(product: Product, tier: PriceTier, unit: UnitType): number {
  const tierPrice = tier === "wholesale" ? product.wholesale_price : tier === "vip" ? product.vip_price : 0;
  const base = tier === "retail" ? product.retail_price : tierPrice || product.retail_price;
  // A bag-tracked product priced per bag; selling loose kg derives a per-kg rate.
  if (unit === "kg" && product.base_unit === "bag" && product.bag_weight_kg && product.bag_weight_kg > 0) {
    return Math.round((base / product.bag_weight_kg) * 100) / 100;
  }
  return base;
}

function makeLineId(productId: ID, unit: UnitType): string {
  return `${productId}:${unit}`;
}

function cartReducer(state: CartState, action: CartAction): CartState {
  switch (action.type) {
    case "ADD": {
      const lineId = makeLineId(action.product.id, action.unit);
      const existing = state.lines.find((l) => l.lineId === lineId);
      // Adding the same product+unit merges into the existing line.
      if (existing) {
        return {
          ...state,
          lines: state.lines.map((l) =>
            l.lineId === lineId ? { ...l, quantity: l.quantity + action.quantity } : l
          ),
        };
      }
      const line: CartLine = {
        lineId,
        productId: action.product.id,
        sku: action.product.sku,
        name: action.product.name,
        unit: action.unit,
        baseUnit: action.product.base_unit,
        bagWeightKg: action.product.bag_weight_kg,
        quantity: action.quantity,
        unitPrice: priceFor(action.product, state.priceTier, action.unit),
        retailPrice: priceFor(action.product, "retail", action.unit),
        wholesalePrice: priceFor(action.product, "wholesale", action.unit),
        vipPrice: priceFor(action.product, "vip", action.unit),
        discount: 0,
        availableStock: action.product.stock,
      };
      return { ...state, lines: [...state.lines, line] };
    }

    case "REMOVE":
      return { ...state, lines: state.lines.filter((l) => l.lineId !== action.lineId) };

    case "SET_QUANTITY":
      return {
        ...state,
        lines: state.lines.map((l) =>
          l.lineId === action.lineId ? { ...l, quantity: Math.max(0.001, action.quantity) } : l
        ),
      };

    case "SET_UNIT": {
      // Changing unit changes the line identity; guard against colliding lines.
      const target = state.lines.find((l) => l.lineId === action.lineId);
      if (!target) return state;
      const newId = makeLineId(target.productId, action.unit);
      if (state.lines.some((l) => l.lineId === newId && l.lineId !== action.lineId)) return state;
      return {
        ...state,
        lines: state.lines.map((l) =>
          l.lineId === action.lineId
            ? { ...l, lineId: newId, unit: action.unit, unitPrice: action.unitPrice }
            : l
        ),
      };
    }

    case "SET_PRICE":
      return {
        ...state,
        lines: state.lines.map((l) =>
          l.lineId === action.lineId ? { ...l, unitPrice: Math.max(0, action.unitPrice) } : l
        ),
      };

    case "SET_LINE_DISCOUNT":
      return {
        ...state,
        lines: state.lines.map((l) =>
          l.lineId === action.lineId ? { ...l, discount: Math.max(0, action.discount) } : l
        ),
      };

    case "SET_ORDER_DISCOUNT":
      return { ...state, orderDiscount: Math.max(0, action.amount) };

    case "SET_TAX_RATE":
      return { ...state, taxRate: Math.max(0, action.rate) };

    case "SET_PRICE_TIER":
      // Switching tier reprices every line from its stored tier prices.
      return {
        ...state,
        priceTier: action.tier,
        lines: state.lines.map((l) => ({
          ...l,
          unitPrice:
            action.tier === "wholesale" ? l.wholesalePrice : action.tier === "vip" ? l.vipPrice : l.retailPrice,
        })),
      };

    case "CLEAR":
      return { ...initialState, taxRate: state.taxRate, priceTier: state.priceTier };

    default:
      return state;
  }
}

/** Cart controller exposing memoised totals and stable action callbacks. */
export function useCart() {
  const [state, dispatch] = useReducer(cartReducer, initialState);

  const totals = useMemo(
    () => computeTotals(state.lines, state.orderDiscount, state.taxRate),
    [state.lines, state.orderDiscount, state.taxRate]
  );

  const addProduct = useCallback(
    (product: Product, unit: UnitType, quantity = 1) => dispatch({ type: "ADD", product, unit, quantity }),
    []
  );
  const removeLine = useCallback((lineId: string) => dispatch({ type: "REMOVE", lineId }), []);
  const setQuantity = useCallback(
    (lineId: string, quantity: number) => dispatch({ type: "SET_QUANTITY", lineId, quantity }),
    []
  );
  const setUnit = useCallback(
    (lineId: string, unit: UnitType, unitPrice: number) => dispatch({ type: "SET_UNIT", lineId, unit, unitPrice }),
    []
  );
  const setPrice = useCallback(
    (lineId: string, unitPrice: number) => dispatch({ type: "SET_PRICE", lineId, unitPrice }),
    []
  );
  const setLineDiscount = useCallback(
    (lineId: string, discount: number) => dispatch({ type: "SET_LINE_DISCOUNT", lineId, discount }),
    []
  );
  const setOrderDiscount = useCallback((amount: number) => dispatch({ type: "SET_ORDER_DISCOUNT", amount }), []);
  const setTaxRate = useCallback((rate: number) => dispatch({ type: "SET_TAX_RATE", rate }), []);
  const setPriceTier = useCallback((tier: PriceTier) => dispatch({ type: "SET_PRICE_TIER", tier }), []);
  const clear = useCallback(() => dispatch({ type: "CLEAR" }), []);

  return {
    ...state,
    totals,
    addProduct,
    removeLine,
    setQuantity,
    setUnit,
    setPrice,
    setLineDiscount,
    setOrderDiscount,
    setTaxRate,
    setPriceTier,
    clear,
  };
}
