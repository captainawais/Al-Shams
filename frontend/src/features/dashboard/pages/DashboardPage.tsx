import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip as RTooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useTranslation } from "react-i18next";
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Banknote,
  CreditCard,
  Package,
  PackageX,
  ShoppingCart,
  TrendingUp,
  Truck,
  Wallet,
} from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { StatCard } from "@/components/common/StatCard";
import { EmptyState } from "@/components/common/EmptyState";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { formatCompactCurrency, formatCurrency, formatDate, formatNumber } from "@/lib/utils/format";
import { useAuth } from "@/features/auth/auth-provider";
import {
  useDashboardSummary,
  useLowStock,
  useRecentPurchases,
  useRecentSales,
  useSalesTrend,
  useTopProducts,
} from "@/features/dashboard/hooks";
import { QuickActions } from "@/features/dashboard/components/QuickActions";

/** Business overview: KPI cards, sales/purchases trend, and activity panels. */
export default function DashboardPage() {
  const { t } = useTranslation("dashboard");
  const { user } = useAuth();
  const summary = useDashboardSummary();
  const trend = useSalesTrend();
  const topProducts = useTopProducts();
  const recentSales = useRecentSales();
  const recentPurchases = useRecentPurchases();
  const lowStock = useLowStock();

  const s = summary.data;

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("greeting", { name: user?.full_name.split(" ")[0] ?? "there" })}
        description={t("subtitle", { date: formatDate(new Date()) })}
        actions={
          <Button>
            <ShoppingCart className="h-4 w-4" /> {t("newSale")}
          </Button>
        }
      />

      {/* KPI row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label={t("todaySales")} value={formatCurrency(s?.todaySales)} icon={ShoppingCart} accent="primary" trend={s?.trends?.sales} loading={summary.isLoading} />
        <StatCard label={t("todayPurchases")} value={formatCurrency(s?.todayPurchases)} icon={Package} accent="info" trend={s?.trends?.purchases} loading={summary.isLoading} />
        <StatCard label={t("todayProfit")} value={formatCurrency(s?.todayProfit)} icon={TrendingUp} accent="success" trend={s?.trends?.profit} loading={summary.isLoading} />
        <StatCard label={t("todayExpenses")} value={formatCurrency(s?.todayExpenses)} icon={Wallet} accent="warning" trend={s?.trends?.expenses} loading={summary.isLoading} />
      </div>

      {/* Quick actions — the handful of things done dozens of times a day. */}
      <QuickActions />

      {/* Secondary KPI row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label={t("cashSales")} value={formatCurrency(s?.cashSales)} icon={Banknote} accent="success" loading={summary.isLoading} />
        <StatCard label={t("creditSales")} value={formatCurrency(s?.creditSales)} icon={CreditCard} accent="info" loading={summary.isLoading} />
        <StatCard label={t("inventoryValue")} value={formatCompactCurrency(s?.inventoryValue)} icon={Package} accent="primary" loading={summary.isLoading} />
        <StatCard label={t("outOfStock")} value={s ? s.outOfStockCount : "—"} icon={PackageX} accent="destructive" loading={summary.isLoading} />
      </div>

      {/* Money owed, in both directions — what the owner chases every morning. */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <StatCard
          label={t("pendingReceivables")}
          value={formatCurrency(s?.pendingReceivables)}
          icon={ArrowDownLeft}
          accent="warning"
          loading={summary.isLoading}
        />
        <StatCard
          label={t("pendingPayables")}
          value={formatCurrency(s?.pendingPayables)}
          icon={ArrowUpRight}
          accent="destructive"
          loading={summary.isLoading}
        />
      </div>

      {/* Chart + low stock */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>{t("salesVsPurchases")}</CardTitle>
              <p className="text-sm text-muted-foreground">{t("last7Days")}</p>
            </div>
          </CardHeader>
          <CardContent>
            {trend.isLoading ? (
              <Skeleton className="h-[280px] w-full" />
            ) : (
              <ResponsiveContainer width="100%" height={280}>
                <AreaChart data={trend.data} margin={{ left: -12, right: 8, top: 8 }}>
                  <defs>
                    <linearGradient id="salesFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="purchFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="hsl(var(--info))" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="hsl(var(--info))" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                  <XAxis dataKey="label" stroke="hsl(var(--muted-foreground))" fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} tickLine={false} axisLine={false} tickFormatter={(v) => formatCompactCurrency(Number(v))} width={70} />
                  <RTooltip
                    contentStyle={{
                      background: "hsl(var(--popover))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: 8,
                      fontSize: 12,
                      color: "hsl(var(--popover-foreground))",
                    }}
                    formatter={(value: number, name) => [formatCurrency(value), name === "sales" ? t("sales") : t("purchases")]}
                  />
                  <Area type="monotone" dataKey="sales" stroke="hsl(var(--primary))" strokeWidth={2} fill="url(#salesFill)" />
                  <Area type="monotone" dataKey="purchases" stroke="hsl(var(--info))" strokeWidth={2} fill="url(#purchFill)" />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Low stock alerts */}
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-warning" /> {t("lowStockAlerts")}
            </CardTitle>
            {s && <Badge variant="warning">{s.lowStockCount}</Badge>}
          </CardHeader>
          <CardContent className="space-y-3">
            {lowStock.isLoading &&
              Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}
            {!lowStock.isLoading && lowStock.data?.length === 0 && (
              <EmptyState title={t("allStockedUp")} description={t("allStockedUpDescription")} className="border-0 py-8" />
            )}
            {!lowStock.isLoading &&
              lowStock.data?.map((item) => (
                <div key={item.id} className="flex items-center justify-between rounded-lg border border-border p-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">{item.name}</p>
                    <p className="text-xs text-muted-foreground">{t("min")}: {formatNumber(item.minStock)} {item.unit}</p>
                  </div>
                  <Badge variant={item.stock === 0 ? "destructive" : "warning"}>
                    {item.stock === 0 ? t("outOfStock") : `${formatNumber(item.stock)} ${item.unit}`}
                  </Badge>
                </div>
              ))}
          </CardContent>
        </Card>
      </div>

      {/* Recent sales + top products */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>{t("recentSales")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {recentSales.isLoading &&
              Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}
            {!recentSales.isLoading &&
              recentSales.data?.map((sale) => (
                <div key={sale.id} className="flex items-center justify-between rounded-lg px-2 py-2.5 transition-colors hover:bg-muted/50">
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-xs font-semibold text-primary">
                      {sale.paymentType === "cash" ? "₨" : "CR"}
                    </div>
                    <div>
                      <p className="text-sm font-medium text-foreground">{sale.customer}</p>
                      <p className="text-xs text-muted-foreground">{sale.invoiceNo}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold text-foreground tabular-nums">{formatCurrency(sale.amount)}</p>
                    <Badge variant={sale.status === "paid" ? "success" : sale.status === "partial" ? "warning" : "destructive"} className="mt-0.5">
                      {sale.status}
                    </Badge>
                  </div>
                </div>
              ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t("recentPurchases")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {recentPurchases.isLoading &&
              Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}
            {!recentPurchases.isLoading && recentPurchases.data?.length === 0 && (
              <EmptyState title={t("noPurchasesYet")} description={t("noPurchasesYetDescription")} className="border-0 py-8" />
            )}
            {!recentPurchases.isLoading &&
              recentPurchases.data?.map((purchase) => (
                <div key={purchase.id} className="flex items-center justify-between rounded-lg px-2 py-2.5 transition-colors hover:bg-muted/50">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-info/12 text-info">
                      <Truck className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">{purchase.supplier}</p>
                      <p className="text-xs text-muted-foreground">{purchase.purchaseNo}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold text-foreground tabular-nums">{formatCurrency(purchase.amount)}</p>
                    <Badge
                      variant={purchase.status === "paid" ? "success" : purchase.status === "partial" ? "warning" : "destructive"}
                      className="mt-0.5"
                    >
                      {purchase.status}
                    </Badge>
                  </div>
                </div>
              ))}
          </CardContent>
        </Card>
      </div>

      {/* Top sellers span the full width so the ranking reads as one list. */}
      <Card>
        <CardHeader>
          <CardTitle>{t("topSellingProducts")}</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {topProducts.isLoading &&
            Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}
          {!topProducts.isLoading &&
            topProducts.data?.map((product, index) => (
              <div key={product.id} className="flex items-center gap-3 rounded-lg border border-border p-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-muted text-xs font-semibold text-muted-foreground">
                  {index + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-foreground">{product.name}</p>
                  <p className="text-xs text-muted-foreground">{formatNumber(product.unitsSold)} {t("unitsSold")}</p>
                </div>
                <p className="text-sm font-semibold text-foreground tabular-nums">{formatCompactCurrency(product.revenue)}</p>
              </div>
            ))}
        </CardContent>
      </Card>
    </div>
  );
}
