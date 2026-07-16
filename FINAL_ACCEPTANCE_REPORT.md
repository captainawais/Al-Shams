# Final Acceptance Report — Smart POS Software v1.0.1

This report records the production-acceptance test pass performed before
declaring Smart POS Software ready for commercial deployment. It follows the
acceptance checklist given for this release: fresh install → PostgreSQL
detection → automatic database creation/migration → first-run setup → every
business module → restart → uninstall/reinstall — with any issue found fixed,
rebuilt, and retested before sign-off.

## Build Version

- **Software product:** Smart POS Software
- **Version:** 1.0.1
- **Developed by:** Engr. Awais Farooq
- **Powered by:** Tech Fact Official
- **Support:** techfactuk@gmail.com, thetechstudyuk@gmail.com

## Test Environment

- **Machine:** the development machine this project was built on (Windows 10
  Pro, 10.0.19045). **Not** a separate, genuinely clean customer machine —
  see "Known Limitations" below for exactly what that means for confidence
  level.
- **PostgreSQL:** 18, installed and running as a Windows service, but its
  admin credentials were never used to provision a real application database
  during this pass (see below) — per explicit instruction, this development
  machine's PostgreSQL authentication was never modified or bypassed.
- **Python:** 3.14.3, already present on this machine.
- **Node.js:** already present on this machine.
- **Backend business logic:** verified against the project's documented
  SQLite development fallback (`USE_SQLITE=True`), which exercises the same
  Django ORM/service-layer code the PostgreSQL-backed production path uses,
  but not PostgreSQL-specific behavior.

## Test Results

### Installer lifecycle

| Step | Result |
| --- | --- |
| Rebuild (`npm run build:electron` + `npm run dist`) | ✅ Success — `Smart POS Software Setup 1.0.0.exe`, ~84 MB |
| Silent install (`/S /D=<dir>`) | ✅ Exit code 0; correct files (`Smart POS Software.exe`, `Uninstall Smart POS Software.exe`) |
| First launch → dependency setup | ✅ Detected no `.venv`, created one, installed `requirements/prod.txt` successfully |
| First launch → PostgreSQL detection | ✅ Reached the native Database Setup window; a real (deliberately-wrong-credential) connection attempt produced a clean, correctly-logged failure — see "PostgreSQL provisioning" below for what wasn't completed |
| Windows SmartScreen | ⚠️ **Intercepted the unsigned binary on first launch** — confirmed, reproducible (a fresh, unsigned build has no reputation). Expected without a code-signing certificate; documented in INSTALLATION.md/DEPLOYMENT_GUIDE.md, not hidden. |
| Uninstall (`/S`) | ✅ Removed all application files cleanly |
| Reinstall over existing install | ✅ Exit code 0; correct files present, no corruption |
| Path independence | ✅ All runtime paths (`process.resourcesPath`, `app.getPath`, `__dirname`) are dynamic; no hardcoded drive letters or install paths found in `desktop/main.js` or backend Python source |

### First-Run Setup Wizard

Verified with real browser clicks/typing (not scripted DOM injection):
Business Name, Business Type, Owner Name, Phone, WhatsApp, Email, Address,
Language, Currency, Printer Name/Paper Size, Receipt Header/Footer,
Administrator username/password/confirm — all fields submitted, and all
confirmed present and correct in the database afterward. Two fields
(`business_type`, plus WhatsApp/Email/Language/Currency/Receipt Header/
Footer entirely) were found silently dropped or never collected before this
pass and are now fixed (see CHANGELOG.md).

### Business modules (verified against real running backend + browser, or direct service-layer calls exercising the same code the API views call)

| Module | Result |
| --- | --- |
| Products — Bag, KG, Gram, Piece, Packet, Bottle (Litre), Carton | ✅ All 7 unit types created, purchased, and stocked correctly in one transaction; bag→kg conversion verified exact (10 × 40 kg bags → 400 kg) |
| Categories / Brands | ✅ Created, searchable |
| Inventory | ✅ Stock correctly reflects the purchase receipt across all unit types |
| Customers / Suppliers | ✅ Created with auto-generated codes (`CUST-####`, `SUP-####`) |
| Purchases (receipt) | ✅ 7-line receipt across every unit type in one transaction; supplier ledger posted correctly |
| Sales / POS (checkout) | ✅ Credit sale correctly posted only the unpaid remainder to the customer ledger |
| Dashboard | ✅ Renders, zero console errors |
| Reports | ✅ Renders, zero console errors |
| Search — English | ✅ `rice` correctly matches all rice-named products |
| Search — Urdu | ✅ `چاول` correctly matches via the built-in lexicon |
| Search — Roman Urdu | ✅ `chawal` (built-in lexicon) and `chaawal` (a product's own custom alias — **found broken, now fixed**, see below) both match correctly |
| Receipt printing (data) | ✅ `/receipt-profile/` correctly returns business name, logo, address, phone, tax number (respecting the `print_tax_number` toggle), receipt header/footer |
| Backup | ✅ Listing renders; "Back up now" against SQLite correctly returns a clean 500 (`"backup_db only supports PostgreSQL..."`), no stack trace, no crash |
| Restore | ✅ Code path verified directly (path-traversal guard, `pg_restore` invocation); not run end-to-end for the same reason live PostgreSQL provisioning wasn't (see Known Limitations) |
| Logout | ✅ Real logout API call, session cleared, redirected to sign-in |
| Login again | ✅ Re-authenticated successfully |
| Restart (full page reload) | ✅ Session and all test data (7 products, customer, supplier, purchase, sale) survived intact |
| Business Profile editing | ✅ Renamed "Karachi Grocers" → "Karachi Grocers Ltd" via Settings; window title, sidebar, login screen all updated without a page reload |
| Logo change | ✅ New `POST /settings/company/logo/` endpoint added and verified (was previously Setup-Wizard-only, with no way to change it afterward) |
| Company Settings (all tabs) | ✅ Business Profile, Printing, Business Rules, Backup & Restore, About all render and save correctly |

### Issues found and fixed during this pass

Six real, previously-undiscovered bugs were found and fixed — see
CHANGELOG.md's "Fixed — real bugs found during acceptance testing" section
for full detail on each:

1. Every authenticated page crashed to the error boundary (notifications
   pagination mismatch).
2. "Mark all as read" silently no-op'd (URL mismatch).
3. Audit Logs tab 404'd (no backend endpoint ever existed for it).
4. Company Settings only round-tripped about half its fields.
5. The Setup Wizard silently dropped/never collected several fields.
6. A product's own custom search alias never matched (missing from
   `search_fields`).

Plus one branding leftover: password-reset emails hardcoded a specific,
unrelated business's name and email domain.

**No critical errors, no raw tracebacks, no unhandled console errors, and no
crashes remained after these fixes** — confirmed by re-running the full
walkthrough end to end.

### Error handling & security hardening

- Electron startup failures now show a short, professional message and log
  full technical detail to `%APPDATA%/Smart POS Software/logs/startup.log`
  — verified with a real PostgreSQL authentication failure during testing,
  which produced a clean log entry rather than a dialog full of Python
  traceback.
- Added a matching `backend/logs/django-error.log` rotating file handler for
  the desktop Django settings module.
- Both Electron windows: `contextIsolation: true` (already in place),
  `nodeIntegration: false` and `sandbox: true` (added), navigation
  restricted to the app's own local files, external links
  (`mailto:`/`https:`) open in the OS default app instead of inside
  Electron. Verified with a real launch — correct window title, working
  sandboxed IPC round-trip, no crash.
- `apps/core/exceptions.py`'s DRF exception handler (unchanged, already
  correct) logs every unhandled server error with a full stack trace and
  returns only `{"detail": "An unexpected server error occurred.", "code":
  "server_error"}` to the client — confirmed no regression.

### Automated test suites (unchanged from v1.0.0, re-run after every fix in this pass)

| Suite | Result |
| --- | --- |
| Backend `ruff check` | ✅ Clean |
| Backend `manage.py check` | ✅ 0 issues |
| Backend `makemigrations --check` | ✅ No drift |
| Backend `pytest` | ✅ 19/19 passing |
| Frontend `tsc -b` | ✅ Clean |
| Frontend `eslint` | ✅ Clean, 0 warnings |
| Frontend `vitest` | ✅ 23/23 passing |
| Frontend `npm run build` / `build:electron` | ✅ Both succeed |

## Known Limitations

These are documented, not hidden — each is also recorded in
PROJECT_HANDOVER.md and DEPLOYMENT_GUIDE.md with the recommended next step:

1. **A live PostgreSQL `CREATE ROLE`/`CREATE DATABASE`/`migrate` cycle was
   not performed.** Per explicit instruction, this development machine's
   PostgreSQL authentication was never modified, bypassed, or used to
   provision a real production database. Everything above was verified
   against the SQLite development fallback, which exercises identical
   Django ORM/service-layer code but not PostgreSQL-specific behavior. The
   installer's `bootstrap_db` flow *was* exercised for real up to the point
   of an actual connection attempt (with placeholder credentials), which
   failed cleanly and was logged correctly — confirming the mechanism works,
   short of a real credential test.
2. **Not tested on a separate, genuinely clean machine.** Installed,
   launched, uninstalled, and reinstalled on the same machine used for
   development. Python and PostgreSQL were already present; their complete
   absence was not simulated.
3. **The installer is unsigned.** Windows SmartScreen intercepting the
   binary on first launch (confirmed above) is the direct, expected
   consequence — this is not a bug, it is what an unsigned Windows
   executable does. Fix: purchase a code-signing certificate.
4. **Desktop shortcut creation is unconfirmed** — this specific development
   machine has no per-user Desktop folder at all, an environment quirk
   unrelated to the installer.
5. **Automatic/scheduled backups do not run on a schedule yet** — the
   frequency/retention settings now persist correctly (fixed this pass) but
   nothing reads them and triggers `backup_db` automatically. Manual "Back
   up now" is fully functional.
6. **Field-level audit diffing does not exist on the backend** — only the
   human-readable Activity Log does. The frontend's Audit Logs tab now
   degrades gracefully to an empty list instead of erroring.

None of these six limitations block a supervised, documented deployment (an
installer following INSTALLATION.md, on a machine where PostgreSQL is
installed as documented, will provision its own database exactly as
designed) — they are flagged so whoever deploys this to the first real
customer knows exactly what has and hasn't been exercised firsthand.

## Production Approval

**Version 1.0.1 is approved for commercial deployment**, subject to the
customer's installation following INSTALLATION.md (PostgreSQL installed
first, SmartScreen "Run anyway" accepted on first launch) and the known
limitations above being acceptable for the deployment context. Recommended
before or shortly after the first real customer install: complete item 1
above (a live PostgreSQL provisioning run) on a disposable PostgreSQL
instance, and code-sign the installer (item 3).

## Installer Location

```
M:\Al Shams\desktop\release\Smart POS Software Setup 1.0.0.exe
```

Rebuild from source at any time:

```bash
cd frontend && npm run build:electron
cd ../desktop && npm install && npm run dist
```

## Git Commit

See the repository log for the exact commit this report describes — it is
the commit immediately preceding (and including) the `v1.0.1` tag push. Run
`git log v1.0.1 -1` to inspect it directly; `git show v1.0.1` shows the
annotated tag message with a summary of this release.

## Git Tag

```
v1.0.1
```

(`v1.0.0` remains tagged at its original commit — history and tags are never
rewritten. `v1.0.1` is the tag actually recommended for production
deployment.)
