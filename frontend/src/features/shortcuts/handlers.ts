type Handler = () => void;

/** Page-scoped handlers, keyed by action id — set by whichever page is
 *  currently mounted via `useShortcutHandler`. A shortcut pressed while no
 *  matching page is mounted (e.g. a POS key pressed on the Products page)
 *  simply has no handler to call, so it's a safe no-op. */
const pageHandlers = new Map<string, Handler>();

export function registerShortcutHandler(actionId: string, handler: Handler): () => void {
  pageHandlers.set(actionId, handler);
  return () => {
    if (pageHandlers.get(actionId) === handler) pageHandlers.delete(actionId);
  };
}

export function getPageShortcutHandler(actionId: string): Handler | undefined {
  return pageHandlers.get(actionId);
}
