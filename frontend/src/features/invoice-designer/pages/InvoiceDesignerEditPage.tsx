import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, ChevronDown, ChevronUp } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { FullScreenLoader } from "@/components/common/FullScreenLoader";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { paths } from "@/app/router/paths";
import { useInvoiceTemplate, useUpdateInvoiceTemplate } from "../hooks";
import { InvoicePreview } from "../components/InvoicePreview";
import { SAMPLE_PREVIEW_DATA } from "../sample-data";
import { toPreviewStyle } from "../default-layout";
import type {
  ColumnConfig,
  Direction,
  FieldConfig,
  FontFamily,
  InvoiceTemplate,
  PaperSize,
  Theme,
} from "../types";

const COLUMN_LABELS: Record<string, string> = {
  name: "Item name",
  qty: "Quantity",
  unit_price: "Unit price",
  discount: "Discount",
  total: "Line total",
};

const TOTALS_LABELS: Record<string, string> = {
  subtotal: "Subtotal",
  discount: "Discount",
  tax: "Tax",
  grand_total: "Grand total",
  paid: "Paid",
  balance_due: "Balance due",
};

const HEADER_FIELD_LABELS: Record<string, string> = {
  logo: "Business logo",
  business_name: "Business name",
  address: "Address",
  phone: "Phone number",
  tax_number: "Tax number",
  qr_code: "QR code",
  barcode: "Barcode",
};

const CUSTOMER_FIELD_LABELS: Record<string, string> = {
  name: "Customer name",
  phone: "Phone number",
  address: "Address",
  balance: "Outstanding balance",
};

const INVOICE_FIELD_LABELS: Record<string, string> = {
  invoice_number: "Invoice number",
  date: "Date",
  cashier: "Cashier",
  payment_method: "Payment method",
  due_date: "Due date",
};

/** A single toggleable field row shared by every section tab. */
function FieldToggleRow({
  label,
  field,
  onChange,
}: {
  label: string;
  field: FieldConfig;
  onChange: (next: FieldConfig) => void;
}) {
  return (
    <div className="flex items-center justify-between rounded-lg border border-border p-3">
      <Label className="font-normal">{label}</Label>
      <Switch checked={field.visible} onCheckedChange={(visible) => onChange({ ...field, visible })} />
    </div>
  );
}

function SectionVisibilityRow({
  visible,
  onChange,
}: {
  visible: boolean;
  onChange: (visible: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between rounded-lg border border-primary/20 bg-primary/5 p-3">
      <Label className="font-medium">Show this section</Label>
      <Switch checked={visible} onCheckedChange={onChange} />
    </div>
  );
}

export default function InvoiceDesignerEditPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data, isLoading, isError } = useInvoiceTemplate(id);
  const updateMutation = useUpdateInvoiceTemplate();
  const [draft, setDraft] = useState<InvoiceTemplate | null>(null);

  useEffect(() => {
    if (data) setDraft(data);
  }, [data]);

  if (isLoading || !draft) return <FullScreenLoader label="Loading template…" />;
  if (isError) {
    return (
      <Card className="p-8 text-center text-sm text-destructive">
        Failed to load this template.
      </Card>
    );
  }

  const layout = draft.layout;

  const patchLayout = (patch: Partial<InvoiceTemplate["layout"]>) =>
    setDraft((d) => (d ? { ...d, layout: { ...d.layout, ...patch } } : d));

  const patchField = (
    section: "header" | "customerInfo" | "invoiceInfo" | "totals",
    key: string,
    next: FieldConfig
  ) =>
    patchLayout({
      [section]: { ...layout[section], fields: { ...layout[section].fields, [key]: next } },
    } as Partial<InvoiceTemplate["layout"]>);

  const moveColumn = (index: number, direction: -1 | 1) => {
    const columns = [...layout.productTable.columns];
    const target = index + direction;
    if (target < 0 || target >= columns.length) return;
    [columns[index], columns[target]] = [columns[target], columns[index]];
    patchLayout({ productTable: { ...layout.productTable, columns } });
  };

  const patchColumn = (index: number, next: Partial<ColumnConfig>) => {
    const columns = layout.productTable.columns.map((c, i) => (i === index ? { ...c, ...next } : c));
    patchLayout({ productTable: { ...layout.productTable, columns } });
  };

  const handleSave = async () => {
    await updateMutation.mutateAsync({
      id: draft.id,
      input: {
        name: draft.name,
        paper_size: draft.paper_size,
        custom_width_mm: draft.custom_width_mm,
        custom_height_mm: draft.custom_height_mm,
        orientation: draft.orientation,
        direction: draft.direction,
        font_family: draft.font_family,
        base_font_size: draft.base_font_size,
        line_height: draft.line_height,
        border_style: draft.border_style,
        corner_radius: draft.corner_radius,
        theme: draft.theme,
        print_density: draft.print_density,
        layout: draft.layout,
      },
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={
          <Input
            value={draft.name}
            onChange={(e) => setDraft((d) => (d ? { ...d, name: e.target.value } : d))}
            className="h-9 max-w-xs text-lg font-semibold"
          />
        }
        description="Customize every section, then save — the preview on the right always matches what will print."
        actions={
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={() => navigate(paths.invoiceDesigner)}>
              <ArrowLeft className="h-4 w-4" /> Back
            </Button>
            <Button onClick={handleSave} loading={updateMutation.isPending}>
              Save changes
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_360px]">
        <Card className="p-4">
          <Tabs defaultValue="page">
            <TabsList className="flex-wrap">
              <TabsTrigger value="page">Page</TabsTrigger>
              <TabsTrigger value="header">Header</TabsTrigger>
              <TabsTrigger value="customer">Customer</TabsTrigger>
              <TabsTrigger value="invoice">Invoice Info</TabsTrigger>
              <TabsTrigger value="table">Product Table</TabsTrigger>
              <TabsTrigger value="totals">Totals</TabsTrigger>
              <TabsTrigger value="footer">Footer</TabsTrigger>
            </TabsList>

            <TabsContent value="page" className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label>Paper size</Label>
                  <Select
                    value={draft.paper_size}
                    onValueChange={(v: PaperSize) => setDraft((d) => (d ? { ...d, paper_size: v } : d))}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="58mm">58mm Thermal</SelectItem>
                      <SelectItem value="80mm">80mm Thermal</SelectItem>
                      <SelectItem value="a4">A4</SelectItem>
                      <SelectItem value="custom">Custom</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Direction</Label>
                  <Select
                    value={draft.direction}
                    onValueChange={(v: Direction) => setDraft((d) => (d ? { ...d, direction: v } : d))}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ltr">Left to right</SelectItem>
                      <SelectItem value="rtl">Right to left</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Theme</Label>
                  <Select value={draft.theme} onValueChange={(v: Theme) => setDraft((d) => (d ? { ...d, theme: v } : d))}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="classic">Classic</SelectItem>
                      <SelectItem value="modern">Modern</SelectItem>
                      <SelectItem value="minimal">Minimal</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Font</Label>
                  <Select
                    value={draft.font_family}
                    onValueChange={(v: FontFamily) => setDraft((d) => (d ? { ...d, font_family: v } : d))}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="sans">Sans-serif</SelectItem>
                      <SelectItem value="serif">Serif</SelectItem>
                      <SelectItem value="mono">Monospace</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Base font size (px)</Label>
                  <Input
                    type="number"
                    min={8}
                    max={24}
                    value={draft.base_font_size}
                    onChange={(e) => setDraft((d) => (d ? { ...d, base_font_size: Number(e.target.value) } : d))}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Line height</Label>
                  <Input
                    type="number"
                    step="0.1"
                    min={1}
                    max={2.5}
                    value={draft.line_height}
                    onChange={(e) => setDraft((d) => (d ? { ...d, line_height: Number(e.target.value) } : d))}
                  />
                </div>
              </div>
            </TabsContent>

            <TabsContent value="header" className="space-y-3">
              <SectionVisibilityRow
                visible={layout.header.visible}
                onChange={(visible) => patchLayout({ header: { ...layout.header, visible } })}
              />
              {Object.entries(layout.header.fields).map(([key, field]) => (
                <FieldToggleRow
                  key={key}
                  label={HEADER_FIELD_LABELS[key] ?? key}
                  field={field}
                  onChange={(next) => patchField("header", key, next)}
                />
              ))}
            </TabsContent>

            <TabsContent value="customer" className="space-y-3">
              <SectionVisibilityRow
                visible={layout.customerInfo.visible}
                onChange={(visible) => patchLayout({ customerInfo: { ...layout.customerInfo, visible } })}
              />
              {Object.entries(layout.customerInfo.fields).map(([key, field]) => (
                <FieldToggleRow
                  key={key}
                  label={CUSTOMER_FIELD_LABELS[key] ?? key}
                  field={field}
                  onChange={(next) => patchField("customerInfo", key, next)}
                />
              ))}
            </TabsContent>

            <TabsContent value="invoice" className="space-y-3">
              <SectionVisibilityRow
                visible={layout.invoiceInfo.visible}
                onChange={(visible) => patchLayout({ invoiceInfo: { ...layout.invoiceInfo, visible } })}
              />
              {Object.entries(layout.invoiceInfo.fields).map(([key, field]) => (
                <FieldToggleRow
                  key={key}
                  label={INVOICE_FIELD_LABELS[key] ?? key}
                  field={field}
                  onChange={(next) => patchField("invoiceInfo", key, next)}
                />
              ))}
            </TabsContent>

            <TabsContent value="table" className="space-y-3">
              <SectionVisibilityRow
                visible={layout.productTable.visible}
                onChange={(visible) => patchLayout({ productTable: { ...layout.productTable, visible } })}
              />
              {layout.productTable.columns.map((col, index) => (
                <div key={col.key} className="flex items-center justify-between rounded-lg border border-border p-3">
                  <div className="flex items-center gap-2">
                    <div className="flex flex-col">
                      <button
                        type="button"
                        className="text-muted-foreground hover:text-foreground disabled:opacity-30"
                        disabled={index === 0}
                        onClick={() => moveColumn(index, -1)}
                        aria-label="Move up"
                      >
                        <ChevronUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        className="text-muted-foreground hover:text-foreground disabled:opacity-30"
                        disabled={index === layout.productTable.columns.length - 1}
                        onClick={() => moveColumn(index, 1)}
                        aria-label="Move down"
                      >
                        <ChevronDown className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <Label className="font-normal">{COLUMN_LABELS[col.key] ?? col.key}</Label>
                  </div>
                  <Switch
                    checked={col.visible}
                    onCheckedChange={(visible) => patchColumn(index, { visible })}
                  />
                </div>
              ))}
            </TabsContent>

            <TabsContent value="totals" className="space-y-3">
              <SectionVisibilityRow
                visible={layout.totals.visible}
                onChange={(visible) => patchLayout({ totals: { ...layout.totals, visible } })}
              />
              {Object.entries(layout.totals.fields).map(([key, field]) => (
                <FieldToggleRow
                  key={key}
                  label={TOTALS_LABELS[key] ?? key}
                  field={field}
                  onChange={(next) => patchField("totals", key, next)}
                />
              ))}
            </TabsContent>

            <TabsContent value="footer" className="space-y-4">
              <SectionVisibilityRow
                visible={layout.footer.visible}
                onChange={(visible) => patchLayout({ footer: { ...layout.footer, visible } })}
              />
              <div className="space-y-1.5">
                <Label>Thank-you message</Label>
                <Input
                  value={layout.footer.thankYouMessage}
                  onChange={(e) => patchLayout({ footer: { ...layout.footer, thankYouMessage: e.target.value } })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Terms text</Label>
                <Input
                  value={layout.footer.termsText}
                  onChange={(e) => patchLayout({ footer: { ...layout.footer, termsText: e.target.value } })}
                />
              </div>
              <div className="flex items-center justify-between rounded-lg border border-border p-3">
                <Label className="font-normal">Signature line</Label>
                <Switch
                  checked={layout.footer.signatureLine}
                  onCheckedChange={(signatureLine) => patchLayout({ footer: { ...layout.footer, signatureLine } })}
                />
              </div>
              <div className="flex items-center justify-between rounded-lg border border-border p-3">
                <Label className="font-normal">"Powered by" line</Label>
                <Switch
                  checked={layout.footer.poweredBy}
                  onCheckedChange={(poweredBy) => patchLayout({ footer: { ...layout.footer, poweredBy } })}
                />
              </div>
            </TabsContent>
          </Tabs>
        </Card>

        <div className="lg:sticky lg:top-4 lg:self-start">
          <p className="mb-2 text-xs font-medium text-muted-foreground">Live preview</p>
          <div className="rounded-xl border border-border bg-muted/30 p-4">
            <InvoicePreview style={toPreviewStyle(draft)} data={SAMPLE_PREVIEW_DATA} />
          </div>
        </div>
      </div>
    </div>
  );
}
