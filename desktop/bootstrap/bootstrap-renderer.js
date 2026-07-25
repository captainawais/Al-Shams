const stepMode = document.getElementById("step-mode");
const stepPostgres = document.getElementById("step-postgres");
const chooseSqliteBtn = document.getElementById("choose-sqlite");
const chooseExistingSqliteBtn = document.getElementById("choose-existing-sqlite");
const choosePostgresBtn = document.getElementById("choose-postgres");
const backButton = document.getElementById("back-to-mode");
const form = document.getElementById("form");
const submitButton = document.getElementById("submit");
const progressEl = document.getElementById("progress");
const errorEl = document.getElementById("error");
const chooseRestoreFileBtn = document.getElementById("choose-restore-file");
const restoreFileChosenEl = document.getElementById("restore-file-chosen");

let restoreFilePath = null;

window.setupApi.onProgress((message) => {
  progressEl.textContent = message;
});

function setModeButtonsDisabled(disabled) {
  chooseSqliteBtn.disabled = disabled;
  chooseExistingSqliteBtn.disabled = disabled;
  choosePostgresBtn.disabled = disabled;
}

choosePostgresBtn.addEventListener("click", () => {
  stepMode.classList.add("hidden");
  stepPostgres.classList.remove("hidden");
});

backButton.addEventListener("click", () => {
  stepPostgres.classList.add("hidden");
  stepMode.classList.remove("hidden");
  errorEl.textContent = "";
});

chooseSqliteBtn.addEventListener("click", async () => {
  errorEl.textContent = "";
  setModeButtonsDisabled(true);
  progressEl.textContent = "Setting up your database…";

  const result = await window.setupApi.chooseSqlite();

  if (result.ok) {
    progressEl.textContent = "Database ready. Starting the application…";
    window.setupApi.notifyComplete();
  } else if (result.cancelled) {
    setModeButtonsDisabled(false);
    progressEl.textContent = "";
  } else {
    errorEl.textContent = result.message || "Could not set up the database. Please try again.";
    setModeButtonsDisabled(false);
    progressEl.textContent = "";
  }
});

chooseExistingSqliteBtn.addEventListener("click", async () => {
  errorEl.textContent = "";
  const picked = await window.setupApi.browseDatabaseFile("sqlite");
  if (picked.cancelled) return;

  setModeButtonsDisabled(true);
  progressEl.textContent = "Connecting to your existing database…";

  const result = await window.setupApi.useExistingSqlite(picked.path);

  if (result.ok) {
    progressEl.textContent = "Database ready. Starting the application…";
    window.setupApi.notifyComplete();
  } else {
    errorEl.textContent = result.message || "Could not use that database file. Please try again.";
    setModeButtonsDisabled(false);
    progressEl.textContent = "";
  }
});

chooseRestoreFileBtn.addEventListener("click", async () => {
  const picked = await window.setupApi.browseDatabaseFile("dump");
  if (picked.cancelled) return;
  restoreFilePath = picked.path;
  restoreFileChosenEl.textContent = `Selected: ${picked.path}`;
  restoreFileChosenEl.classList.remove("hidden");
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  errorEl.textContent = "";
  submitButton.disabled = true;
  submitButton.textContent = "Connecting…";

  const credentials = {
    host: document.getElementById("host").value.trim() || "localhost",
    port: document.getElementById("port").value.trim() || "5432",
    adminUser: document.getElementById("adminUser").value.trim(),
    adminPassword: document.getElementById("adminPassword").value,
    appDbName: document.getElementById("appDbName").value.trim() || "alshams",
    appDbUser: "alshams_app",
    restoreFile: restoreFilePath || undefined,
  };

  const result = await window.setupApi.submitCredentials(credentials);

  if (result.ok) {
    progressEl.textContent = "Database ready. Starting the application…";
    window.setupApi.notifyComplete();
  } else {
    errorEl.textContent = result.message || "Could not connect. Check the credentials and try again.";
    submitButton.disabled = false;
    submitButton.textContent = "Connect & Continue";
  }
});
