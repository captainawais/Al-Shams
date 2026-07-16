/**
 * Al Shams Traders ERP — desktop main process.
 *
 * Orchestrates everything the customer never has to do by hand: finds a
 * Python interpreter, creates a private virtual environment and installs the
 * backend's dependencies into it on first launch, collects PostgreSQL admin
 * credentials once to provision the application database, runs migrations,
 * starts the Django backend on 127.0.0.1, and only then loads the UI.
 *
 * Every later launch skips straight to "start Django, load the UI" because
 * backend/.env already records a working DATABASE_URL.
 */

const { app, BrowserWindow, ipcMain } = require("electron");
const path = require("node:path");
const fs = require("node:fs");
const { spawn, execFile } = require("node:child_process");
const http = require("node:http");

const isPackaged = app.isPackaged;
const BACKEND_DIR = isPackaged
  ? path.join(process.resourcesPath, "backend")
  : path.join(__dirname, "..", "backend");
const FRONTEND_DIR = isPackaged
  ? path.join(process.resourcesPath, "frontend")
  : path.join(__dirname, "..", "frontend", "dist");
const VENV_DIR = path.join(BACKEND_DIR, ".venv");
const ENV_FILE = path.join(BACKEND_DIR, ".env");
const DJANGO_SETTINGS_MODULE = "config.settings.desktop";
const BACKEND_PORT = 8000;
const BACKEND_URL = `http://127.0.0.1:${BACKEND_PORT}`;

let mainWindow = null;
let bootstrapWindow = null;
let backendProcess = null;

function venvPython() {
  return process.platform === "win32"
    ? path.join(VENV_DIR, "Scripts", "python.exe")
    : path.join(VENV_DIR, "bin", "python");
}

function sendProgress(message) {
  console.log(`[setup] ${message}`);
  if (bootstrapWindow && !bootstrapWindow.isDestroyed()) {
    bootstrapWindow.webContents.send("setup:progress", message);
  }
}

function run(command, args, options = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd: BACKEND_DIR, shell: false, ...options });
    let stdout = "";
    let stderr = "";
    child.stdout?.on("data", (d) => (stdout += d.toString()));
    child.stderr?.on("data", (d) => (stderr += d.toString()));
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) resolve({ stdout, stderr });
      else reject(new Error(stderr || stdout || `${command} exited with code ${code}`));
    });
  });
}

function findSystemPython() {
  return new Promise((resolve, reject) => {
    const candidates = process.platform === "win32" ? ["py", "python"] : ["python3", "python"];

    function tryNext(i) {
      if (i >= candidates.length) {
        reject(
          new Error(
            "Python 3.11+ was not found on this computer. Install it from python.org and " +
              "re-launch the application — see INSTALLATION.md."
          )
        );
        return;
      }
      execFile(candidates[i], ["--version"], (error) => {
        if (error) tryNext(i + 1);
        else resolve(candidates[i]);
      });
    }
    tryNext(0);
  });
}

async function ensureVirtualEnvironment() {
  if (fs.existsSync(venvPython())) {
    return;
  }

  sendProgress("Setting up the application runtime (first launch only)…");
  const systemPython = await findSystemPython();

  sendProgress("Creating a private Python environment…");
  await run(systemPython, ["-m", "venv", ".venv"]);

  sendProgress("Installing backend dependencies (this can take a few minutes)…");
  await run(venvPython(), ["-m", "pip", "install", "--upgrade", "pip"]);
  await run(venvPython(), ["-m", "pip", "install", "-r", "requirements/prod.txt"]);
}

function isDatabaseProvisioned() {
  if (!fs.existsSync(ENV_FILE)) return false;
  const contents = fs.readFileSync(ENV_FILE, "utf-8");
  const hasDatabaseUrl = /^DATABASE_URL=postgres/m.test(contents);
  const usesSqlite = /^USE_SQLITE=True/mi.test(contents);
  return hasDatabaseUrl && !usesSqlite;
}

async function runBootstrapDb(credentials) {
  const args = [
    "manage.py",
    "bootstrap_db",
    "--pg-host", credentials.host || "localhost",
    "--pg-port", String(credentials.port || 5432),
    "--pg-admin-user", credentials.adminUser,
    "--pg-admin-password", credentials.adminPassword,
    "--app-db-name", credentials.appDbName || "alshams",
    "--app-db-user", credentials.appDbUser || "alshams_app",
    "--json",
  ];

  const env = { ...process.env, DJANGO_SETTINGS_MODULE: "config.settings.dev" };
  const { stdout } = await run(venvPython(), args, { env });
  const jsonLine = stdout.trim().split("\n").pop();
  return JSON.parse(jsonLine);
}

async function runMigrations() {
  sendProgress("Setting up the database…");
  const env = { ...process.env, DJANGO_SETTINGS_MODULE };
  await run(venvPython(), ["manage.py", "migrate", "--noinput"], { env });
}

function waitForHealthCheck(timeoutMs = 60000) {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    function check() {
      const req = http.get(`${BACKEND_URL}/health/`, (res) => {
        if (res.statusCode === 200) {
          resolve();
        } else if (Date.now() - start > timeoutMs) {
          reject(new Error("Backend did not become healthy in time."));
        } else {
          setTimeout(check, 500);
        }
      });
      req.on("error", () => {
        if (Date.now() - start > timeoutMs) {
          reject(new Error("Backend did not become healthy in time."));
        } else {
          setTimeout(check, 500);
        }
      });
    }
    check();
  });
}

function startDjangoServer() {
  sendProgress("Starting the application server…");
  const env = { ...process.env, DJANGO_SETTINGS_MODULE };
  backendProcess = spawn(
    venvPython(),
    ["manage.py", "runserver", `127.0.0.1:${BACKEND_PORT}`, "--noreload"],
    { cwd: BACKEND_DIR, env }
  );
  backendProcess.stdout.on("data", (d) => console.log(`[django] ${d}`));
  backendProcess.stderr.on("data", (d) => console.error(`[django] ${d}`));
  return waitForHealthCheck();
}

function createBootstrapWindow() {
  bootstrapWindow = new BrowserWindow({
    width: 560,
    height: 520,
    resizable: false,
    icon: path.join(__dirname, "build", "icon.png"),
    webPreferences: {
      preload: path.join(__dirname, "bootstrap", "bootstrap-preload.js"),
      contextIsolation: true,
    },
  });
  bootstrapWindow.setMenuBarVisibility(false);
  bootstrapWindow.loadFile(path.join(__dirname, "bootstrap", "bootstrap.html"));
}

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 700,
    icon: path.join(__dirname, "build", "icon.png"),
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
    },
  });
  mainWindow.setMenuBarVisibility(false);
  mainWindow.loadFile(path.join(FRONTEND_DIR, "index.html"));
}

ipcMain.handle("setup:submit-credentials", async (_event, credentials) => {
  try {
    await runBootstrapDb(credentials);
    await runMigrations();
    return { ok: true };
  } catch (error) {
    return { ok: false, message: error.message };
  }
});

async function boot() {
  try {
    await ensureVirtualEnvironment();

    if (!isDatabaseProvisioned()) {
      createBootstrapWindow();
      // The renderer calls `setup:submit-credentials` above once the
      // customer submits the PostgreSQL admin form; we simply wait here
      // until that IPC call has succeeded and the window is closed.
      await new Promise((resolve) => {
        ipcMain.once("setup:complete", resolve);
      });
      bootstrapWindow?.close();
    } else {
      await runMigrations();
    }

    await startDjangoServer();
    createMainWindow();
  } catch (error) {
    console.error("Fatal startup error:", error);
    const { dialog } = require("electron");
    dialog.showErrorBox("Al Shams Traders ERP — Startup Failed", error.message);
    app.quit();
  }
}

app.whenReady().then(boot);

app.on("window-all-closed", () => {
  if (backendProcess) backendProcess.kill();
  if (process.platform !== "darwin") app.quit();
});

app.on("before-quit", () => {
  if (backendProcess) backendProcess.kill();
});
