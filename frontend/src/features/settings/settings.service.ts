import { apiGet, apiPatch, apiPost } from "@/lib/api/client";
import { endpoints } from "@/lib/api/endpoints";
import { env } from "@/config/env";
import { settingsMock } from "./settings.mock";
import type { BackupRecord, Settings } from "./types";

/** Triggers the browser's native save-file dialog for an in-memory blob. */
function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

/**
 * Settings service. Settings are a single document rather than a collection, so
 * this is a get/patch pair rather than the CRUD factory.
 *
 * Backups are produced and stored by the backend (a Celery task writing to disk
 * or object storage); the frontend only triggers and lists them.
 */
export const settingsService = {
  get(): Promise<Settings> {
    if (env.useMocks) return settingsMock.get();
    return apiGet<Settings>(endpoints.settings.company);
  },

  update(patch: Partial<Settings>): Promise<Settings> {
    if (env.useMocks) return settingsMock.update(patch);
    return apiPatch<Settings>(endpoints.settings.company, patch);
  },

  async uploadLogo(file: File): Promise<Settings> {
    if (env.useMocks) {
      const current = await settingsMock.get();
      const url = URL.createObjectURL(file);
      return settingsMock.update({ company: { ...current.company, logo_url: url } });
    }
    const form = new FormData();
    form.append("logo", file);
    return apiPost<Settings>(endpoints.settings.companyLogo, form, {
      headers: { "Content-Type": "multipart/form-data" },
    });
  },

  listBackups(): Promise<BackupRecord[]> {
    if (env.useMocks) return settingsMock.listBackups();
    return apiGet<BackupRecord[]>("/settings/backups/");
  },

  createBackup(): Promise<BackupRecord> {
    if (env.useMocks) return settingsMock.createBackup();
    return apiPost<BackupRecord>(endpoints.settings.backups);
  },

  async downloadBackup(backup: BackupRecord): Promise<void> {
    if (env.useMocks) return;
    const blob = await apiGet<Blob>(endpoints.settings.backupDownload(backup.id), {
      responseType: "blob",
    });
    triggerDownload(blob, backup.id);
  },

  restoreBackup(backup: BackupRecord): Promise<{ status: string }> {
    if (env.useMocks) return Promise.resolve({ status: "restored" });
    return apiPost<{ status: string }>(endpoints.settings.backupRestore(backup.id));
  },
};
