import { apiGet, apiPatch, apiPost } from "@/lib/api/client";
import { endpoints } from "@/lib/api/endpoints";
import { env } from "@/config/env";
import { settingsMock } from "./settings.mock";
import type { BackupRecord, Settings } from "./types";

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

  listBackups(): Promise<BackupRecord[]> {
    if (env.useMocks) return settingsMock.listBackups();
    return apiGet<BackupRecord[]>("/settings/backups/");
  },

  createBackup(): Promise<BackupRecord> {
    if (env.useMocks) return settingsMock.createBackup();
    return apiPost<BackupRecord>("/settings/backups/");
  },
};
