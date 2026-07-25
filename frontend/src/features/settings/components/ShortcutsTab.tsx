import { useRef, useState } from "react";
import { toast } from "sonner";
import { Download, KeyRound, RotateCcw, Upload } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import {
  useEffectiveShortcuts,
  setShortcutOverride,
  resetShortcut,
  resetAllShortcuts,
  importShortcuts,
  findConflict,
  useShortcutOverrides,
} from "@/features/shortcuts/store";
import { comboFromEvent } from "@/features/shortcuts/combo";
import { shortcutStorage } from "@/lib/storage/shortcut-storage";
import type { ShortcutScope } from "@/features/shortcuts/types";

const SCOPE_LABELS: Record<ShortcutScope, string> = {
  pos: "Sales Screen",
  inventory: "Inventory",
  global: "Global",
};

const SCOPE_ORDER: ShortcutScope[] = ["pos", "inventory", "global"];

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

/**
 * Settings → Keyboard Shortcuts. Every binding is stored client-side
 * (`lib/storage/shortcut-storage.ts`) and takes effect immediately — there's
 * no save button, matching the spec's "changes take effect immediately
 * without restart."
 */
export function ShortcutsTab() {
  const shortcuts = useEffectiveShortcuts();
  const overrides = useShortcutOverrides();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [conflictMessage, setConflictMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const startEditing = (actionId: string) => {
    setConflictMessage(null);
    setEditingId(actionId);
  };

  const handleCaptureKey = (actionId: string) => (event: React.KeyboardEvent) => {
    event.preventDefault();
    if (event.key === "Escape") {
      setEditingId(null);
      return;
    }
    const combo = comboFromEvent(event.nativeEvent);
    if (!combo) return; // a bare modifier key — keep listening

    const conflict = findConflict(overrides, actionId, combo);
    if (conflict) {
      setConflictMessage(`"${combo}" is already used by "${conflict.label}". Choose a different combination.`);
      return;
    }
    setShortcutOverride(actionId, combo);
    setEditingId(null);
    setConflictMessage(null);
    toast.success(`Shortcut updated to ${combo}.`);
  };

  const handleExport = () => {
    const json = shortcutStorage.exportJson();
    triggerDownload(new Blob([json], { type: "application/json" }), "keyboard-shortcuts.json");
  };

  const handleImportClick = () => fileInputRef.current?.click();

  const handleImportFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      const text = await file.text();
      importShortcuts(text);
      toast.success("Shortcuts imported.");
    } catch {
      toast.error("Could not import that file — it doesn't look like a valid shortcuts export.");
    }
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <CardTitle className="flex items-center gap-2">
            <KeyRound className="h-4 w-4" /> Keyboard Shortcuts
          </CardTitle>
          <div className="flex gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              className="hidden"
              onChange={handleImportFile}
            />
            <Button variant="outline" size="sm" onClick={handleImportClick}>
              <Upload className="h-4 w-4" /> Import
            </Button>
            <Button variant="outline" size="sm" onClick={handleExport}>
              <Download className="h-4 w-4" /> Export
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                resetAllShortcuts();
                toast.success("All shortcuts reset to their defaults.");
              }}
            >
              <RotateCcw className="h-4 w-4" /> Reset all
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          <p className="text-sm text-muted-foreground">
            Click a shortcut to change it, then press the new key combination. Press Escape to cancel.
            Disabled shortcuts never fire. Changes apply immediately.
          </p>
          {conflictMessage && (
            <p className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {conflictMessage}
            </p>
          )}

          {SCOPE_ORDER.map((scope) => {
            const rows = shortcuts.filter((s) => s.action.scope === scope);
            if (rows.length === 0) return null;
            return (
              <div key={scope} className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {SCOPE_LABELS[scope]}
                </p>
                <div className="space-y-1 rounded-lg border border-border">
                  {rows.map(({ action, combo, isCustom }) => (
                    <div
                      key={action.id}
                      className="flex items-center justify-between gap-3 border-b border-border p-3 last:border-b-0"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-medium text-foreground">{action.label}</p>
                          {!action.implemented && (
                            <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                              Not yet available
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground">{action.description}</p>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <Switch
                          checked={combo !== null}
                          onCheckedChange={(checked) =>
                            setShortcutOverride(action.id, checked ? action.defaultKey : null)
                          }
                          aria-label={`Enable ${action.label}`}
                        />
                        {editingId === action.id ? (
                          <input
                            autoFocus
                            readOnly
                            placeholder="Press a key…"
                            onKeyDown={handleCaptureKey(action.id)}
                            onBlur={() => setEditingId(null)}
                            className="h-8 w-32 rounded-md border border-primary bg-background px-2 text-center text-xs outline-none"
                          />
                        ) : (
                          <button
                            type="button"
                            disabled={combo === null}
                            onClick={() => startEditing(action.id)}
                            className="h-8 min-w-[6rem] rounded-md border border-border bg-muted px-2 text-xs font-mono disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            {combo ?? "Disabled"}
                          </button>
                        )}
                        {isCustom && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            title="Reset to default"
                            onClick={() => resetShortcut(action.id)}
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}
