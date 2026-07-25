import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { Package, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/common/EmptyState";
import { formatCurrency, formatNumber } from "@/lib/utils/format";
import { UNITS } from "@/constants/units";
import { cn } from "@/lib/utils/cn";
import type { Product } from "@/features/products/types";
import type { PriceTier } from "../types";
import { priceFor } from "../hooks/use-cart";

interface PosProductGridProps {
  products: Product[];
  loading: boolean;
  search: string;
  onSearchChange: (value: string) => void;
  onSelect: (product: Product) => void;
  priceTier: PriceTier;
}

/**
 * Searchable product picker for the POS. Optimised for speed: the search box
 * auto-focuses, Enter selects the first match (barcode-scanner friendly), and
 * tiles are large enough for touch use on a counter tablet.
 */
export function PosProductGrid({
  products,
  loading,
  search,
  onSearchChange,
  onSelect,
  priceTier,
}: PosProductGridProps) {
  const { t } = useTranslation("pos");
  const inputRef = useRef<HTMLInputElement>(null);

  // A barcode scanner types the code then sends Enter — select the top match.
  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter" && products.length > 0) {
      event.preventDefault();
      onSelect(products[0]);
      onSearchChange("");
    }
  };

  return (
    <div className="flex h-full flex-col gap-4">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          ref={inputRef}
          id="pos-product-search"
          autoFocus
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={t("searchPlaceholder")}
          className="h-11 pl-9"
        />
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto custom-scrollbar">
        {loading && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <Skeleton key={i} className="h-28 w-full rounded-xl" />
            ))}
          </div>
        )}

        {!loading && products.length === 0 && (
          <EmptyState
            icon={Package}
            title={t("noProductsFound")}
            description={t("noProductsFoundDescription")}
          />
        )}

        {!loading && products.length > 0 && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
            {products.map((product) => {
              const price = priceFor(product, priceTier, product.base_unit);
              const outOfStock = product.status === "out_of_stock";
              return (
                <button
                  key={product.id}
                  type="button"
                  onClick={() => onSelect(product)}
                  disabled={outOfStock}
                  className={cn(
                    "flex flex-col justify-between rounded-xl border border-border bg-card p-3 text-left transition-all",
                    "hover:border-primary hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    outOfStock && "cursor-not-allowed opacity-50 hover:border-border hover:shadow-none"
                  )}
                >
                  <div className="min-w-0">
                    <p className="line-clamp-2 text-sm font-medium text-foreground">{product.name}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">{product.sku}</p>
                  </div>
                  <div className="mt-2 flex items-end justify-between gap-2">
                    <span className="text-sm font-semibold tabular-nums text-primary">
                      {formatCurrency(price)}
                    </span>
                    <Badge variant={outOfStock ? "destructive" : product.status === "low_stock" ? "warning" : "secondary"}>
                      {outOfStock
                        ? t("out")
                        : `${formatNumber(product.stock)} ${UNITS[product.base_unit]?.short ?? ""}`}
                    </Badge>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
