/**
 * Smart POS Software — desktop main process.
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

const { app, BrowserWindow, ipcMain, dialog } = require("electron");
const path = require("node:path");
const fs = require("node:fs");
const { spawn, execFile } = require("node:child_process");
const http = require("node:http");

// Electron defaults app.getPath("userData") to package.json's "name" field
// (an npm-style slug, "smart-pos-software-desktop") rather than the
// customer-facing product name — set it explicitly so the data folder a
// customer might stumble into (%APPDATA%/...) matches the product they
// installed, not an internal package identifier.
app.setName("Smart POS Software");

// Full technical detail (stack traces, pip/Django output) is written here,
// never shown directly to the customer — see `logTechnicalError` /
// `showFriendlyError` below.
const LOG_DIR = path.join(app.getPath("userData"), "logs");
const LOG_FILE = path.join(LOG_DIR, "startup.log");

function logTechnicalError(context, error) {
  try {
    fs.mkdirSync(LOG_DIR, { recursive: true });
    const entry = `[${new Date().toISOString()}] ${context}\n${error?.stack || error?.message || error}\n\n`;
    fs.appendFileSync(LOG_FILE, entry);
  } catch {
    // Logging itself failing must never crash startup or surface to the customer.
  }
  console.error(context, error);
}

/**
 * A short, non-technical message safe to show in a dialog. The customer never
 * sees a stack trace, a Python traceback, or raw pip/Django output — those go
 * to `LOG_FILE` only, via `logTechnicalError`.
 */
function friendlyMessage(context) {
  const messages = {
    python_missing:
      "Python could not be found on this computer. Please install Python 3.11 or newer " +
      "(see INSTALLATION.md), then restart Smart POS Software.",
    dependency_install_failed:
      "Setting up the application failed. Please check your internet connection and " +
      "restart Smart POS Software. If this keeps happening, contact support.",
    database_setup_failed:
      "Could not connect to PostgreSQL with those details. Check that PostgreSQL is " +
      "running and the username/password are correct, then try again.",
    migration_failed:
      "The application database could not be prepared. Please contact support — " +
      "technical details have been saved to a log file for troubleshooting.",
    server_start_failed:
      "The application server did not start in time. Please restart Smart POS Software. " +
      "If this keeps happening, contact support.",
  };
  return messages[context] || "Something went wrong while starting Smart POS Software. Please contact support.";
}

/** Errors that are already written as clean, customer-facing text (no stack, short). */
function isAlreadyFriendly(error) {
  const text = error?.message || String(error);
  return !text.includes("Traceback (most recent call last)") && text.split("\n").length <= 2 && text.length < 300;
}

function showFriendlyError(context, error) {
  logTechnicalError(context, error);
  const message = isAlreadyFriendly(error) ? error.message : friendlyMessage(context);
  dialog.showErrorBox("Smart POS Software", `${message}\n\nLog file: ${LOG_FILE}`);
}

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
// Set just before we programmatically close the bootstrap window because
// setup succeeded and we're about to open the main window — distinguishes
// that from the customer closing the setup window themselves to cancel,
// which should quit the app for real (see `window-all-closed` below).
let isTransitioningToMainWindow = false;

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

// Default (recommended) database location — inside Electron's per-user app
// data folder, never inside the (possibly read-only, possibly per-machine)
// install directory. Created on first launch if SQLite mode is chosen.
const SQLITE_DB_PATH = path.join(app.getPath("userData"), "database", "smartpos.sqlite3");

/** Merge key=value pairs into backend/.env, preserving any other existing keys. */
function writeEnvFile(vars) {
  let lines = fs.existsSync(ENV_FILE) ? fs.readFileSync(ENV_FILE, "utf-8").split("\n") : [];
  for (const [key, value] of Object.entries(vars)) {
    const prefix = `${key}=`;
    const index = lines.findIndex((line) => line.startsWith(prefix));
    const line = `${key}=${value}`;
    if (index >= 0) lines[index] = line;
    else lines.push(line);
  }
  fs.writeFileSync(ENV_FILE, lines.filter((l) => l.trim() !== "").join("\n") + "\n");
}

/** True once either SQLite or PostgreSQL has been configured in backend/.env. */
function isDatabaseProvisioned() {
  if (!fs.existsSync(ENV_FILE)) return false;
  const contents = fs.readFileSync(ENV_FILE, "utf-8");
  const usesSqlite = /^USE_SQLITE=True/im.test(contents);
  if (usesSqlite) return /^SQLITE_DB_PATH=.+/m.test(contents);
  return /^DATABASE_URL=postgres/m.test(contents);
}

/** SQLite mode: no PostgreSQL, no admin credentials — just pick the file location and migrate. */
async function chooseSqliteMode() {
  fs.mkdirSync(path.dirname(SQLITE_DB_PATH), { recursive: true });
  writeEnvFile({
    USE_SQLITE: "True",
    SQLITE_DB_PATH: SQLITE_DB_PATH.replace(/\\/g, "/"),
  });
  if (!/^DJANGO_SECRET_KEY=/m.test(fs.existsSync(ENV_FILE) ? fs.readFileSync(ENV_FILE, "utf-8") : "")) {
    writeEnvFile({ DJANGO_SECRET_KEY: require("node:crypto").randomBytes(40).toString("base64url") });
  }
  await runMigrations();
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
      nodeIntegration: false,
      sandbox: true,
    },
  });
  bootstrapWindow.setMenuBarVisibility(false);
  hardenWindowNavigation(bootstrapWindow);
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
      nodeIntegration: false,
      sandbox: true,
    },
  });
  mainWindow.setMenuBarVisibility(false);
  hardenWindowNavigation(mainWindow);
  mainWindow.loadFile(path.join(FRONTEND_DIR, "index.html"));
}

/**
 * Electron security best practice: this app never needs to navigate away
 * from its own local UI or open new BrowserWindows. A `mailto:`/`https:`
 * link (e.g. the About screen's support emails) opens in the customer's
 * default mail/browser app instead of inside Electron.
 */
function hardenWindowNavigation(window) {
  window.webContents.on("will-navigate", (event, url) => {
    if (!url.startsWith("file://")) event.preventDefault();
  });
  window.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("mailto:") || url.startsWith("https:")) {
      require("electron").shell.openExternal(url);
    }
    return { action: "deny" };
  });
}

/**
 * Django's CLI prints a clean one-line message for expected failures
 * (`CommandError`, e.g. "wrong password") but a full Python traceback for
 * anything unexpected. Only the former is safe to show directly — anything
 * that looks like a traceback is replaced with a generic message, with the
 * real detail always going to the log file via `logTechnicalError`.
 */
function sanitizeForCustomer(error) {
  if (isAlreadyFriendly(error)) return error.message;
  logTechnicalError("database_setup_failed", error);
  return friendlyMessage("database_setup_failed");
}

ipcMain.handle("setup:submit-credentials", async (_event, credentials) => {
  try {
    await runBootstrapDb(credentials);
    await runMigrations();
    return { ok: true };
  } catch (error) {
    return { ok: false, message: sanitizeForCustomer(error) };
  }
});

ipcMain.handle("setup:choose-sqlite", async () => {
  try {
    await chooseSqliteMode();
    return { ok: true };
  } catch (error) {
    logTechnicalError("database_setup_failed", error);
    return { ok: false, message: friendlyMessage("migration_failed") };
  }
});

async function boot() {
  let step = "dependency_install_failed";
  try {
    await ensureVirtualEnvironment();

    if (!isDatabaseProvisioned()) {
      step = "database_setup_failed";
      createBootstrapWindow();
      // The renderer calls `setup:submit-credentials`/`setup:choose-sqlite`
      // once the customer completes the form; we wait here until that IPC
      // call has succeeded. If the customer closes the window instead
      // (canceling setup), resolve with "cancelled" so boot() can exit
      // cleanly rather than hang forever waiting for a signal that will
      // never come.
      const outcome = await new Promise((resolve) => {
        ipcMain.once("setup:complete", () => resolve("completed"));
        bootstrapWindow.once("closed", () => resolve("cancelled"));
      });
      if (outcome === "cancelled") {
        app.quit();
        return;
      }
      isTransitioningToMainWindow = true;
      bootstrapWindow?.close();
    } else {
      step = "migration_failed";
      await runMigrations();
    }

    step = "server_start_failed";
    await startDjangoServer();
    createMainWindow();
    isTransitioningToMainWindow = false;
  } catch (error) {
    showFriendlyError(step, error);
    app.quit();
  }
}

app.whenReady().then(boot);

// The bootstrap window is intentionally closed mid-startup once database
// setup succeeds (see `boot()`), *before* the main window opens — without
// this guard, Electron's default "quit when the last window closes"
// behavior would race ahead and quit the whole app right then, never
// reaching `createMainWindow()`. `isTransitioningToMainWindow` is the signal
// for exactly that moment; the customer closing the setup window themselves
// to cancel (which does *not* set that flag — see boot()) still quits
// immediately, as expected.
app.on("window-all-closed", () => {
  if (isTransitioningToMainWindow) return;
  if (backendProcess) backendProcess.kill();
  if (process.platform !== "darwin") app.quit();
});

app.on("before-quit", () => {
  if (backendProcess) backendProcess.kill();
});
