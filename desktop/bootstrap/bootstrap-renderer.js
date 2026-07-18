const stepMode = document.getElementById("step-mode");
const stepPostgres = document.getElementById("step-postgres");
const chooseSqliteBtn = document.getElementById("choose-sqlite");
const choosePostgresBtn = document.getElementById("choose-postgres");
const backButton = document.getElementById("back-to-mode");
const form = document.getElementById("form");
const submitButton = document.getElementById("submit");
const progressEl = document.getElementById("progress");
const errorEl = document.getElementById("error");

window.setupApi.onProgress((message) => {
  progressEl.textContent = message;
});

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
  chooseSqliteBtn.disabled = true;
  choosePostgresBtn.disabled = true;
  progressEl.textContent = "Setting up your database…";

  const result = await window.setupApi.chooseSqlite();

  if (result.ok) {
    progressEl.textContent = "Database ready. Starting the application…";
    window.setupApi.notifyComplete();
  } else {
    errorEl.textContent = result.message || "Could not set up the database. Please try again.";
    chooseSqliteBtn.disabled = false;
    choosePostgresBtn.disabled = false;
    progressEl.textContent = "";
  }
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
    appDbName: "alshams",
    appDbUser: "alshams_app",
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
