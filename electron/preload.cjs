const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("electronAPI", {
  hideDashboardWidget: () => ipcRenderer.invoke("hide-dashboard-widget"),
  getDashboardPinned: () => ipcRenderer.invoke("get-dashboard-pinned"),
  setDashboardPinned: (pinned) => ipcRenderer.invoke("set-dashboard-pinned", pinned),
  setDashboardIgnoreMouse: (ignore) => ipcRenderer.invoke("set-dashboard-ignore-mouse", ignore),
  getDisplays: () => ipcRenderer.invoke("get-displays"),
  setDashboardDisplay: (displayId) => ipcRenderer.invoke("set-dashboard-display", displayId),
  cycleDashboardDisplay: () => ipcRenderer.invoke("cycle-dashboard-display"),
  getAutoLaunch: () => ipcRenderer.invoke("get-auto-launch"),
  setAutoLaunch: (enabled) => ipcRenderer.invoke("set-auto-launch", enabled),
  getAppVersion: () => ipcRenderer.invoke("get-app-version"),
  checkForUpdates: () => ipcRenderer.invoke("check-for-updates"),
  downloadAndRunUpdate: (payload) => ipcRenderer.invoke("download-and-run-update", payload),
  onUpdateProgress: (cb) => {
    const handler = (_e, percent) => cb(percent);
    ipcRenderer.on("update-download-progress", handler);
    return () => ipcRenderer.removeListener("update-download-progress", handler);
  },
  onTriggerUpdateCheck: (cb) => {
    const handler = () => cb();
    ipcRenderer.on("trigger-update-check", handler);
    return () => ipcRenderer.removeListener("trigger-update-check", handler);
  },
  showNotification: (title, body) =>
    ipcRenderer.invoke("show-routine-notification", { title, body }),
  isElectron: true,
});
