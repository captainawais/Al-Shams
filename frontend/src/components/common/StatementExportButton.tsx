import { useState } from "react";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { downloadFromUrl } from "@/lib/utils/export";

type StatementPeriod = "today" | "week" | "month" | "quarter" | "year";

const PERIOD_LABELS: Record<StatementPeriod, string> = {
  today: "Today",
  week: "This week",
  month: "This month",
  quarter: "This quarter",
  year: "This year",
};

/**
 * Period picker + CSV/Excel export for a party statement (P3.7). Reused by
 * both the supplier and customer ledger tabs — the only thing that differs
 * between them is which endpoint builds the download URL.
 */
export function StatementExportButton({
  buildUrl,
  filenamePrefix,
}: {
  buildUrl: (period: StatementPeriod, format: "csv" | "xlsx") => string;
  filenamePrefix: string;
}) {
  const [period, setPeriod] = useState<StatementPeriod>("month");
  const [pending, setPending] = useState<"csv" | "xlsx" | null>(null);

  const handleExport = async (format: "csv" | "xlsx") => {
    setPending(format);
    try {
      await downloadFromUrl(buildUrl(period, format), `${filenamePrefix}-${period}.${format}`);
    } finally {
      setPending(null);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Select value={period} onValueChange={(v) => setPeriod(v as StatementPeriod)}>
        <SelectTrigger className="w-[150px]">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {(Object.keys(PERIOD_LABELS) as StatementPeriod[]).map((p) => (
            <SelectItem key={p} value={p}>{PERIOD_LABELS[p]}</SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Button variant="outline" size="sm" onClick={() => handleExport("csv")} loading={pending === "csv"}>
        <Download className="h-4 w-4" /> Export CSV
      </Button>
      <Button variant="outline" size="sm" onClick={() => handleExport("xlsx")} loading={pending === "xlsx"}>
        <Download className="h-4 w-4" /> Export Excel
      </Button>
    </div>
  );
}
