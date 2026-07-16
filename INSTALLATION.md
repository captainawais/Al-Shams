# Installation Guide

Two ways to run Smart POS Software:

1. **Desktop app (recommended for shop owners)** — a single Windows installer.
   No command line required after installation.
2. **From source (for developers)** — run the backend and frontend directly.

---

## Option 1 — Desktop application (Windows)

### Prerequisites

Install these once, before running the Smart POS Software installer:

| Requirement | Why | Where to get it |
| --- | --- | --- |
| **Windows 10 or 11 (64-bit)** | Target platform | — |
| **PostgreSQL 14 or newer** | The application's database. Keep the password you set for the `postgres` administrator account — you'll enter it once during first launch. | https://www.postgresql.org/download/windows/ |
| **Python 3.11 or newer** | The application runs its own backend locally; it needs a Python interpreter already on the machine to build its private environment on first launch. Check "Add python.exe to PATH" during install. | https://www.python.org/downloads/windows/ |
| **Internet access (first launch only)** | The app downloads its backend's Python packages once. Not required for normal day-to-day use afterward. | — |

### Installing the application

1. Run `Smart POS Software Setup 1.0.0.exe`.
2. Windows SmartScreen may show an "unknown publisher" warning the first
   time (the installer isn't code-signed yet) — click **More info → Run
   anyway** to continue.
3. Choose an install location (or accept the default) and finish the wizard.
4. A shortcut is created in the Start Menu automatically.
5. Launch **Smart POS Software** from the Start Menu.

### First launch

The first time you start the application, it will (with no action from you
beyond the two prompts below):

1. Create a private Python environment and install the backend's dependencies
   — this only happens once and can take a few minutes.
2. Ask for your **PostgreSQL administrator username and password** (the one
   you set when installing PostgreSQL — usually `postgres`). The app uses
   this once to create its own database and account; it is never stored.
3. Run the database migrations automatically.
4. Show the **First-Run Setup Wizard**, where you enter:
   - Business Name, Business Type, and Logo
   - Owner Name, Phone Number, WhatsApp, Email, Address
   - Language and Currency
   - Printer name, paper size, and Receipt Header/Footer text
   - Administrator username and password (for signing in to the app)
5. Once the wizard finishes, you're taken to the sign-in screen. Sign in with
   the administrator account you just created — you can now start adding
   products and customers.

Every launch after the first skips straight to the sign-in screen.

### Where your data lives

Everything — the PostgreSQL database, product photos, backups — stays on
this computer. Nothing is sent to, or depends on, any external server or
GitHub repository.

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
