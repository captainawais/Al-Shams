import { useEffect } from "react";
import { registerShortcutHandler } from "./handlers";

/**
 * Registers a page-scoped shortcut handler while the calling component is
 * mounted, e.g. `useShortcutHandler("pos.openPayment", handleOpenPayment)`
 * in `PosPage`. `handler` should be memoised with `useCallback` — a new
 * reference every render just re-registers the same handler harmlessly, but
 * a stable one avoids the churn.
 */
export function useShortcutHandler(actionId: string | undefined, handler: () => void): void {
  useEffect(() => {
    if (!actionId) return;
    return registerShortcutHandler(actionId, handler);
  }, [actionId, handler]);
}
