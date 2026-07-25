/** Where a shortcut is active. "global" works on every screen; others only
 *  fire while the matching page is mounted (it registers a handler). */
export type ShortcutScope = "global" | "pos" | "inventory";

/** A single customizable keyboard shortcut. */
export interface ShortcutAction {
  id: string;
  /** Human-readable name shown in Settings → Keyboard Shortcuts. */
  label: string;
  /** Longer description of what it does. */
  description: string;
  /** Factory-default binding, in the normalized form `combo()` produces. */
  defaultKey: string;
  scope: ShortcutScope;
  /**
   * Whether a live handler exists yet. Unimplemented actions still appear in
   * the registry (so the binding can be reserved/customized ahead of time —
   * "Future Ready" per the spec) but do nothing when pressed, and are shown
   * as "Not yet available" in Settings.
   */
  implemented: boolean;
}

/** A user override: `null` means the action is disabled. */
export type ShortcutOverrides = Record<string, string | null>;
