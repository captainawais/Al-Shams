import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { queryKeys } from "@/lib/api/query-keys";
import { settingsService } from "./settings.service";
import type { BackupRecord, ImportEntity, ImportResult, Settings } from "./types";

const settingsKeys = {
  all: ["settings"] as const,
  backups: ["settings", "backups"] as const,
};

/** The full settings document. */
export function useSettings() {
  return useQuery({
    queryKey: settingsKeys.all,
    queryFn: () => settingsService.get(),
  });
}

/** Patch any section of settings; the cache is seeded with the response. */
export function useUpdateSettings() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (patch: Partial<Settings>) => settingsService.update(patch),
    onSuccess: (updated) => {
      qc.setQueryData(settingsKeys.all, updated);
      qc.invalidateQueries({ queryKey: ["branding"] });
      qc.invalidateQueries({ queryKey: ["receipt-profile"] });
      toast.success("Settings saved.");
    },
  });
}

/** Upload/replace the business logo — updates the sidebar, receipts, and login screen. */
export function useUploadLogo() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (file: File) => settingsService.uploadLogo(file),
    onSuccess: (updated) => {
      const { warning, ...settings } = updated;
      qc.setQueryData(settingsKeys.all, settings);
      qc.invalidateQueries({ queryKey: ["branding"] });
      qc.invalidateQueries({ queryKey: ["receipt-profile"] });
      if (warning) {
        toast.warning(warning);
      } else {
        toast.success("Logo updated.");
      }
    },
    onError: () => toast.error("Could not upload the logo."),
  });
}

/** Send a test email through whatever SMTP settings are currently saved. */
export function useSendTestEmail() {
  return useMutation({
    mutationFn: (recipient: string) => settingsService.sendTestEmail(recipient),
    onSuccess: () => toast.success("Test email sent — check the inbox."),
    onError: () => toast.error("Could not send the test email. Check the SMTP settings."),
  });
}

/** Read-only database diagnostics for Settings → About. */
export function useDatabaseInfo() {
  return useQuery({
    queryKey: ["settings", "database-info"],
    queryFn: () => settingsService.getDatabaseInfo(),
  });
}

/** Available backups, newest first. */
export function useBackups() {
  return useQuery({
    queryKey: settingsKeys.backups,
    queryFn: () => settingsService.listBackups(),
  });
}

/** Trigger a manual backup now. */
export function useCreateBackup() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => settingsService.createBackup(),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: settingsKeys.backups });
      qc.invalidateQueries({ queryKey: settingsKeys.all });
      toast.success("Backup created successfully.");
    },
  });
}

/** Download a backup file to the browser's default downloads location. */
export function useDownloadBackup() {
  return useMutation({
    mutationFn: (backup: BackupRecord) => settingsService.downloadBackup(backup),
    onError: () => toast.error("Could not download this backup."),
  });
}

/** Restore the database from a backup — overwrites all current data. */
export function useRestoreBackup() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (backup: BackupRecord) => settingsService.restoreBackup(backup),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: settingsKeys.all });
      toast.success("Database restored successfully.");
    },
    onError: () => toast.error("Restore failed. Check the backend logs."),
  });
}

/** Download the full business catalog (products, customers, etc.) as one Excel workbook. */
export function useExportAllData() {
  return useMutation({
    mutationFn: () => settingsService.exportAllData(),
    onSuccess: () => toast.success("Export started — check your downloads."),
    onError: () => toast.error("Could not export data."),
  });
}

/** Bulk-import products or customers from a CSV/Excel file matching the export's headers. */
export function useImportData() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ entity, file }: { entity: ImportEntity; file: File }) =>
      settingsService.importData(entity, file),
    onSuccess: (result: ImportResult) => {
      if (result.errors.length === 0) {
        toast.success(`Imported ${result.created} of ${result.total} rows.`);
      } else {
        toast.warning(`Imported ${result.created} of ${result.total} rows — ${result.errors.length} row(s) had errors.`);
      }
      qc.invalidateQueries({ queryKey: queryKeys.products.all });
      qc.invalidateQueries({ queryKey: queryKeys.customers.all });
    },
    onError: () => toast.error("Import failed. Check the file format."),
  });
}
