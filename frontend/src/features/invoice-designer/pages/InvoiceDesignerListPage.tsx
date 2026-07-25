import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Copy, Download, Pencil, Plus, Search, Star, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/common/PageHeader";
import { DataTable, type DataTableColumn } from "@/components/common/DataTable";
import { RowActions } from "@/components/common/RowActions";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { paths } from "@/app/router/paths";
import {
  useCreateInvoiceTemplate,
  useInvoiceTemplates,
  useRemoveInvoiceTemplate,
  useSetDefaultInvoiceTemplate,
} from "../hooks";
import { TemplatePickerDialog } from "../components/TemplatePickerDialog";
import type { InvoiceTemplate, InvoiceTemplateInput } from "../types";

/** Fields carried over when duplicating a template — everything but identity/audit columns. */
function toDuplicateInput(template: InvoiceTemplate, name: string): InvoiceTemplateInput {
  return {
    name,
    base_template: template.base_template,
    paper_size: template.paper_size,
    custom_width_mm: template.custom_width_mm,
    custom_height_mm: template.custom_height_mm,
    orientation: template.orientation,
    direction: template.direction,
    font_family: template.font_family,
    base_font_size: template.base_font_size,
    line_height: template.line_height,
    border_style: template.border_style,
    corner_radius: template.corner_radius,
    theme: template.theme,
    print_density: template.print_density,
    layout: template.layout,
    is_default: false,
  };
}

export default function InvoiceDesignerListPage() {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [search, setSearch] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<InvoiceTemplate | null>(null);

  const { data, isLoading, isError, error } = useInvoiceTemplates({
    page: 1,
    pageSize: 100,
    search: search || undefined,
  });
  const createMutation = useCreateInvoiceTemplate();
  const removeMutation = useRemoveInvoiceTemplate();
  const setDefaultMutation = useSetDefaultInvoiceTemplate();

  const handlePick = async (slug: string, label: string) => {
    const created = await createMutation.mutateAsync({ name: label, base_template: slug });
    setPickerOpen(false);
    navigate(paths.invoiceDesignerEdit(created.id));
  };

  const handleDuplicate = async (template: InvoiceTemplate) => {
    const copy = await createMutation.mutateAsync(toDuplicateInput(template, `${template.name} (Copy)`));
    navigate(paths.invoiceDesignerEdit(copy.id));
  };

  const handleExport = (template: InvoiceTemplate) => {
    const blob = new Blob([JSON.stringify(template, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${template.name.replace(/\s+/g, "-").toLowerCase()}.invoice-template.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Partial<InvoiceTemplate>;
      if (!parsed.name || !parsed.layout) {
        toast.error("That file doesn't look like an invoice template export.");
        return;
      }
      const created = await createMutation.mutateAsync(
        toDuplicateInput(parsed as InvoiceTemplate, `${parsed.name} (Imported)`)
      );
      navigate(paths.invoiceDesignerEdit(created.id));
    } catch {
      toast.error("Couldn't read that file — make sure it's a valid template export.");
    }
  };

  const columns: DataTableColumn<InvoiceTemplate>[] = [
    {
      id: "name",
      header: "Name",
      cell: (row) => (
        <div className="flex items-center gap-2">
          <span className="font-medium text-foreground">{row.name}</span>
          {row.is_default && <Badge variant="info">Default</Badge>}
        </div>
      ),
    },
    { id: "paper_size", header: "Paper size", cell: (row) => row.paper_size.toUpperCase() },
    { id: "direction", header: "Direction", cell: (row) => (row.direction === "rtl" ? "RTL" : "LTR") },
    { id: "theme", header: "Theme", cell: (row) => row.theme },
    {
      id: "actions",
      header: "",
      align: "right",
      cellClassName: "w-10",
      cell: (row) => (
        <RowActions
          actions={[
            { label: "Edit", icon: <Pencil />, onClick: () => navigate(paths.invoiceDesignerEdit(row.id)) },
            { label: "Duplicate", icon: <Copy />, onClick: () => handleDuplicate(row) },
            { label: "Export", icon: <Download />, onClick: () => handleExport(row) },
            {
              label: "Set as default",
              icon: <Star />,
              onClick: () => setDefaultMutation.mutate(row.id),
              hidden: row.is_default,
            },
            { label: "Delete", icon: <Trash2 />, onClick: () => setDeleteTarget(row), destructive: true },
          ]}
        />
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Invoice Designer"
        description="Customize how invoices and receipts look — no coding required."
        actions={
          <div className="flex items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleImportFile(file);
                e.target.value = "";
              }}
            />
            <Button variant="outline" onClick={() => fileInputRef.current?.click()}>
              <Upload className="h-4 w-4" /> Import
            </Button>
            <Button onClick={() => setPickerOpen(true)}>
              <Plus className="h-4 w-4" /> New design
            </Button>
          </div>
        }
      />

      <div className="relative w-full sm:max-w-xs">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search templates…"
          className="pl-9"
        />
      </div>

      {isError ? (
        <Card className="p-8 text-center text-sm text-destructive">
          {error instanceof Error ? error.message : "Failed to load templates."}
        </Card>
      ) : (
        <DataTable
          columns={columns}
          data={data?.items ?? []}
          loading={isLoading}
          getRowId={(row) => row.id}
          onRowClick={(row) => navigate(paths.invoiceDesignerEdit(row.id))}
          emptyTitle="No invoice designs yet"
          emptyDescription="Start from one of ~20 built-in templates and customize it to match your brand."
          emptyAction={
            <Button onClick={() => setPickerOpen(true)} size="sm">
              <Plus className="h-4 w-4" /> New design
            </Button>
          }
        />
      )}

      <TemplatePickerDialog
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        onPick={handlePick}
        loading={createMutation.isPending}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Delete this template?"
        description={`"${deleteTarget?.name}" will be permanently removed. This can't be undone.`}
        destructive
        confirmLabel="Delete"
        loading={removeMutation.isPending}
        onConfirm={async () => {
          if (!deleteTarget) return;
          await removeMutation.mutateAsync(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}
