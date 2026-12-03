const {
  app,
  BrowserWindow,
  ipcMain,
  screen,
  Tray,
  Menu,
  shell,
  powerMonitor,
  Notification,
} = require("electron");
const path = require("path");
const fs = require("fs");
const https = require("https");

const GITHUB_REPO = "yerang-k/teacher-desk";

function compareSemver(a, b) {
  const pa = String(a || "0.0.0").replace(/^v/i, "").split(".").map((n) => parseInt(n, 10) || 0);
  const pb = String(b || "0.0.0").replace(/^v/i, "").split(".").map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i++) {
    if ((pa[i] || 0) > (pb[i] || 0)) return 1;
    if ((pa[i] || 0) < (pb[i] || 0)) return -1;
  }
  return 0;
}

function fetchJsonHttps(url) {
  return new Promise((resolve, reject) => {
    const req = https.get(
      url,
      { headers: { "User-Agent": "Teacher-Desk-Updater", Accept: "application/vnd.github+json" } },
      (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          resolve(fetchJsonHttps(res.headers.location));
          return;
        }
        let body = "";
        res.on("data", (c) => (body += c));
        res.on("end", () => {
          if (res.statusCode !== 200) {
            reject(new Error(`GitHub 응답 오류 (${res.statusCode})`));
            return;
          }
          try {
            resolve(JSON.parse(body));
          } catch (e) {
            reject(e);
          }
        });
      }
    );
    req.on("error", reject);
    req.setTimeout(10000, () => {
      req.destroy(new Error("업데이트 확인 시간 초과"));
    });
  });
}

function downloadFileWithProgress(url, destPath, onProgress) {
  return new Promise((resolve, reject) => {
    const doGet = (targetUrl, depth = 0) => {
      if (depth > 5) {
        reject(new Error("리다이렉트가 너무 많습니다."));
        return;
      }
      const req = https.get(
        targetUrl,
        { headers: { "User-Agent": "Teacher-Desk-Updater" } },
        (res) => {
          if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
            res.resume();
            doGet(res.headers.location, depth + 1);
            return;
          }
          if (res.statusCode !== 200) {
            reject(new Error(`다운로드 실패 (${res.statusCode})`));
            return;
          }
          const total = parseInt(res.headers["content-length"] || "0", 10);
          let received = 0;
          const file = fs.createWriteStream(destPath);
          res.on("data", (chunk) => {
            received += chunk.length;
            if (total > 0 && onProgress) {
              onProgress(Math.min(100, Math.round((received / total) * 100)));
            }
          });
          res.pipe(file);
          file.on("finish", () => {
            file.close(() => resolve(destPath));
          });
          file.on("error", (err) => {
            fs.unlink(destPath, () => reject(err));
          });
        }
      );
      req.on("error", reject);
    };
    doGet(url);
  });
}

async function checkLatestRelease() {
  const currentVersion = app.getVersion();
  const rel = await fetchJsonHttps(`https://api.github.com/repos/${GITHUB_REPO}/releases/latest`);
  const latestVersion = String(rel.tag_name || "").replace(/^v/i, "");
  const assets = Array.isArray(rel.assets) ? rel.assets : [];
  const setupAsset =
    assets.find((a) => /setup.*\.exe$/i.test(a.name || "")) ||
    assets.find((a) => /\.exe$/i.test(a.name || ""));
  return {
    hasUpdate: compareSemver(latestVersion, currentVersion) > 0,
    currentVersion,
    latestVersion: latestVersion || currentVersion,
    releaseNotes: String(rel.body || "").trim(),
    downloadUrl: setupAsset ? setupAsset.browser_download_url : "",
    fileName: setupAsset ? setupAsset.name : `TeacherDesk-Setup-${latestVersion}.exe`,
    releaseUrl: rel.html_url || `https://github.com/${GITHUB_REPO}/releases/latest`,
  };
}

let dashboardWindow = null;
let tray = null;
let isQuitting = false;

function getStatePath() {
  return path.join(app.getPath("userData"), "teacher-desk-state.json");
}

function loadState() {
  try {
    const raw = fs.readFileSync(getStatePath(), "utf8");
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object") return parsed;
  } catch {
    // ignore
  }
  return null;
}

function saveState(patch) {
  try {
    const prev = loadState() || {};
    fs.writeFileSync(getStatePath(), JSON.stringify({ ...prev, ...patch }, null, 2), "utf8");
  } catch {
    // ignore
  }
}

function getDisplayList() {
  const primaryId = screen.getPrimaryDisplay().id;
  return screen.getAllDisplays().map((d, idx) => ({
    id: d.id,
    index: idx + 1,
    isPrimary: d.id === primaryId,
    width: d.workArea.width,
    height: d.workArea.height,
    label: `모니터 ${idx + 1}${d.id === primaryId ? " (주 모니터)" : " (보조)"} · ${d.workArea.width}×${d.workArea.height}`,
  }));
}

function getTargetDisplay(preferredId, preferSecondary = false) {
  const all = screen.getAllDisplays();
  const primary = screen.getPrimaryDisplay();
  if (preferredId !== undefined && preferredId !== null) {
    const match = all.find((d) => d.id === preferredId);
    if (match) return match;
  }
  if (preferSecondary) {
    const secondary = all.find((d) => d.id !== primary.id);
    if (secondary) return secondary;
  }
  return primary;
}

function getDesktopWorkArea() {
  const saved = loadState();
  const target = getTargetDisplay(
    saved && saved.displayId,
    Boolean(saved && saved.preferSecondary)
  );
  const { width, height } = target.workAreaSize;
  const { x, y } = target.workArea;
  return { x, y, width, height, displayId: target.id };
}

function moveDashboardToDisplay(displayId) {
  const primary = screen.getPrimaryDisplay();
  const target = getTargetDisplay(displayId, false);
  saveState({
    displayId: target.id,
    preferSecondary: target.id !== primary.id,
  });
  if (dashboardWindow && !dashboardWindow.isDestroyed()) {
    dashboardWindow.setBounds(target.workArea);
    setTimeout(() => {
      if (dashboardWindow && !dashboardWindow.isDestroyed()) {
        dashboardWindow.setBounds(target.workArea);
      }
    }, 80);
  }
  if (tray) tray.setContextMenu(buildTrayMenu());
  return target.id;
}

const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (dashboardWindow && !dashboardWindow.isDestroyed()) {
      dashboardWindow.show();
      dashboardWindow.moveTop();
    } else {
      createDashboardWindow();
    }
  });
}

const isDev = process.env.ELECTRON_DEV === "true";
const devUrl = "http://localhost:5173";
const distHtml = path.join(__dirname, "../dist/index.html");
const iconPath = path.join(__dirname, "../public/app-icon.ico");

function createDashboardWindow() {
  if (dashboardWindow && !dashboardWindow.isDestroyed()) {
    dashboardWindow.show();
    dashboardWindow.moveTop();
    return;
  }

  const saved = loadState();
  const area = getDesktopWorkArea();
  const pinned = Boolean(saved && saved.pinned);

  dashboardWindow = new BrowserWindow({
    width: area.width,
    height: area.height,
    x: area.x,
    y: area.y,
    transparent: true,
    backgroundColor: "#00000000",
    frame: false,
    alwaysOnTop: pinned,
    skipTaskbar: true,
    resizable: false,
    movable: false,
    hasShadow: false,
    show: false,
    title: "티처 데스크 (Teacher Desk)",
    icon: iconPath,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      nodeIntegration: false,
      contextIsolation: true,
      partition: "persist:teacher-desk",
    },
  });

  const reveal = () => {
    if (!dashboardWindow || dashboardWindow.isDestroyed()) return;
    const latest = getDesktopWorkArea();
    dashboardWindow.setBounds({
      x: latest.x,
      y: latest.y,
      width: latest.width,
      height: latest.height,
    });
    dashboardWindow.show();
    dashboardWindow.moveTop();
    dashboardWindow.setIgnoreMouseEvents(true, { forward: true });
  };

  dashboardWindow.once("ready-to-show", reveal);
  setTimeout(() => {
    if (dashboardWindow && !dashboardWindow.isDestroyed() && !dashboardWindow.isVisible()) {
      reveal();
    }
  }, 1500);

  if (isDev) {
    dashboardWindow.loadURL(devUrl).catch(() => {
      dashboardWindow.loadFile(distHtml);
    });
  } else {
    dashboardWindow.loadFile(distHtml);
  }

  if (pinned) {
    dashboardWindow.setAlwaysOnTop(true, "floating");
  }

  dashboardWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) {
      shell.openExternal(url);
      return { action: "deny" };
    }
    return { action: "allow" };
  });

  let syncTimers = [];
  const applyBounds = () => {
    if (dashboardWindow && !dashboardWindow.isDestroyed()) {
      const next = getDesktopWorkArea();
      dashboardWindow.setBounds({ x: next.x, y: next.y, width: next.width, height: next.height });
    }
    if (tray) tray.setContextMenu(buildTrayMenu());
  };

  const scheduleSync = () => {
    syncTimers.forEach((t) => clearTimeout(t));
    syncTimers = [
      setTimeout(applyBounds, 350),
      setTimeout(applyBounds, 1500),
      setTimeout(applyBounds, 3000),
    ];
  };

  screen.on("display-metrics-changed", scheduleSync);
  screen.on("display-added", scheduleSync);
  screen.on("display-removed", scheduleSync);
  powerMonitor.on("resume", scheduleSync);
  powerMonitor.on("unlock-screen", scheduleSync);

  dashboardWindow.on("close", (e) => {
    if (!isQuitting) {
      e.preventDefault();
      dashboardWindow.hide();
    }
  });

  dashboardWindow.on("closed", () => {
    syncTimers.forEach((t) => clearTimeout(t));
    screen.removeListener("display-metrics-changed", scheduleSync);
    screen.removeListener("display-added", scheduleSync);
    screen.removeListener("display-removed", scheduleSync);
    powerMonitor.removeListener("resume", scheduleSync);
    powerMonitor.removeListener("unlock-screen", scheduleSync);
    dashboardWindow = null;
  });
}

function getAutoLaunchEnabled() {
  try {
    return Boolean(app.getLoginItemSettings().openAtLogin);
  } catch {
    return false;
  }
}

function setAutoLaunchEnabled(enabled) {
  try {
    if (app.isPackaged) {
      app.setLoginItemSettings({ openAtLogin: Boolean(enabled), path: process.execPath });
    } else {
      app.setLoginItemSettings({ openAtLogin: Boolean(enabled) });
    }
    return getAutoLaunchEnabled();
  } catch {
    return false;
  }
}

function buildTrayMenu() {
  return Menu.buildFromTemplate([
    {
      label: "🧩 티처 데스크 보이기/숨기기",
      click: () => {
        if (!dashboardWindow) {
          createDashboardWindow();
        } else if (dashboardWindow.isVisible()) {
          dashboardWindow.hide();
        } else {
          dashboardWindow.show();
          dashboardWindow.moveTop();
        }
      },
    },
    {
      label: "🖥️ 표시 모니터 선택",
      submenu: getDisplayList().map((d) => ({
        label: d.label,
        type: "radio",
        checked: getDesktopWorkArea().displayId === d.id,
        click: () => {
          if (!dashboardWindow) createDashboardWindow();
          moveDashboardToDisplay(d.id);
          dashboardWindow.show();
        },
      })),
    },
    {
      label: "🔄 위젯 화면 새로고침",
      click: () => {
        if (dashboardWindow && !dashboardWindow.isDestroyed()) {
          dashboardWindow.webContents.reloadIgnoringCache();
        }
      },
    },
    {
      label: "🔍 업데이트 확인",
      click: async () => {
        if (dashboardWindow && !dashboardWindow.isDestroyed()) {
          dashboardWindow.show();
          dashboardWindow.moveTop();
          dashboardWindow.webContents.send("trigger-update-check");
        }
      },
    },
    { type: "separator" },
    {
      label: "🚀 Windows 시작 시 자동 실행",
      type: "checkbox",
      checked: getAutoLaunchEnabled(),
      click: (item) => {
        setAutoLaunchEnabled(item.checked);
        if (tray) tray.setContextMenu(buildTrayMenu());
      },
    },
    { type: "separator" },
    {
      label: "종료",
      click: () => {
        isQuitting = true;
        app.quit();
      },
    },
  ]);
}

function createTray() {
  try {
    tray = new Tray(iconPath);
  } catch {
    const { nativeImage } = require("electron");
    tray = new Tray(nativeImage.createEmpty());
  }
  tray.setToolTip("티처 데스크 (Teacher Desk)");
  tray.setContextMenu(buildTrayMenu());
  tray.on("double-click", () => {
    if (!dashboardWindow) createDashboardWindow();
    else {
      dashboardWindow.show();
      dashboardWindow.moveTop();
    }
  });
}

ipcMain.handle("hide-dashboard-widget", () => {
  if (dashboardWindow && !dashboardWindow.isDestroyed()) dashboardWindow.hide();
});

ipcMain.handle("get-dashboard-pinned", () => {
  if (dashboardWindow && !dashboardWindow.isDestroyed()) return dashboardWindow.isAlwaysOnTop();
  const saved = loadState();
  return Boolean(saved && saved.pinned);
});

ipcMain.handle("set-dashboard-pinned", (_e, pinned) => {
  const next = Boolean(pinned);
  if (dashboardWindow && !dashboardWindow.isDestroyed()) {
    dashboardWindow.setAlwaysOnTop(next, "floating");
  }
  saveState({ pinned: next });
  return next;
});

ipcMain.handle("set-dashboard-ignore-mouse", (_e, ignore) => {
  if (dashboardWindow && !dashboardWindow.isDestroyed()) {
    if (ignore) dashboardWindow.setIgnoreMouseEvents(true, { forward: true });
    else dashboardWindow.setIgnoreMouseEvents(false);
  }
});

ipcMain.handle("get-displays", () => ({
  displays: getDisplayList(),
  activeDisplayId: getDesktopWorkArea().displayId,
}));

ipcMain.handle("set-dashboard-display", (_e, displayId) => ({
  displays: getDisplayList(),
  activeDisplayId: moveDashboardToDisplay(displayId),
}));

ipcMain.handle("cycle-dashboard-display", () => {
  const list = getDisplayList();
  if (list.length <= 1) return { displays: list, activeDisplayId: list[0]?.id ?? null };
  const curId = getDesktopWorkArea().displayId;
  const curIdx = list.findIndex((d) => d.id === curId);
  const next = list[(curIdx + 1) % list.length];
  return { displays: list, activeDisplayId: moveDashboardToDisplay(next.id) };
});

ipcMain.handle("get-auto-launch", () => getAutoLaunchEnabled());
ipcMain.handle("set-auto-launch", (_e, enabled) => {
  const result = setAutoLaunchEnabled(enabled);
  if (tray) tray.setContextMenu(buildTrayMenu());
  return result;
});

ipcMain.handle("get-app-version", () => app.getVersion());

ipcMain.handle("check-for-updates", async () => {
  try {
    return { ok: true, ...(await checkLatestRelease()) };
  } catch (err) {
    return {
      ok: false,
      currentVersion: app.getVersion(),
      error: err instanceof Error ? err.message : String(err),
    };
  }
});

ipcMain.handle("download-and-run-update", async (_e, payload) => {
  const downloadUrl = payload && payload.downloadUrl;
  const fileName = (payload && payload.fileName) || "TeacherDesk-Update.exe";
  const releaseUrl = (payload && payload.releaseUrl) || `https://github.com/${GITHUB_REPO}/releases/latest`;
  if (!downloadUrl) {
    await shell.openExternal(releaseUrl);
    return { ok: true, openedBrowser: true };
  }
  try {
    const safeName = path.basename(fileName).replace(/[<>:"/\\|?*]/g, "_");
    const dest = path.join(app.getPath("temp"), safeName);
    await downloadFileWithProgress(downloadUrl, dest, (percent) => {
      if (dashboardWindow && !dashboardWindow.isDestroyed()) {
        dashboardWindow.webContents.send("update-download-progress", percent);
      }
    });
    const openErr = await shell.openPath(dest);
    if (openErr) {
      await shell.openExternal(releaseUrl);
      return { ok: true, openedBrowser: true };
    }
    // 설치 프로그램이 실행되면 기존 앱을 종료해 덮어쓰기가 깔끔하게 진행되도록 함
    setTimeout(() => {
      isQuitting = true;
      app.quit();
    }, 900);
    return { ok: true, launched: true };
  } catch (err) {
    await shell.openExternal(releaseUrl);
    return {
      ok: false,
      openedBrowser: true,
      error: err instanceof Error ? err.message : String(err),
    };
  }
});

ipcMain.handle("show-routine-notification", (_e, payload) => {
  try {
    if (Notification.isSupported()) {
      const n = new Notification({
        title: (payload && payload.title) || "티처 데스크 알림",
        body: (payload && payload.body) || "",
        icon: iconPath,
        silent: false,
      });
      n.on("click", () => {
        if (dashboardWindow && !dashboardWindow.isDestroyed()) {
          dashboardWindow.show();
          dashboardWindow.moveTop();
        }
      });
      n.show();
      return true;
    }
  } catch {
    // ignore
  }
  return false;
});

app.whenReady().then(() => {
  createDashboardWindow();
  createTray();
});

app.on("before-quit", () => {
  isQuitting = true;
});

app.on("window-all-closed", () => {
  // 트레이 유지
});
