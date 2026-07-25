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

// Written only after dependency installation fully succeeds. Checking for
// this — rather than just `venvPython()` existing — matters because venv
// creation is near-instant but installing dependencies can take minutes over
// a slow connection; if that step is interrupted (network drop, closing the
// app), the interpreter is already on disk, so a `python.exe`-only check
// would treat setup as "done" on every later launch and never retry the
// install, permanently failing at the migrate step instead with no way to
// recover short of deleting the .venv folder by hand.
const VENV_READY_MARKER = path.join(BACKEND_DIR, ".venv-ready");

async function ensureVirtualEnvironment() {
  if (fs.existsSync(VENV_READY_MARKER)) {
    return;
  }

  sendProgress("Setting up the application runtime (first launch only)…");
  const systemPython = await findSystemPython();

  sendProgress("Creating a private Python environment…");
  await run(systemPython, ["-m", "venv", ".venv"]);

  sendProgress("Installing backend dependencies (this can take a few minutes)…");
  await run(venvPython(), ["-m", "pip", "install", "--upgrade", "pip"]);
  await run(venvPython(), ["-m", "pip", "install", "-r", "requirements/prod.txt"]);

  fs.writeFileSync(VENV_READY_MARKER, new Date().toISOString());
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

/**
 * Best-effort check for "this SQLite file already has a fully-migrated
 * schema" — used only to self-heal installs from before `SETUP_COMPLETE`
 * existed, without needing to spawn Python just to ask. `sales_sale` is one
 * of the last tables Django creates in dependency order (it depends on
 * catalog/parties/company already existing), so its presence in the raw
 * file bytes is strong evidence migrate ran to completion rather than
 * being interrupted partway through — SQLite stores table/column
 * definitions as literal, greppable SQL text in the file itself.
 */
function sqliteFileLooksFullyMigrated(sqlitePath) {
  try {
    if (!fs.existsSync(sqlitePath)) return false;
    return fs.readFileSync(sqlitePath).includes("sales_sale");
  } catch {
    return false;
  }
}

/**
 * True once a database has been configured in backend/.env and is actually
 * usable. `SETUP_COMPLETE` (written after the first migrate genuinely
 * succeeds — see `chooseSqliteMode()` / `setup:submit-credentials`) is the
 * fast path: config presence alone isn't enough on its own, since that gets
 * written *before* migrations run, so an interrupted first attempt would
 * otherwise look "provisioned" on the next launch and retry-forever with no
 * way back to this screen.
 *
 * But an install from *before* `SETUP_COMPLETE` existed has valid config
 * and no flag at all — treating that as "not provisioned" would reopen the
 * database setup screen on top of an already-working install (this
 * regressed a real install this way once already: two windows — Database
 * Setup and an already-signed-in-capable Login screen — visible at the
 * same time). So a missing flag falls back to checking whether the
 * database itself already looks fully migrated (SQLite) or simply trusts
 * config presence (PostgreSQL, matching this function's original,
 * long-standing behavior) — and self-heals by writing the flag once
 * confirmed, so this fallback only ever runs once per install.
 */
function isDatabaseProvisioned() {
  if (!fs.existsSync(ENV_FILE)) return false;
  const contents = fs.readFileSync(ENV_FILE, "utf-8");
  const usesSqlite = /^USE_SQLITE=True/im.test(contents);
  const configured = usesSqlite
    ? /^SQLITE_DB_PATH=.+/m.test(contents)
    : /^DATABASE_URL=postgres/m.test(contents);
  if (!configured) return false;

  if (/^SETUP_COMPLETE=True/im.test(contents)) return true;

  if (usesSqlite) {
    const pathMatch = contents.match(/^SQLITE_DB_PATH=(.+)$/m);
    const sqlitePath = pathMatch ? pathMatch[1].trim() : null;
    if (sqlitePath && sqliteFileLooksFullyMigrated(sqlitePath)) {
      writeEnvFile({ SETUP_COMPLETE: "True" });
      return true;
    }
    return false;
  }

  return true;
}

/**
 * SQLite mode: no PostgreSQL, no admin credentials — just pick the file
 * location and migrate.
 *
 * A file can already exist at `SQLITE_DB_PATH` from a previous install —
 * the standard location lives in `%APPDATA%`, which uninstalling the app
 * never touches (see INSTALLATION.md's "Uninstalling does not delete your
 * data"). Previously this function never checked for that: it just ran
 * migrate against whatever was already there, which is a no-op on an
 * already-migrated file — so "Create a New Database" silently reconnected
 * to old data instead of actually starting fresh, indistinguishable from
 * "Connect to an existing database." "New" has to actually mean new: if a
 * database is already there, this now confirms before erasing it, so the
 * common (first-ever-launch) case is completely unaffected — no dialog, no
 * added friction — and only a genuine reinstall-over-old-data case pauses
 * to ask, with "Connect to an existing database" pointed out as the escape
 * hatch for anyone who actually wants to keep it.
 */
async function chooseSqliteMode() {
  fs.mkdirSync(path.dirname(SQLITE_DB_PATH), { recursive: true });

  if (fs.existsSync(SQLITE_DB_PATH)) {
    const confirmation = await dialog.showMessageBox(bootstrapWindow, {
      type: "warning",
      buttons: ["Cancel", "Erase and Create New"],
      defaultId: 0,
      cancelId: 0,
      title: "Existing database found",
      message: "A database already exists on this computer from a previous installation.",
      detail:
        "Creating a new database will permanently erase it and everything in it. " +
        'If you want to keep that data instead, go back and choose "Connect to an ' +
        'existing database" and select this file.',
    });
    if (confirmation.response !== 1) {
      const cancelled = new Error("Cancelled — the existing database was left untouched.");
      cancelled.userCancelled = true;
      throw cancelled;
    }
    fs.unlinkSync(SQLITE_DB_PATH);
  }

  writeEnvFile({
    USE_SQLITE: "True",
    SQLITE_DB_PATH: SQLITE_DB_PATH.replace(/\\/g, "/"),
  });
  if (!/^DJANGO_SECRET_KEY=/m.test(fs.existsSync(ENV_FILE) ? fs.readFileSync(ENV_FILE, "utf-8") : "")) {
    writeEnvFile({ DJANGO_SECRET_KEY: require("node:crypto").randomBytes(40).toString("base64url") });
  }
  await runMigrations();
  writeEnvFile({ SETUP_COMPLETE: "True" });
}

/**
 * "Connect to an existing database" for SQLite: bring your own `.sqlite3`
 * file (copied from an old PC, a manual backup, etc.) instead of starting
 * blank. Reuses `restore_db` — for SQLite that command is just a plain file
 * copy into the managed location — so this is the exact same, already-tested
 * mechanism Settings → Backup's restore uses, just invoked before the
 * database is configured yet rather than against an already-running app.
 */
async function useExistingSqliteFile(sourcePath) {
  fs.mkdirSync(path.dirname(SQLITE_DB_PATH), { recursive: true });
  writeEnvFile({
    USE_SQLITE: "True",
    SQLITE_DB_PATH: SQLITE_DB_PATH.replace(/\\/g, "/"),
  });
  if (!/^DJANGO_SECRET_KEY=/m.test(fs.existsSync(ENV_FILE) ? fs.readFileSync(ENV_FILE, "utf-8") : "")) {
    writeEnvFile({ DJANGO_SECRET_KEY: require("node:crypto").randomBytes(40).toString("base64url") });
  }
  sendProgress("Copying your existing database…");
  const env = { ...process.env, DJANGO_SETTINGS_MODULE };
  await run(venvPython(), ["manage.py", "restore_db", sourcePath, "--yes"], { env });
  await runMigrations();
  writeEnvFile({ SETUP_COMPLETE: "True" });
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
    // "Connect to an existing database": bootstrap_db already leaves an
    // already-populated database's data untouched (it only ever creates the
    // role/database if missing, and rotates the role's password to match —
    // see bootstrap_db.py). A backup *file* is a separate, optional case on
    // top of that — moving data from a portable .dump rather than a live
    // server the customer is already pointed at — so it only runs when one
    // was actually chosen.
    if (credentials.restoreFile) {
      sendProgress("Restoring your existing database…");
      const env = { ...process.env, DJANGO_SETTINGS_MODULE };
      await run(venvPython(), ["manage.py", "restore_db", credentials.restoreFile, "--yes"], { env });
    }
    await runMigrations();
    writeEnvFile({ SETUP_COMPLETE: "True" });
    return { ok: true };
  } catch (error) {
    return { ok: false, message: `${sanitizeForCustomer(error)}\n\nLog file: ${LOG_FILE}` };
  }
});

ipcMain.handle("setup:choose-sqlite", async () => {
  try {
    await chooseSqliteMode();
    return { ok: true };
  } catch (error) {
    if (error.userCancelled) return { cancelled: true };
    logTechnicalError("database_setup_failed", error);
    return { ok: false, message: `${friendlyMessage("migration_failed")}\n\nLog file: ${LOG_FILE}` };
  }
});

ipcMain.handle("setup:use-existing-sqlite", async (_event, sourcePath) => {
  try {
    await useExistingSqliteFile(sourcePath);
    return { ok: true };
  } catch (error) {
    logTechnicalError("database_setup_failed", error);
    return { ok: false, message: `${friendlyMessage("migration_failed")}\n\nLog file: ${LOG_FILE}` };
  }
});

/** kind: "sqlite" for a raw .sqlite3 file, "dump" for a backup_db-produced PostgreSQL archive. */
ipcMain.handle("setup:browse-database-file", async (event, kind) => {
  const owner = BrowserWindow.fromWebContents(event.sender) || bootstrapWindow;
  const filters =
    kind === "dump"
      ? [{ name: "Database backup", extensions: ["dump", "sql", "backup"] }]
      : [{ name: "SQLite database", extensions: ["sqlite3", "db", "sqlite"] }];
  const result = await dialog.showOpenDialog(owner, {
    properties: ["openFile"],
    filters: [...filters, { name: "All files", extensions: ["*"] }],
  });
  if (result.canceled || result.filePaths.length === 0) return { cancelled: true };
  return { path: result.filePaths[0] };
});

/**
 * "Restore a database file" from the sign-in screen — for an *already*
 * set-up install that wants to bring in a different/older database (e.g.
 * moving data from another PC, or rolling back after a mistake), without
 * requiring a sign-in first. This is safe on a single-user local desktop
 * app: whoever can launch the application already has full filesystem
 * access to the database file itself, so the app's own login is not the
 * real security boundary here — the confirmation dialog below is the
 * actual safeguard against an accidental click.
 */
ipcMain.handle("app:restore-database", async () => {
  const usesSqlite = /^USE_SQLITE=True/im.test(fs.existsSync(ENV_FILE) ? fs.readFileSync(ENV_FILE, "utf-8") : "");

  const confirmation = await dialog.showMessageBox(mainWindow, {
    type: "warning",
    buttons: ["Cancel", "Restore"],
    defaultId: 0,
    cancelId: 0,
    title: "Restore a database file",
    message: "This replaces ALL current data with the selected file. This cannot be undone.",
    detail: "Make sure you have a backup of your current data first if you're unsure.",
  });
  if (confirmation.response !== 1) return { cancelled: true };

  const filters = usesSqlite
    ? [{ name: "SQLite database", extensions: ["sqlite3", "db", "sqlite"] }]
    : [{ name: "Database backup", extensions: ["dump", "sql", "backup"] }];
  const picked = await dialog.showOpenDialog(mainWindow, {
    properties: ["openFile"],
    filters: [...filters, { name: "All files", extensions: ["*"] }],
  });
  if (picked.canceled || picked.filePaths.length === 0) return { cancelled: true };
  const filePath = picked.filePaths[0];

  try {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send("restore:progress", "Restoring your database…");
    }
    if (backendProcess) {
      backendProcess.kill();
      backendProcess = null;
    }
    const env = { ...process.env, DJANGO_SETTINGS_MODULE };
    await run(venvPython(), ["manage.py", "restore_db", filePath, "--yes"], { env });
    await runMigrations();
    await startDjangoServer();
    return { ok: true };
  } catch (error) {
    logTechnicalError("database_setup_failed", error);
    // Best effort: leave the app usable even though the restore failed,
    // rather than stranding the customer with no backend running at all.
    try {
      await startDjangoServer();
    } catch {
      // If it still won't start, the customer needs to restart the app —
      // the error message below already tells them to check the log.
    }
    return { ok: false, message: `${sanitizeForCustomer(error)}\n\nLog file: ${LOG_FILE}` };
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

// A second launch (double-clicking the shortcut twice, or launching while
// already running) would otherwise spin up a fully independent process —
// its own bootstrap/Django/window sequence, racing the first instance for
// the same SQLite file and the same 127.0.0.1:8000 port. That's a second,
// separate way "two screens visible at once" could happen, on top of
// whatever else is going on in a given boot — so this is a hard guarantee,
// not just a fix for one specific cause. Only the first instance actually
// runs `boot()`; any later launch attempt just focuses the first one.
const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    const existing = mainWindow || bootstrapWindow;
    if (existing && !existing.isDestroyed()) {
      if (existing.isMinimized()) existing.restore();
      existing.focus();
    }
  });
  app.whenReady().then(boot);
}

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
