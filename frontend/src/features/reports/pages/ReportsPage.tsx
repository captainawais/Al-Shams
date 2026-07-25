import { useState } from "react";
import { Download, Printer, Receipt, ShoppingCart, TrendingUp, Wallet } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { StatCard } from "@/components/common/StatCard";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatCompactCurrency, formatCurrency, formatPercent } from "@/lib/utils/format";
import { downloadCsv } from "@/lib/utils/export";
import { useReport } from "@/features/reports/hooks";
import { ReportTrendChart } from "@/features/reports/components/ReportTrendChart";
import { CategoryBreakdownChart } from "@/features/reports/components/CategoryBreakdownChart";
import { ProfitLossPanel } from "@/features/reports/components/ProfitLossPanel";
import { ProductPerformanceTable } from "@/features/reports/components/ProductPerformanceTable";
import { RegistryReportPanel } from "@/features/reports/components/RegistryReportPanel";
import { REGISTRY_REPORTS } from "@/features/reports/registry-reports";
import type { ReportPeriod } from "@/features/reports/types";

const PERIOD_LABELS: Record<ReportPeriod, string> = {
  today: "Today",
  week: "This week",
  month: "This month",
  quarter: "This quarter",
  year: "This year",
};

/**
 * Reports & analytics. A single period selector drives every panel, so the
 * whole screen always describes one consistent window of time.
 */
export default function ReportsPage() {
  const [period, setPeriod] = useState<ReportPeriod>("month");
  const [registryReportKey, setRegistryReportKey] = useState(REGISTRY_REPORTS[0].key);
  const { data, isLoading, isError, error } = useReport(period);

  const exportTopProducts = () => {
    if (!data) return;
    downloadCsv(`al-shams-top-products-${period}`, data.top_products, [
      { header: "Product", value: (p) => p.name },
      { header: "SKU", value: (p) => p.sku },
      { header: "Units sold", value: (p) => p.units_sold },
      { header: "Revenue (PKR)", value: (p) => p.revenue },
      { header: "Profit (PKR)", value: (p) => p.profit },
    ]);
  };

  if (isError) {
    return (
      <Card className="p-8 text-center text-sm text-destructive">
        {error instanceof Error ? error.message : "Failed to load reports."}
      </Card>
    );
  }

  const s = data?.summary;

  return (
    <div className="report-print-target space-y-6">
      <PageHeader
        title="Reports & Analytics"
        description="Business performance for the selected period."
        actions={
          <>
            <Select value={period} onValueChange={(v) => setPeriod(v as ReportPeriod)}>
              <SelectTrigger className="w-[160px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(PERIOD_LABELS) as ReportPeriod[]).map((p) => (
                  <SelectItem key={p} value={p}>{PERIOD_LABELS[p]}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button variant="outline" onClick={() => window.print()}>
              <Printer className="h-4 w-4" /> Print
            </Button>
          </>
        }
      />

      {/* Headline KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total sales" value={formatCompactCurrency(s?.total_sales)} icon={ShoppingCart} accent="primary" loading={isLoading} />
        <StatCard label="Gross profit" value={formatCompactCurrency(s?.gross_profit)} icon={TrendingUp} accent="success" loading={isLoading} />
        <StatCard label="Expenses" value={formatCompactCurrency(s?.total_expenses)} icon={Receipt} accent="warning" loading={isLoading} />
        <StatCard label="Net profit" value={formatCompactCurrency(s?.net_profit)} icon={Wallet} accent={(s?.net_profit ?? 0) >= 0 ? "success" : "destructive"} loading={isLoading} />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Gross margin" value={formatPercent(s?.margin_percent)} icon={TrendingUp} accent="info" loading={isLoading} />
        <StatCard label="Invoices" value={s ? s.invoice_count : "—"} icon={Receipt} accent="primary" loading={isLoading} />
        <StatCard label="Average sale" value={formatCurrency(s?.average_sale)} icon={ShoppingCart} accent="info" loading={isLoading} />
        <StatCard label="Total purchases" value={formatCompactCurrency(s?.total_purchases)} icon={Wallet} accent="warning" loading={isLoading} />
      </div>

      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="products">Products</TabsTrigger>
          <TabsTrigger value="pnl">Profit &amp; Loss</TabsTrigger>
          <TabsTrigger value="more">More Reports</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          <ReportTrendChart data={data?.trend ?? []} loading={isLoading} />
          <CategoryBreakdownChart data={data?.categories ?? []} loading={isLoading} />
        </TabsContent>

        <TabsContent value="products" className="space-y-6">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-foreground">Top selling products</h2>
              <Button variant="outline" size="sm" onClick={exportTopProducts} disabled={!data}>
                <Download className="h-4 w-4" /> Export CSV
              </Button>
            </div>
            <ProductPerformanceTable rows={data?.top_products ?? []} loading={isLoading} emptyTitle="No sales in this period" />
          </div>

          <div className="space-y-2">
            <h2 className="text-sm font-semibold text-foreground">Slow moving products</h2>
            <p className="text-sm text-muted-foreground">
              Stock that is tying up capital — consider a promotion or reducing reorder quantities.
            </p>
            <ProductPerformanceTable rows={data?.slow_products ?? []} loading={isLoading} emptyTitle="Nothing slow moving" />
          </div>
        </TabsContent>

        <TabsContent value="pnl">
          <div className="max-w-2xl">
            <ProfitLossPanel data={data?.profit_loss} loading={isLoading} />
          </div>
        </TabsContent>

        <TabsContent value="more" className="space-y-4">
          <Select value={registryReportKey} onValueChange={setRegistryReportKey}>
            <SelectTrigger className="w-[260px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {REGISTRY_REPORTS.map((report) => (
                <SelectItem key={report.key} value={report.key}>{report.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          {(() => {
            const report = REGISTRY_REPORTS.find((r) => r.key === registryReportKey) ?? REGISTRY_REPORTS[0];
            return (
              <RegistryReportPanel
                reportKey={report.key}
                label={report.label}
                columns={report.columns}
                period={period}
              />
            );
          })()}
        </TabsContent>
      </Tabs>
    </div>
  );
}
