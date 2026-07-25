import { useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { paths } from "@/app/router/paths";
import { comboFromEvent, shouldIgnoreInFormField } from "./combo";
import { useEffectiveShortcuts } from "./store";
import { getPageShortcutHandler } from "./handlers";

type Handler = () => void;

/** Global (always-available) actions handled centrally by navigating —
 *  page-scoped actions are dispatched to whatever the current page
 *  registered via `registerShortcutHandler`/`useShortcutHandler`. */
function useGlobalShortcutHandlers() {
  const navigate = useNavigate();
  return useMemo<Record<string, Handler>>(
    () => ({
      "customer.new": () => navigate(paths.customers),
      "customer.search": () => navigate(paths.customers),
      "reports.open": () => navigate(paths.reports),
      "settings.open": () => navigate(paths.settings),
      "settings.backup": () => navigate(paths.settings),
    }),
    [navigate]
  );
}

/**
 * Mounts one global keydown listener that matches the pressed combo against
 * the merged registry+override map (see `store.ts`) and dispatches to either
 * a global handler or whatever page-scoped handler is currently registered.
 * Mirrors the single-listener pattern POS already used for its two hardcoded
 * shortcuts, generalized so every screen shares one dispatcher instead of
 * each page rolling its own `window.addEventListener("keydown", ...)`.
 */
export function ShortcutProvider({ children }: { children: React.ReactNode }) {
  const shortcuts = useEffectiveShortcuts();
  const globalHandlers = useGlobalShortcutHandlers();

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      const combo = comboFromEvent(event);
      if (!combo || shouldIgnoreInFormField(event, combo)) return;

      const match = shortcuts.find((s) => s.combo === combo);
      if (!match || !match.action.implemented) return;

      const globalHandler = globalHandlers[match.action.id];
      const handler = globalHandler ?? getPageShortcutHandler(match.action.id);
      if (!handler) return;

      event.preventDefault();
      handler();
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [shortcuts, globalHandlers]);

  return <>{children}</>;
}
