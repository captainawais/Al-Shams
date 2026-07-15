import type { ReportData, ReportPeriod, ReportTrendPoint } from "./types";

/**
 * Dev mock for the reports module. Figures are scaled per period so switching
 * the range produces coherent, believable movement rather than static numbers.
 */

const PERIOD_SCALE: Record<ReportPeriod, number> = {
  today: 1,
  week: 6.5,
  month: 27,
  quarter: 80,
  year: 310,
};

const PERIOD_BUCKETS: Record<ReportPeriod, string[]> = {
  today: ["9am", "11am", "1pm", "3pm", "5pm", "7pm"],
  week: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
  month: ["Week 1", "Week 2", "Week 3", "Week 4"],
  quarter: ["Month 1", "Month 2", "Month 3"],
  year: ["Q1", "Q2", "Q3", "Q4"],
};

/** Deterministic pseudo-variance so charts look organic but never flicker. */
function wobble(index: number, seed: number): number {
  return 1 + Math.sin(index * 1.7 + seed) * 0.18;
}

function buildTrend(period: ReportPeriod): ReportTrendPoint[] {
  const buckets = PERIOD_BUCKETS[period];
  const base = (284_350 * PERIOD_SCALE[period]) / buckets.length;
  return buckets.map((label, index) => {
    const sales = Math.round(base * wobble(index, 1));
    const purchases = Math.round(sales * 0.62 * wobble(index, 3));
    return { label, sales, purchases, profit: Math.round(sales - purchases * 0.92) };
  });
}

export function buildReport(period: ReportPeriod): Promise<ReportData> {
  const scale = PERIOD_SCALE[period];
  const totalSales = Math.round(284_350 * scale);
  const totalPurchases = Math.round(176_200 * scale);
  const cogs = Math.round(totalSales * 0.79);
  const grossProfit = totalSales - cogs;
  const totalExpenses = Math.round(12_480 * scale);
  const otherIncome = Math.round(2_400 * scale);
  const netProfit = grossProfit - totalExpenses + otherIncome;
  const invoiceCount = Math.max(1, Math.round(34 * scale));

  const data: ReportData = {
    summary: {
      total_sales: totalSales,
      total_purchases: totalPurchases,
      gross_profit: grossProfit,
      total_expenses: totalExpenses,
      net_profit: netProfit,
      margin_percent: Math.round((grossProfit / totalSales) * 1000) / 10,
      invoice_count: invoiceCount,
      average_sale: Math.round(totalSales / invoiceCount),
    },
    trend: buildTrend(period),
    categories: [
      { category: "Rice", revenue: Math.round(totalSales * 0.34), units: Math.round(320 * scale) },
      { category: "Flour", revenue: Math.round(totalSales * 0.21), units: Math.round(210 * scale) },
      { category: "Oil & Ghee", revenue: Math.round(totalSales * 0.17), units: Math.round(148 * scale) },
      { category: "Sugar", revenue: Math.round(totalSales * 0.12), units: Math.round(540 * scale) },
      { category: "Pulses", revenue: Math.round(totalSales * 0.09), units: Math.round(132 * scale) },
      { category: "Other", revenue: Math.round(totalSales * 0.07), units: Math.round(96 * scale) },
    ],
    top_products: [
      { id: 1, name: "Sona Basmati Rice", sku: "RICE-001", units_sold: Math.round(320 * scale), revenue: Math.round(512_000 * scale), profit: Math.round(102_400 * scale) },
      { id: 2, name: "Sunridge Chakki Atta 20kg", sku: "ATTA-020", units_sold: Math.round(210 * scale), revenue: Math.round(315_000 * scale), profit: Math.round(48_300 * scale) },
      { id: 3, name: "Dalda Cooking Oil 5L", sku: "OIL-005", units_sold: Math.round(148 * scale), revenue: Math.round(236_800 * scale), profit: Math.round(35_500 * scale) },
      { id: 4, name: "White Sugar (loose)", sku: "SUG-001", units_sold: Math.round(540 * scale), revenue: Math.round(189_000 * scale), profit: Math.round(21_600 * scale) },
      { id: 5, name: "Chana Daal", sku: "DAAL-CH1", units_sold: Math.round(132 * scale), revenue: Math.round(92_400 * scale), profit: Math.round(15_800 * scale) },
    ],
    slow_products: [
      { id: 10, name: "National Iodized Salt 800g", sku: "SALT-800", units_sold: Math.round(6 * scale), revenue: Math.round(420 * scale), profit: Math.round(90 * scale) },
      { id: 6, name: "Red Chilli Powder", sku: "CHIL-100", units_sold: Math.round(4 * scale), revenue: Math.round(2_480 * scale), profit: Math.round(400 * scale) },
      { id: 12, name: "Olpers Milk 1L", sku: "MILK-1L", units_sold: Math.round(9 * scale), revenue: Math.round(2_610 * scale), profit: Math.round(270 * scale) },
      { id: 11, name: "Maash Daal", sku: "MAAS-25", units_sold: Math.round(2 * scale), revenue: Math.round(13_800 * scale), profit: Math.round(1_600 * scale) },
    ],
    profit_loss: {
      revenue: totalSales,
      cost_of_goods_sold: cogs,
      gross_profit: grossProfit,
      expenses: [
        { category: "Salaries & Wages", amount: Math.round(totalExpenses * 0.42) },
        { category: "Rent", amount: Math.round(totalExpenses * 0.24) },
        { category: "Utilities", amount: Math.round(totalExpenses * 0.14) },
        { category: "Transport & Freight", amount: Math.round(totalExpenses * 0.11) },
        { category: "Other", amount: Math.round(totalExpenses * 0.09) },
      ],
      total_expenses: totalExpenses,
      other_income: otherIncome,
      net_profit: netProfit,
    },
  };

  return new Promise((resolve) => setTimeout(() => resolve(data), 400));
}
