"""
Restore the configured database (SQLite or PostgreSQL) from a `backup_db`
archive.

- **SQLite**: the "archive" is a plain file copy of the `.sqlite3` file — this
  overwrites the live database file directly, so the Django process using it
  should be stopped/restarted around this (Electron's Settings → Restore flow
  does this by restarting the backend after the command completes).
- **PostgreSQL**: `pg_restore --clean --if-exists`, so restoring onto an
  already-populated database drops conflicting objects first rather than
  erroring out partway through.
"""

from __future__ import annotations

import os
import shutil
import subprocess
from pathlib import Path

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError


def _find_pg_restore() -> str:
    found = shutil.which("pg_restore")
    if found:
        return found

    windows_pg_root = Path("C:/Program Files/PostgreSQL")
    if windows_pg_root.exists():
        for version_dir in sorted(windows_pg_root.iterdir(), reverse=True):
            candidate = version_dir / "bin" / "pg_restore.exe"
            if candidate.exists():
                return str(candidate)

    raise CommandError(
        "Could not find pg_restore. Ensure the PostgreSQL client tools are installed and on PATH."
    )


class Command(BaseCommand):
    help = "Restore the application's database (SQLite or PostgreSQL) from a backup_db archive."

    def add_arguments(self, parser):
        parser.add_argument("backup_file", help="Path to a backup file produced by backup_db")
        parser.add_argument(
            "--yes", action="store_true", help="Skip the confirmation prompt (for non-interactive use)"
        )

    def handle(self, *args, **options):
        backup_path = Path(options["backup_file"])
        if not backup_path.exists():
            raise CommandError(f"Backup file not found: {backup_path}")

        db = settings.DATABASES["default"]

        if not options["yes"]:
            confirm = input(
                f"This will overwrite all data in database '{db['NAME']}'. Type 'yes' to continue: "
            )
            if confirm.strip().lower() != "yes":
                self.stdout.write("Aborted.")
                return

        if "sqlite" in db["ENGINE"]:
            self._restore_sqlite(db, backup_path)
        else:
            self._restore_postgres(db, backup_path)

    def _restore_sqlite(self, db: dict, backup_path: Path) -> None:
        from django.db import connections

        connections["default"].close()
        shutil.copyfile(backup_path, db["NAME"])
        self.stdout.write(self.style.SUCCESS(f"Database restored from {backup_path}"))

    def _restore_postgres(self, db: dict, backup_path: Path) -> None:
        pg_restore = _find_pg_restore()
        env = {"PGPASSWORD": db["PASSWORD"]} if db["PASSWORD"] else {}

        cmd = [
            pg_restore,
            "--clean",
            "--if-exists",
            "--no-owner",
            "-h", db["HOST"] or "localhost",
            "-p", str(db["PORT"] or 5432),
            "-U", db["USER"],
            "-d", db["NAME"],
            str(backup_path),
        ]

        result = subprocess.run(
            cmd, env={**os.environ, **env}, capture_output=True, text=True, check=False
        )

        # pg_restore exits non-zero on warnings (e.g. "role does not exist" for
        # objects owned by roles the target DB doesn't have) even when the
        # data itself restored fine, so surface stderr rather than treat any
        # non-zero code as fatal.
        if result.returncode != 0:
            self.stdout.write(
                self.style.WARNING(
                    f"pg_restore finished with warnings (exit code {result.returncode}):\n{result.stderr}"
                )
            )
        else:
            self.stdout.write(self.style.SUCCESS(f"Database restored from {backup_path}"))
