/**
 * Preload script for the one-time database setup window. Exposes a narrow,
 * explicit bridge — the renderer never gets raw Node/IPC access.
 */
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("setupApi", {
  submitCredentials: (credentials) => ipcRenderer.invoke("setup:submit-credentials", credentials),
  chooseSqlite: () => ipcRenderer.invoke("setup:choose-sqlite"),
  notifyComplete: () => ipcRenderer.send("setup:complete"),
  onProgress: (callback) => ipcRenderer.on("setup:progress", (_event, message) => callback(message)),
});
