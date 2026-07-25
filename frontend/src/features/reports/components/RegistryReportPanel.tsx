import { Download } from "lucide-react";
import { DataTable, type DataTableColumn } from "@/components/common/DataTable";
import { Button } from "@/components/ui/button";
import { endpoints } from "@/lib/api/endpoints";
import { downloadFromUrl } from "@/lib/utils/export";
import { useRegistryReport } from "@/features/reports/hooks";
import type { RegistryColumn } from "@/features/reports/registry-reports";
import type { ReportPeriod } from "@/features/reports/types";

function formatCell(value: unknown): string {
  if (value === null || value === undefined) return "—";
  if (typeof value === "number") return value.toLocaleString();
  return String(value);
}

/**
 * Renders one report-registry entry: a generic table plus CSV/Excel export
 * buttons that stream the file straight from the backend
 * (`apps/reports/export.py`) rather than reformatting the on-screen rows.
 */
export function RegistryReportPanel({
  reportKey,
  label,
  columns,
  period,
}: {
  reportKey: string;
  label: string;
  columns: RegistryColumn[];
  period: ReportPeriod;
}) {
  const { data, isLoading } = useRegistryReport(reportKey, period);
  const rows = data ?? [];

  const dtColumns: DataTableColumn<Record<string, unknown>>[] = columns.map((col) => ({
    id: col.key,
    header: col.header,
    cell: (row) => formatCell(row[col.key]),
  }));

  const handleExport = (format: "csv" | "xlsx") => {
    void downloadFromUrl(
      endpoints.reports.registryExport(reportKey, period, format),
      `${reportKey}-${period}.${format}`
    );
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-foreground">{label}</h2>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => handleExport("csv")}>
            <Download className="h-4 w-4" /> CSV
          </Button>
          <Button variant="outline" size="sm" onClick={() => handleExport("xlsx")}>
            <Download className="h-4 w-4" /> Excel
          </Button>
        </div>
      </div>
      <DataTable
        columns={dtColumns}
        data={rows}
        loading={isLoading}
        getRowId={(_row, index) => index}
        emptyTitle="No data for this period"
        emptyDescription="Nothing to show for the selected period."
      />
    </div>
  );
}
