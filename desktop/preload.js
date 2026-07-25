/**
 * Preload script for the main application window. Runs in an isolated
 * context with access to Node — exposes a flag so the React app can pick
 * HashRouter over BrowserRouter (see `frontend/src/app/router/AppRouter.tsx`),
 * plus a narrow bridge for restoring a database file from the sign-in
 * screen without going through the (not-yet-authenticated) REST API.
 */
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("isElectron", true);

contextBridge.exposeInMainWorld("electronApi", {
  restoreDatabase: () => ipcRenderer.invoke("app:restore-database"),
  // Returns an unsubscribe function so the renderer can remove its listener
  // once a restore attempt finishes, rather than accumulating one per click.
  onRestoreProgress: (callback) => {
    const listener = (_event, message) => callback(message);
    ipcRenderer.on("restore:progress", listener);
    return () => ipcRenderer.removeListener("restore:progress", listener);
  },
});
