import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { formatNumber } from "@/lib/utils/format";
import { UNITS, UNIT_TYPES } from "@/constants/units";
import type { StockItem } from "../types";

/**
 * Renders a stock position.
 *
 * Bag-tracked goods show whole bags plus any loose kilograms from an opened
 * bag — the position a shopkeeper actually recognises ("12 bags + 15 kg"),
 * rather than an abstract decimal. Non-bag goods show a plain quantity.
 */
export function StockLevelCell({ item }: { item: StockItem }) {
  const isBagTracked = item.base_unit === UNIT_TYPES.BAG && item.bag_weight_kg;

  if (!isBagTracked) {
    return (
      <span className="tabular-nums text-foreground">
        {formatNumber(item.quantity)} {UNITS[item.base_unit]?.short}
      </span>
    );
  }

  const hasLoose = (item.loose_kg ?? 0) > 0;
  const totalKg = Math.round(item.quantity * (item.bag_weight_kg ?? 0) * 100) / 100;

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="cursor-help tabular-nums text-foreground">
          {formatNumber(item.bags ?? 0)} <span className="text-muted-foreground">bag</span>
          {hasLoose && (
            <>
              {" + "}
              {formatNumber(item.loose_kg ?? 0)} <span className="text-muted-foreground">kg</span>
            </>
          )}
        </span>
      </TooltipTrigger>
      <TooltipContent>
        <div className="space-y-0.5 text-xs">
          <p>Bag weight: {item.bag_weight_kg} kg</p>
          <p>Total weight: {formatNumber(totalKg)} kg</p>
          {hasLoose && <p className="text-warning">1 bag is open ({item.loose_kg} kg left)</p>}
        </div>
      </TooltipContent>
    </Tooltip>
  );
}
