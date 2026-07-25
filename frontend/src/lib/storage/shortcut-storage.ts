/**
 * Persistence for keyboard shortcut overrides.
 *
 * Keyboard shortcuts are a per-install preference, not a shared business
 * setting — there's no per-user preference field on the backend `User`/
 * `Company` models to extend, and this mirrors the existing client-only
 * pattern already used for theme/language. Overrides live entirely in
 * localStorage; the factory defaults in `features/shortcuts/registry.ts`
 * are the fallback whenever no override is stored.
 */
import type { ShortcutOverrides } from "@/features/shortcuts/types";

const STORAGE_KEY = "alshams.shortcuts";

function safeGet(): ShortcutOverrides {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as ShortcutOverrides) : {};
  } catch {
    return {};
  }
}

function safeSet(overrides: ShortcutOverrides): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(overrides));
  } catch {
    /* Storage may be unavailable (private mode / Electron sandbox). */
  }
}

export const shortcutStorage = {
  getOverrides: safeGet,

  setOverride: (actionId: string, combo: string | null): ShortcutOverrides => {
    const overrides = { ...safeGet(), [actionId]: combo };
    safeSet(overrides);
    return overrides;
  },

  resetOne: (actionId: string): ShortcutOverrides => {
    const overrides = { ...safeGet() };
    delete overrides[actionId];
    safeSet(overrides);
    return overrides;
  },

  resetAll: (): ShortcutOverrides => {
    safeSet({});
    return {};
  },

  /** Raw export for the Settings page's "Export" button. */
  exportJson: (): string => JSON.stringify(safeGet(), null, 2),

  /** Raw import for the Settings page's "Import" button. */
  importJson: (json: string): ShortcutOverrides => {
    const parsed = JSON.parse(json) as unknown;
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
      throw new Error("Invalid shortcut file — expected a JSON object.");
    }
    const overrides = parsed as ShortcutOverrides;
    safeSet(overrides);
    return overrides;
  },
};
