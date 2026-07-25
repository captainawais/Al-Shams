# Installation Guide

Two ways to run Smart POS Software:

1. **Desktop app (recommended for shop owners)** — a single Windows installer.
   No command line required after installation.
2. **From source (for developers)** — run the backend and frontend directly.

---

## Option 1 — Desktop application (Windows)

### Prerequisites

| Requirement | Why | Where to get it |
| --- | --- | --- |
| **Windows 10 or 11 (64-bit)** | Target platform | — |
| **Python 3.11 or newer** | The application runs its own backend locally; it needs a Python interpreter already on the machine to build its private environment on first launch. Check "Add python.exe to PATH" during install. | https://www.python.org/downloads/windows/ |
| **Internet access (first launch only)** | The app downloads its backend's Python packages once. Not required for normal day-to-day use afterward. | — |
| **PostgreSQL 14+** *(only if you choose Advanced mode — see below)* | Not needed at all for the recommended default. | https://www.postgresql.org/download/windows/ |

### Installing the application

1. Run `Smart POS Software Setup <version>.exe` (e.g. `Smart POS Software Setup 1.0.5.exe`).
2. Windows SmartScreen may show an "unknown publisher" warning the first
   time (the installer isn't code-signed yet) — click **More info → Run
   anyway** to continue.
3. Choose an install location (or accept the default) and finish the wizard.
4. A shortcut is created in the Start Menu automatically.
5. Launch **Smart POS Software** from the Start Menu.

### First launch — choose your database

The first time you start the application, after a one-time dependency setup
(a few minutes, needs internet), you're asked to choose:

- **Create a New Database (Recommended)** — no installation, no
  configuration. The app creates and manages its own fresh SQLite database
  file automatically, stored safely on this computer. This is the right
  choice for almost everyone setting up for the first time.
- **Already have a database file?** — if you're reinstalling, moving to a
  new computer, or bringing data in from an old installation, use "Connect
  to an existing database" instead of creating a new one: browse for your
  existing `.sqlite3` file and the app copies it in and brings it up to
  date, keeping all your existing products, sales, and customers.
- **Use PostgreSQL (Advanced)** — for larger, multi-computer setups where
  PostgreSQL is already installed. You'll be asked for the PostgreSQL
  **administrator username and password** (the one you set when installing
  PostgreSQL — usually `postgres`); the app uses it once to create its own
  database and account and never stores it — only its own generated
  application-database credentials are saved. If a database with that name
  already exists on the server, its data is kept, not replaced. You can
  also optionally restore from a backup file here instead of (or in
  addition to) connecting to a live server.

Either way, migrations run automatically — you never see or run a single
SQL or Django command.

### Restoring a database later

If the app is already set up and you need to bring in a different or older
database — after a mistake, or to move data from another computer — use
**"Restore a database file"** on the sign-in screen (no need to sign in
first). Choose the file, confirm, and the app restarts its own backend
automatically once the restore finishes. This replaces all current data, so
only use it when you're sure.

### First launch — set up your business

After the database is ready, the **First-Run Setup Wizard** collects:

- Business Name, Business Type, and Logo
- Owner Name, Phone Number, WhatsApp, Email, Address
- Language and Currency
- Printer name, paper size, and Receipt Header/Footer text
- Administrator username and password (for signing in to the app)

Once the wizard finishes, you're taken to the sign-in screen. Sign in with
the administrator account you just created — you can now start adding
products and customers.

Every launch after the first skips straight to the sign-in screen.

### Where your data lives

- **SQLite mode (default):** `%APPDATA%\Smart POS Software\database\smartpos.sqlite3`
- **PostgreSQL mode:** wherever your PostgreSQL server stores its databases.

Either way, everything — the database, product photos, backups — stays on
this computer. Nothing is sent to, or depends on, any external server or
GitHub repository. **Uninstalling the application does not delete your
data** — it lives outside the install directory, so reinstalling picks up
exactly where you left off.

---

## Option 2 — Running from source (development)

### Backend

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate              # Windows; source .venv/bin/activate on macOS/Linux
pip install -r requirements/dev.txt
copy .env.example .env               # USE_SQLITE=True lets you skip PostgreSQL for local dev
python manage.py migrate
python manage.py runserver           # http://localhost:8000/api/v1/
```

To run against real PostgreSQL instead of the SQLite dev fallback, install
PostgreSQL, create a database and role yourself (or use
`python manage.py bootstrap_db --pg-admin-user postgres --pg-admin-password ...`),
and set `USE_SQLITE=False` with a matching `DATABASE_URL` in `.env`.

### Frontend

```bash
cd frontend
npm install
copy .env.example .env
npm run dev                          # http://localhost:5173
```

Set `VITE_USE_MOCKS=false` in `frontend/.env` once the backend above is
running, so the app talks to the real API instead of the in-memory mock
adapter.

On first run against an empty database, the app shows the First-Run Setup
Wizard automatically — the same one described above.

### Building the desktop installer yourself

```bash
cd frontend && npm run build:electron   # writes frontend/dist (relative asset paths, mock adapter off)
cd ../desktop
npm install
npm run dist                            # writes desktop/release/*.exe
```

See [DEPLOYMENT_GUIDE.md](DEPLOYMENT_GUIDE.md) for what the packaging step
bundles and how the installer's first-launch flow works internally.
