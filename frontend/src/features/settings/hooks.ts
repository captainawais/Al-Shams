import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { settingsService } from "./settings.service";
import type { BackupRecord, Settings } from "./types";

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
      qc.setQueryData(settingsKeys.all, updated);
      qc.invalidateQueries({ queryKey: ["branding"] });
      qc.invalidateQueries({ queryKey: ["receipt-profile"] });
      toast.success("Logo updated.");
    },
    onError: () => toast.error("Could not upload the logo."),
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
