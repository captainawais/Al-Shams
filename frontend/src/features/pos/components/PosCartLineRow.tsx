import { useTranslation } from "react-i18next";
import { Minus, Plus, Trash2, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { formatCurrency } from "@/lib/utils/format";
import { UNITS, UNIT_TYPES, type UnitType } from "@/constants/units";
import { bagsToKg, lineNet } from "../utils/cart-math";
import type { CartLine } from "../types";

interface PosCartLineRowProps {
  line: CartLine;
  onQuantityChange: (quantity: number) => void;
  onUnitChange: (unit: UnitType) => void;
  onPriceChange: (price: number) => void;
  onRemove: () => void;
}

/**
 * A single editable cart line. Bag-tracked products can be switched between
 * bag and kilogram here; the equivalent weight is shown as a hint. The backend
 * performs the authoritative conversion and stock deduction on checkout.
 */
export function PosCartLineRow({
  line,
  onQuantityChange,
  onUnitChange,
  onPriceChange,
  onRemove,
}: PosCartLineRowProps) {
  const { t } = useTranslation("pos");
  // Only bag-tracked products with a known bag weight can also be sold loose.
  const supportsKg = line.baseUnit === UNIT_TYPES.BAG && (line.bagWeightKg ?? 0) > 0;
  const unitOptions: UnitType[] = supportsKg ? [UNIT_TYPES.BAG, UNIT_TYPES.KILOGRAM] : [line.baseUnit];

  const kgEquivalent = line.unit === UNIT_TYPES.BAG ? bagsToKg(line.quantity, line.bagWeightKg) : null;
  const exceedsStock = line.unit === line.baseUnit && line.quantity > line.availableStock;

  return (
    <div className="space-y-2 rounded-lg border border-border p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-foreground">{line.name}</p>
          <p className="text-xs text-muted-foreground">{line.sku}</p>
        </div>
        <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0 text-muted-foreground hover:text-destructive" onClick={onRemove} aria-label={t("removeProduct", { name: line.name })}>
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {/* Quantity stepper */}
        <div className="flex items-center rounded-md border border-input">
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 rounded-r-none"
            onClick={() => onQuantityChange(Math.max(0.001, line.quantity - 1))}
            aria-label={t("decreaseQuantity")}
          >
            <Minus className="h-3.5 w-3.5" />
          </Button>
          <Input
            type="number"
            step="any"
            min={0}
            value={line.quantity}
            onChange={(e) => onQuantityChange(Number(e.target.value) || 0)}
            className="h-8 w-16 rounded-none border-0 border-x border-input text-center tabular-nums focus-visible:ring-0"
            aria-label={t("quantity")}
          />
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 rounded-l-none"
            onClick={() => onQuantityChange(line.quantity + 1)}
            aria-label={t("increaseQuantity")}
          >
            <Plus className="h-3.5 w-3.5" />
          </Button>
        </div>

        {/* Unit selector — only interactive when the product supports both */}
        <Select value={line.unit} onValueChange={(v) => onUnitChange(v as UnitType)} disabled={unitOptions.length === 1}>
          <SelectTrigger className="h-8 w-[104px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {unitOptions.map((u) => (
              <SelectItem key={u} value={u}>
                {UNITS[u].label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {/* Unit price (overridable at the counter) */}
        <Input
          type="number"
          step="any"
          min={0}
          value={line.unitPrice}
          onChange={(e) => onPriceChange(Number(e.target.value) || 0)}
          className="h-8 w-24 tabular-nums"
          aria-label={t("unitPrice")}
        />

        <span className="ml-auto text-sm font-semibold tabular-nums text-foreground">
          {formatCurrency(lineNet(line))}
        </span>
      </div>

      {(kgEquivalent !== null || exceedsStock) && (
        <div className="flex flex-wrap items-center gap-3 text-xs">
          {kgEquivalent !== null && (
            <span className="text-muted-foreground">≈ {kgEquivalent} kg</span>
          )}
          {exceedsStock && (
            <Tooltip>
              <TooltipTrigger asChild>
                <span className="flex items-center gap-1 text-warning-foreground dark:text-warning">
                  <TriangleAlert className="h-3.5 w-3.5" /> {t("exceedsStock")}
                </span>
              </TooltipTrigger>
              <TooltipContent>
                {t("onlyOnHand", { stock: line.availableStock, unit: UNITS[line.baseUnit].short })}
              </TooltipContent>
            </Tooltip>
          )}
        </div>
      )}
    </div>
  );
}
