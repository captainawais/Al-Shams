"""
Provision the application's PostgreSQL database and role, then write the
resulting connection string to the backend's .env file.

This command is designed to be invoked by the desktop installer's first-run
flow (Electron spawns `python manage.py bootstrap_db ...` with credentials
collected from the customer) — it never touches pg_hba.conf or any other
server-level authentication setting, and never requires DEBUG or an already-
working DATABASES connection, because it talks to the PostgreSQL admin
("postgres" maintenance) database directly via a raw psycopg connection.

It is intentionally idempotent: re-running it against an already-provisioned
install (or "connecting to an existing database" from a fresh install)
detects the existing role/database and leaves the database's data untouched.
The role's password is always (re)set to match this run's generated/supplied
`app_db_password` — never left "as-is" — because the very next thing this
command does is write that same password into `backend/.env`'s
`DATABASE_URL`; leaving an existing role's real password unchanged while
writing a different, freshly-generated one to `.env` would silently produce
a `DATABASE_URL` that can never authenticate. Nothing else ever needs to
know this role's password (only the app itself connects as it), so rotating
it on every run is free — and it is exactly what makes "connect to an
existing database" work at all, since we only hold the PostgreSQL
*administrator* credentials here, never the app role's original password.
"""

from __future__ import annotations

import json
import secrets
import string
from pathlib import Path

import psycopg
from django.core.management.base import BaseCommand, CommandError

ENV_PATH = Path(__file__).resolve().parent.parent.parent.parent.parent / ".env"


def _generate_password(length: int = 24) -> str:
    alphabet = string.ascii_letters + string.digits
    return "".join(secrets.choice(alphabet) for _ in range(length))


def _generate_secret_key() -> str:
    return secrets.token_urlsafe(50)


class Command(BaseCommand):
    help = "Provision the PostgreSQL database/role for a fresh install and write backend/.env."

    def add_arguments(self, parser):
        parser.add_argument("--pg-host", default="localhost")
        parser.add_argument("--pg-port", default="5432")
        parser.add_argument(
            "--pg-admin-user", required=True, help="An existing PostgreSQL superuser/admin role"
        )
        parser.add_argument("--pg-admin-password", required=True)
        parser.add_argument("--app-db-name", default="alshams")
        parser.add_argument("--app-db-user", default="alshams_app")
        parser.add_argument(
            "--app-db-password", default=None, help="Generated automatically when omitted"
        )
        parser.add_argument(
            "--json", action="store_true", help="Print machine-readable JSON result (for Electron)"
        )

    def handle(self, *args, **options):
        pg_host = options["pg_host"]
        pg_port = options["pg_port"]
        admin_user = options["pg_admin_user"]
        admin_password = options["pg_admin_password"]
        app_db_name = options["app_db_name"]
        app_db_user = options["app_db_user"]
        app_db_password = options["app_db_password"] or _generate_password()

        try:
            conn = psycopg.connect(
                host=pg_host,
                port=pg_port,
                user=admin_user,
                password=admin_password,
                dbname="postgres",
                autocommit=True,
                connect_timeout=10,
            )
        except psycopg.OperationalError as exc:
            raise CommandError(
                f"Could not connect to PostgreSQL as '{admin_user}'. Check that PostgreSQL is "
                f"running and the administrator credentials are correct. Details: {exc}"
            ) from exc

        with conn:
            with conn.cursor() as cur:
                cur.execute("SELECT 1 FROM pg_roles WHERE rolname = %s", (app_db_user,))
                role_exists = cur.fetchone() is not None

                if not role_exists:
                    cur.execute(
                        f'CREATE ROLE "{app_db_user}" WITH LOGIN PASSWORD %s',
                        (app_db_password,),
                    )
                    self.stdout.write(f"Created role '{app_db_user}'.")
                else:
                    # Always rotate — see the module docstring for why leaving
                    # an existing role's password untouched here would break
                    # the DATABASE_URL this command is about to write.
                    cur.execute(
                        f'ALTER ROLE "{app_db_user}" WITH PASSWORD %s',
                        (app_db_password,),
                    )
                    self.stdout.write(f"Role '{app_db_user}' already existed — password rotated to match.")

                cur.execute("SELECT 1 FROM pg_database WHERE datname = %s", (app_db_name,))
                db_exists = cur.fetchone() is not None

                if not db_exists:
                    cur.execute(f'CREATE DATABASE "{app_db_name}" OWNER "{app_db_user}"')
                    self.stdout.write(f"Created database '{app_db_name}' owned by '{app_db_user}'.")
                else:
                    self.stdout.write(f"Database '{app_db_name}' already exists — leaving it untouched.")

        conn.close()

        database_url = f"postgres://{app_db_user}:{app_db_password}@{pg_host}:{pg_port}/{app_db_name}"
        self._write_env(database_url)

        result = {
            "status": "ok",
            "database_url": database_url,
            "app_db_name": app_db_name,
            "app_db_user": app_db_user,
            "role_created": not role_exists,
            "database_created": not db_exists,
        }

        if options["json"]:
            self.stdout.write(json.dumps(result))
        else:
            self.stdout.write(
                self.style.SUCCESS("PostgreSQL is provisioned and backend/.env has been written.")
            )

    def _write_env(self, database_url: str) -> None:
        """Merge the provisioned connection string into backend/.env, preserving other keys."""
        lines: list[str] = []
        seen_keys: set[str] = set()

        if ENV_PATH.exists():
            lines = ENV_PATH.read_text(encoding="utf-8").splitlines()

        def upsert(key: str, value: str) -> None:
            nonlocal lines
            seen_keys.add(key)
            prefix = f"{key}="
            for i, line in enumerate(lines):
                if line.startswith(prefix):
                    lines[i] = f"{key}={value}"
                    return
            lines.append(f"{key}={value}")

        upsert("DATABASE_URL", database_url)
        upsert("USE_SQLITE", "False")
        upsert("DJANGO_DEBUG", "False")

        if not any(line.startswith("DJANGO_SECRET_KEY=") for line in lines):
            upsert("DJANGO_SECRET_KEY", _generate_secret_key())

        ENV_PATH.write_text("\n".join(lines) + "\n", encoding="utf-8")
