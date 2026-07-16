const form = document.getElementById("form");
const submitButton = document.getElementById("submit");
const progressEl = document.getElementById("progress");
const errorEl = document.getElementById("error");

window.setupApi.onProgress((message) => {
  progressEl.textContent = message;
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
