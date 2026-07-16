import { useCallback, useEffect, useMemo, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useDebounce } from "@/hooks/use-debounce";
import { ApiError } from "@/lib/api/api-error";
import { UNIT_TYPES, type UnitType } from "@/constants/units";
import { useProducts } from "@/features/products/hooks";
import type { Product } from "@/features/products/types";
import type { Customer } from "@/features/customers/types";
import { PosProductGrid } from "../components/PosProductGrid";
import { PosCartPanel } from "../components/PosCartPanel";
import { PosCustomerPicker } from "../components/PosCustomerPicker";
import { PosPaymentDialog } from "../components/PosPaymentDialog";
import { PosReceiptDialog } from "../components/PosReceiptDialog";
import { useCart, priceFor } from "../hooks/use-cart";
import { posService } from "../pos.service";
import type { PaymentSplit, PosSaleResponse } from "../types";

/**
 * Point of Sale terminal.
 *
 * Layout: product picker on the left, live cart on the right. This page owns
 * only orchestration — cart state lives in `useCart`, money math in
 * `cart-math`, and every panel is its own component (Single Responsibility).
 */
export default function PosPage() {
  const { t } = useTranslation("pos");
  const cart = useCart();
  const [search, setSearch] = useState("");
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [completedSale, setCompletedSale] = useState<PosSaleResponse | null>(null);

  const debouncedSearch = useDebounce(search, 250);
  const { data, isLoading } = useProducts({ page: 1, pageSize: 24, search: debouncedSearch || undefined });
  // Memoised so the `?? []` fallback doesn't create a new array identity each
  // render and re-create the callbacks that depend on it.
  const products = useMemo(() => data?.items ?? [], [data]);

  const { setPriceTier } = cart;

  // Wholesale customers are billed at the wholesale tier automatically.
  useEffect(() => {
    setPriceTier(customer?.segment === "wholesale" ? "wholesale" : "retail");
  }, [customer, setPriceTier]);

  const handleSelectProduct = useCallback(
    (product: Product) => {
      cart.addProduct(product, product.base_unit, 1);
    },
    [cart]
  );

  const handleUnitChange = useCallback(
    (lineId: string, unit: UnitType) => {
      const line = cart.lines.find((l) => l.lineId === lineId);
      if (!line) return;
      // Reprice from the line's stored tier prices when switching bag <-> kg.
      const product = products.find((p) => String(p.id) === String(line.productId));
      const nextPrice = product
        ? priceFor(product, cart.priceTier, unit)
        : unit === UNIT_TYPES.KILOGRAM && line.bagWeightKg
          ? Math.round((line.unitPrice / line.bagWeightKg) * 100) / 100
          : line.unitPrice;
      cart.setUnit(lineId, unit, nextPrice);
    },
    [cart, products]
  );

  const checkoutMutation = useMutation({
    mutationFn: (payments: PaymentSplit[]) =>
      posService.checkout({
        customer_id: customer?.id ?? null,
        price_tier: cart.priceTier,
        lines: cart.lines.map((l) => ({
          product_id: l.productId,
          unit: l.unit,
          quantity: l.quantity,
          unit_price: l.unitPrice,
          discount: l.discount,
        })),
        order_discount: cart.orderDiscount,
        tax_rate: cart.taxRate,
        payments,
      }),
    onSuccess: (sale) => {
      setPaymentOpen(false);
      setCompletedSale(sale);
      cart.clear();
      setCustomer(null);
      toast.success(t("saleCompleted", { invoiceNo: sale.invoice_no }));
    },
    onError: (error) => {
      toast.error(error instanceof ApiError ? error.message : t("checkoutFailed"));
    },
  });

  const canCheckout = cart.lines.length > 0;

  // Counter-speed keyboard shortcuts: F2 charges, Esc clears.
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (event.key === "F2" && canCheckout && !paymentOpen && !completedSale) {
        event.preventDefault();
        setPaymentOpen(true);
      }
      if (event.key === "Escape" && !paymentOpen && !completedSale && cart.lines.length > 0) {
        cart.clear();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [canCheckout, paymentOpen, completedSale, cart]);

  return (
    <div className="flex h-[calc(100vh-8rem)] flex-col gap-4 lg:flex-row">
      {/* Products */}
      <Card className="flex min-h-0 flex-1 flex-col p-4">
        <div className="mb-3 flex items-center justify-between gap-3">
          <div className="w-full max-w-sm">
            <PosCustomerPicker selected={customer} onSelect={setCustomer} />
          </div>
          <Badge variant={cart.priceTier === "wholesale" ? "info" : "secondary"}>
            {cart.priceTier === "wholesale" ? t("wholesalePricing") : t("retailPricing")}
          </Badge>
        </div>
        <div className="min-h-0 flex-1">
          <PosProductGrid
            products={products}
            loading={isLoading}
            search={search}
            onSearchChange={setSearch}
            onSelect={handleSelectProduct}
            priceTier={cart.priceTier}
          />
        </div>
      </Card>

      {/* Cart */}
      <Card className="flex min-h-0 w-full flex-col lg:w-[420px]">
        <PosCartPanel
          lines={cart.lines}
          totals={cart.totals}
          orderDiscount={cart.orderDiscount}
          taxRate={cart.taxRate}
          onQuantityChange={cart.setQuantity}
          onUnitChange={handleUnitChange}
          onPriceChange={cart.setPrice}
          onRemove={cart.removeLine}
          onOrderDiscountChange={cart.setOrderDiscount}
          onTaxRateChange={cart.setTaxRate}
          onClear={cart.clear}
          onCheckout={() => setPaymentOpen(true)}
        />
      </Card>

      {paymentOpen && (
        <PosPaymentDialog
          open={paymentOpen}
          onOpenChange={setPaymentOpen}
          grandTotal={cart.totals.grandTotal}
          customer={customer}
          submitting={checkoutMutation.isPending}
          onConfirm={(payments) => checkoutMutation.mutate(payments)}
        />
      )}

      <PosReceiptDialog sale={completedSale} onClose={() => setCompletedSale(null)} />
    </div>
  );
}
