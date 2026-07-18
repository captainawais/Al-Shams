"""
Back up the configured database to `backend/backups/`.

- **SQLite** (the default/recommended desktop mode): a straight file copy of
  the `.sqlite3` file. SQLite has no separate server process, so there is
  nothing to "dump" — the file on disk *is* the database, and a consistent
  snapshot of it is a valid backup as long as nothing is writing to it at the
  moment of copy (true here: the customer triggers this manually from
  Settings, not while a checkout is mid-transaction).
- **PostgreSQL** (advanced mode): `pg_dump -Fc`, which `restore_db` and
  `pg_restore` can both read back. Shells out to the official PostgreSQL
  client tools rather than touching the database directly.
"""

from __future__ import annotations

import os
import shutil
import subprocess
from datetime import datetime
from pathlib import Path

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError

DEFAULT_BACKUP_DIR = Path(settings.BASE_DIR) / "backups"


def _find_pg_dump() -> str:
    """Locate pg_dump on PATH, falling back to the standard Windows install path."""
    found = shutil.which("pg_dump")
    if found:
        return found

    windows_pg_root = Path("C:/Program Files/PostgreSQL")
    if windows_pg_root.exists():
        for version_dir in sorted(windows_pg_root.iterdir(), reverse=True):
            candidate = version_dir / "bin" / "pg_dump.exe"
            if candidate.exists():
                return str(candidate)

    raise CommandError(
        "Could not find pg_dump. Ensure the PostgreSQL client tools are installed and on PATH."
    )


class Command(BaseCommand):
    help = "Back up the application's database (SQLite or PostgreSQL) to backend/backups/."

    def add_arguments(self, parser):
        parser.add_argument(
            "--output-dir", default=str(DEFAULT_BACKUP_DIR), help="Directory to write the backup file into"
        )

    def handle(self, *args, **options):
        db = settings.DATABASES["default"]
        output_dir = Path(options["output_dir"])
        output_dir.mkdir(parents=True, exist_ok=True)
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")

        if "sqlite" in db["ENGINE"]:
            output_file = output_dir / f"db_{timestamp}.sqlite3"
            shutil.copyfile(db["NAME"], output_file)
        else:
            output_file = output_dir / f"{db['NAME']}_{timestamp}.dump"
            self._pg_dump(db, output_file)

        self._record_backup_time()
        self.stdout.write(self.style.SUCCESS(f"Backup written to {output_file}"))

    def _pg_dump(self, db: dict, output_file: Path) -> None:
        pg_dump = _find_pg_dump()
        env = {"PGPASSWORD": db["PASSWORD"]} if db["PASSWORD"] else {}

        cmd = [
            pg_dump,
            "-Fc",
            "-h", db["HOST"] or "localhost",
            "-p", str(db["PORT"] or 5432),
            "-U", db["USER"],
            "-f", str(output_file),
            db["NAME"],
        ]

        result = subprocess.run(
            cmd, env={**os.environ, **env}, capture_output=True, text=True, check=False
        )

        if result.returncode != 0:
            raise CommandError(f"pg_dump failed: {result.stderr}")

    def _record_backup_time(self) -> None:
        from django.utils import timezone

        from apps.company.models import Company

        company = Company.get_instance()
        company.last_backup = timezone.now()
        company.save(update_fields=["last_backup"])
