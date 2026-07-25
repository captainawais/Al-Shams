import { useRef, useState } from "react";
import { Download, Upload, FileSpreadsheet } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useExportAllData, useImportData } from "@/features/settings/hooks";
import type { ImportEntity, ImportResult } from "@/features/settings/types";

const ENTITY_LABELS: Record<ImportEntity, string> = {
  products: "Products",
  customers: "Customers",
};

/**
 * Move the whole business catalog in or out of this software.
 *
 * Export produces one Excel workbook (Products, Categories, Brands,
 * Customers, Suppliers, Inventory Snapshot) — the same file doubles as the
 * import template, since import expects the exact same column headers.
 * Import runs every row through the same serializer a normal create() call
 * would use, so one bad row never blocks the rest and business rules are
 * never bypassed.
 */
export function DataTransferTab() {
  const exportAll = useExportAllData();
  const importData = useImportData();
  const [entity, setEntity] = useState<ImportEntity>("products");
  const [result, setResult] = useState<ImportResult | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChosen = (file: File | undefined) => {
    if (!file) return;
    setResult(null);
    importData.mutate(
      { entity, file },
      { onSuccess: (res) => setResult(res) },
    );
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileSpreadsheet className="h-4 w-4" /> Export all data
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Download every product, category, brand, customer, and supplier — plus a current
            inventory snapshot — as one Excel workbook. Use this to back up your catalog, move it
            to another installation, or bulk-edit in Excel before re-importing below.
          </p>
          <Button onClick={() => exportAll.mutate()} loading={exportAll.isPending}>
            <Download className="h-4 w-4" /> Export all data
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Upload className="h-4 w-4" /> Import data
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Upload a CSV or Excel file with the same column headers as the export above (an
            exported file can be edited and re-imported directly). Each row is validated the same
            way a normal save would be — rows with errors are skipped and listed below, without
            blocking the rows that succeed.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Select value={entity} onValueChange={(v) => setEntity(v as ImportEntity)}>
              <SelectTrigger className="w-[180px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="products">Products</SelectItem>
                <SelectItem value="customers">Customers</SelectItem>
              </SelectContent>
            </Select>
            <Button
              type="button"
              variant="outline"
              loading={importData.isPending}
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="h-4 w-4" /> Choose file to import as {ENTITY_LABELS[entity]}
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.xlsx"
              className="hidden"
              onChange={(e) => handleFileChosen(e.target.files?.[0])}
            />
          </div>

          {result && (
            <div className="space-y-2 rounded-md border border-border p-3 text-sm">
              <p className="font-medium text-foreground">
                Imported {result.created} of {result.total} row{result.total === 1 ? "" : "s"}.
              </p>
              {result.errors.length > 0 && (
                <div className="space-y-1">
                  <p className="text-destructive">{result.errors.length} row(s) had errors and were skipped:</p>
                  <ul className="max-h-48 space-y-1 overflow-y-auto text-xs text-muted-foreground">
                    {result.errors.map((e) => (
                      <li key={e.row}>
                        Row {e.row}: {Object.entries(e.errors).map(([field, msgs]) => `${field}: ${msgs.join(", ")}`).join("; ")}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
