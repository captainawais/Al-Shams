import { useSyncExternalStore } from "react";
import { shortcutStorage } from "@/lib/storage/shortcut-storage";
import { SHORTCUT_REGISTRY } from "./registry";
import type { ShortcutAction, ShortcutOverrides } from "./types";

/**
 * A minimal external store (subscribe/getSnapshot, per React's
 * `useSyncExternalStore` contract) over `shortcutStorage`, so the Settings
 * page and the global dispatcher both react instantly to a rebind — "changes
 * take effect immediately without restart" per the spec — without needing a
 * server round-trip or React Query (this is a local-only preference).
 */
type Listener = () => void;
const listeners = new Set<Listener>();
let cachedSnapshot: ShortcutOverrides = shortcutStorage.getOverrides();

function emitChange() {
  cachedSnapshot = shortcutStorage.getOverrides();
  listeners.forEach((listener) => listener());
}

function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot(): ShortcutOverrides {
  return cachedSnapshot;
}

export function setShortcutOverride(actionId: string, combo: string | null): void {
  shortcutStorage.setOverride(actionId, combo);
  emitChange();
}

export function resetShortcut(actionId: string): void {
  shortcutStorage.resetOne(actionId);
  emitChange();
}

export function resetAllShortcuts(): void {
  shortcutStorage.resetAll();
  emitChange();
}

export function importShortcuts(json: string): void {
  shortcutStorage.importJson(json);
  emitChange();
}

export function useShortcutOverrides(): ShortcutOverrides {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

export interface EffectiveShortcut {
  action: ShortcutAction;
  /** `null` means the action is disabled — no binding fires it. */
  combo: string | null;
  isCustom: boolean;
}

export function useEffectiveShortcuts(): EffectiveShortcut[] {
  const overrides = useShortcutOverrides();
  return SHORTCUT_REGISTRY.map((action) => {
    const hasOverride = Object.hasOwn(overrides, action.id);
    return {
      action,
      combo: hasOverride ? overrides[action.id] : action.defaultKey,
      isCustom: hasOverride,
    };
  });
}

/** The other action (if any) already bound to `combo` — used for conflict
 *  detection while rebinding in the Settings UI. */
export function findConflict(
  overrides: ShortcutOverrides,
  excludingActionId: string,
  combo: string
): ShortcutAction | null {
  for (const action of SHORTCUT_REGISTRY) {
    if (action.id === excludingActionId) continue;
    const hasOverride = Object.hasOwn(overrides, action.id);
    const effective = hasOverride ? overrides[action.id] : action.defaultKey;
    if (effective === combo) return action;
  }
  return null;
}
