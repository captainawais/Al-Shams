/**
 * Preload script for the main application window. Runs in an isolated
 * context with access to Node — the only thing it exposes to the page is a
 * flag so the React app can pick HashRouter over BrowserRouter (see
 * `frontend/src/app/router/AppRouter.tsx`).
 */
const { contextBridge } = require("electron");

contextBridge.exposeInMainWorld("isElectron", true);
