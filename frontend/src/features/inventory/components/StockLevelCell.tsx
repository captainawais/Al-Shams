import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { formatNumber } from "@/lib/utils/format";
import { UNITS } from "@/constants/units";
import { describeStock, formatStockBreakdown } from "@/lib/inventory/stock-engine";
import type { StockItem } from "../types";

/**
 * Renders a stock position the way a shopkeeper reads it: "1 bag + 19 kg + 250 g"
 * rather than an abstract decimal.
 *
 * The split is derived from the single canonical quantity via the shared stock
 * engine — this component performs no arithmetic of its own, so it cannot
 * disagree with the backend or with any other screen.
 */
export function StockLevelCell({ item }: { item: StockItem }) {
  const breakdown = describeStock(item.quantity, {
    baseUnit: item.base_unit,
    bagWeightKg: item.bag_weight_kg,
  });

  // Counted goods (piece, packet, dozen…) have no weight dimension.
  if (!breakdown.isWeightBased) {
    return (
      <span className="tabular-nums text-foreground">
        {formatNumber(breakdown.quantity)} {UNITS[item.base_unit]?.short}
      </span>
    );
  }

  const summary = formatStockBreakdown(breakdown);
  const bagIsOpen = (breakdown.looseKg ?? 0) > 0 || (breakdown.looseGrams ?? 0) > 0;

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="cursor-help tabular-nums text-foreground">{summary}</span>
      </TooltipTrigger>
      <TooltipContent>
        <div className="space-y-0.5 text-xs">
          {item.bag_weight_kg && <p>Bag weight: {item.bag_weight_kg} kg</p>}
          <p>Total: {formatNumber(breakdown.totalKg ?? 0)} kg ({formatNumber(breakdown.totalGrams ?? 0)} g)</p>
          {breakdown.bags !== null && bagIsOpen && (
            <p className="text-warning">1 bag is open</p>
          )}
        </div>
      </TooltipContent>
    </Tooltip>
  );
}
