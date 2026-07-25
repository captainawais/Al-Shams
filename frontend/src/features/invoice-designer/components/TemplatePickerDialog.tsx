import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { useBaseTemplates } from "../hooks";

interface TemplatePickerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onPick: (slug: string, label: string) => void;
  loading?: boolean;
}

/**
 * "New from template" picker — the ~20 built-in starting points. Picking one
 * creates a new `InvoiceTemplate` seeded from that preset, then hands off to
 * the section editor. The slug is only used once, at creation time.
 */
export function TemplatePickerDialog({ open, onOpenChange, onPick, loading }: TemplatePickerDialogProps) {
  const { data: presets, isLoading } = useBaseTemplates();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>New invoice design</DialogTitle>
          <DialogDescription>
            Pick a starting point — you can customize every section afterward.
          </DialogDescription>
        </DialogHeader>

        <div className="grid max-h-[60vh] grid-cols-2 gap-3 overflow-y-auto custom-scrollbar sm:grid-cols-3">
          {isLoading &&
            Array.from({ length: 9 }).map((_, i) => <Skeleton key={i} className="h-24 w-full rounded-lg" />)}

          {presets?.map((preset) => (
            <button
              key={preset.slug}
              type="button"
              disabled={loading}
              onClick={() => onPick(preset.slug, preset.label)}
              className="flex h-24 flex-col items-start justify-between rounded-lg border border-border bg-card p-3 text-left transition-colors hover:border-primary hover:bg-accent disabled:pointer-events-none disabled:opacity-50"
            >
              <span className="text-sm font-medium text-foreground">{preset.label}</span>
              <div className="flex flex-wrap gap-1">
                <Badge variant="secondary" className="text-[10px]">
                  {preset.paper_size.toUpperCase()}
                </Badge>
                {preset.direction === "rtl" && (
                  <Badge variant="secondary" className="text-[10px]">
                    RTL
                  </Badge>
                )}
              </div>
            </button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
