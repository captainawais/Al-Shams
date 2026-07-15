import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { settingsService } from "./settings.service";
import type { Settings } from "./types";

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
      toast.success("Settings saved.");
    },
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
