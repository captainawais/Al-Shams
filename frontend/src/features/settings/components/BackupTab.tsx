import { useState } from "react";
import { Database, Download, HardDriveDownload, RotateCcw } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DataTable, type DataTableColumn } from "@/components/common/DataTable";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { InfoField } from "@/components/common/InfoField";
import { formatDateTime } from "@/lib/utils/format";
import {
  useBackups,
  useCreateBackup,
  useDownloadBackup,
  useRestoreBackup,
  useUpdateSettings,
} from "@/features/settings/hooks";
import type { BackupRecord, BackupSettings } from "@/features/settings/types";

/** Human-readable file size. */
function formatBytes(bytes: number): string {
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(1)} MB`;
}

/**
 * Backup & restore.
 *
 * Backups are produced and stored by the backend (a scheduled Celery task);
 * this screen configures the schedule, triggers a manual backup, and lists what
 * exists. Restore is intentionally gated behind a confirmation because it
 * overwrites live data.
 */
export function BackupTab({ backup }: { backup: BackupSettings }) {
  const { data: backups, isLoading } = useBackups();
  const createBackup = useCreateBackup();
  const downloadBackup = useDownloadBackup();
  const restoreBackup = useRestoreBackup();
  const updateSettings = useUpdateSettings();
  const [restoreTarget, setRestoreTarget] = useState<BackupRecord | null>(null);

  const columns: DataTableColumn<BackupRecord>[] = [
    { id: "date", header: "Created", cell: (b) => formatDateTime(b.created_at) },
    { id: "kind", header: "Type", cell: (b) => <Badge variant={b.kind === "manual" ? "info" : "secondary"}>{b.kind === "manual" ? "Manual" : "Automatic"}</Badge> },
    { id: "size", header: "Size", align: "right", cell: (b) => <span className="tabular-nums">{formatBytes(b.size_bytes)}</span> },
    {
      id: "actions",
      header: "",
      align: "right",
      cell: (b) => (
        <div className="flex justify-end gap-1">
          <Button
            variant="ghost"
            size="sm"
            aria-label="Download backup"
            onClick={() => downloadBackup.mutate(b)}
            loading={downloadBackup.isPending && downloadBackup.variables?.id === b.id}
          >
            <Download className="h-4 w-4" /> Download
          </Button>
          <Button variant="ghost" size="sm" className="text-destructive" onClick={() => setRestoreTarget(b)}>
            <RotateCcw className="h-4 w-4" /> Restore
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <Database className="h-4 w-4" /> Automatic backups
          </CardTitle>
          <Button onClick={() => createBackup.mutate()} loading={createBackup.isPending}>
            <HardDriveDownload className="h-4 w-4" /> Back up now
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <InfoField
              label="Last backup"
              value={backup.last_backup_at ? formatDateTime(backup.last_backup_at) : "Never"}
            />
            <InfoField label="Frequency" value={backup.frequency} />
            <InfoField label="Retention" value={`${backup.retention_count} backups`} />
          </div>

          <div className="flex items-center justify-between rounded-lg border border-border p-3">
            <div className="space-y-0.5">
              <Label>Enable automatic backups</Label>
              <p className="text-xs text-muted-foreground">Runs on the server on the schedule below.</p>
            </div>
            <Switch
              checked={backup.auto_backup_enabled}
              onCheckedChange={(checked) =>
                updateSettings.mutate({ backup: { ...backup, auto_backup_enabled: checked } })
              }
            />
          </div>

          <div className="flex items-center justify-between rounded-lg border border-border p-3">
            <div className="space-y-0.5">
              <Label>Backup frequency</Label>
              <p className="text-xs text-muted-foreground">How often a backup is taken automatically.</p>
            </div>
            <Select
              value={backup.frequency}
              onValueChange={(v) =>
                updateSettings.mutate({
                  backup: { ...backup, frequency: v as BackupSettings["frequency"] },
                })
              }
            >
              <SelectTrigger className="w-[140px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="daily">Daily</SelectItem>
                <SelectItem value="weekly">Weekly</SelectItem>
                <SelectItem value="monthly">Monthly</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <div className="space-y-2">
        <h2 className="text-sm font-semibold text-foreground">Available backups</h2>
        <DataTable
          columns={columns}
          data={backups ?? []}
          loading={isLoading}
          skeletonRows={4}
          getRowId={(b) => b.id}
          emptyTitle="No backups yet"
          emptyDescription="Create a backup to protect your data."
        />
      </div>

      <ConfirmDialog
        open={restoreTarget !== null}
        onOpenChange={(open) => !open && setRestoreTarget(null)}
        title="Restore this backup?"
        description={
          <>
            Restoring the backup from{" "}
            <span className="font-medium text-foreground">
              {restoreTarget && formatDateTime(restoreTarget.created_at)}
            </span>{" "}
            will replace all current data. Anything recorded since then will be lost. This cannot be undone.
          </>
        }
        destructive
        confirmLabel="Restore"
        loading={restoreBackup.isPending}
        onConfirm={() => {
          if (restoreTarget) restoreBackup.mutate(restoreTarget);
          setRestoreTarget(null);
        }}
      />
    </div>
  );
}
