import { apiGet, apiPatch, apiPost } from "@/lib/api/client";
import { endpoints } from "@/lib/api/endpoints";
import { env } from "@/config/env";
import { settingsMock } from "./settings.mock";
import type { BackupRecord, DatabaseInfo, ImportEntity, ImportResult, LogoUploadResponse, Settings } from "./types";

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

  async uploadLogo(file: File): Promise<LogoUploadResponse> {
    if (env.useMocks) {
      const current = await settingsMock.get();
      const url = URL.createObjectURL(file);
      const updated = await settingsMock.update({
        company: { ...current.company, logo_url: url, logo_thumbnail_url: url },
      });
      return { ...updated, warning: null };
    }
    const form = new FormData();
    form.append("logo", file);
    return apiPost<LogoUploadResponse>(endpoints.settings.companyLogo, form, {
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

  sendTestEmail(recipient: string): Promise<{ status: string }> {
    if (env.useMocks) return settingsMock.sendTestEmail(recipient);
    return apiPost<{ status: string }>(endpoints.settings.testEmail, { recipient });
  },

  getDatabaseInfo(): Promise<DatabaseInfo> {
    if (env.useMocks) {
      return Promise.resolve({
        engine: "sqlite3",
        size_bytes: 18_900_000,
        django_version: "5.2",
        migrations_up_to_date: true,
        pending_migrations: 0,
      });
    }
    return apiGet<DatabaseInfo>(endpoints.settings.databaseInfo);
  },

  async exportAllData(): Promise<void> {
    if (env.useMocks) return;
    const blob = await apiGet<Blob>(endpoints.settings.dataExport, { responseType: "blob" });
    triggerDownload(blob, "smart-pos-data-export.xlsx");
  },

  importData(entity: ImportEntity, file: File): Promise<ImportResult> {
    if (env.useMocks) return Promise.resolve({ created: 0, total: 0, errors: [] });
    const form = new FormData();
    form.append("file", file);
    return apiPost<ImportResult>(endpoints.settings.dataImport(entity), form, {
      headers: { "Content-Type": "multipart/form-data" },
    });
  },
};
