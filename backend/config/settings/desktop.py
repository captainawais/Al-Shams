"""
Desktop settings — used when the Django backend is spawned locally by the
Electron shell on the customer's own computer.

This is production-like (`DEBUG=False`, PostgreSQL only, no Django admin
conveniences) but deliberately skips `prod.py`'s TLS/HSTS assumptions: the
server only ever binds to 127.0.0.1 and is never reached through a reverse
proxy, so there is no upstream terminating TLS in front of it.
"""

from .base import *

DEBUG = False
ALLOWED_HOSTS = ["127.0.0.1", "localhost"]

# Errors are never shown to the customer (DEBUG=False gives Django's generic
# 500 page, and apps.core.exceptions.api_exception_handler returns an opaque
# {"detail": ..., "code": "server_error"} for API calls) — but the full
# traceback needs to land somewhere for support to diagnose a report. This
# mirrors Electron's own `startup.log` (see desktop/main.js) for the backend
# half of the application.
LOGGING["handlers"]["file"] = {
    "class": "logging.handlers.RotatingFileHandler",
    "filename": str(BASE_DIR / "logs" / "django-error.log"),
    "maxBytes": 5 * 1024 * 1024,
    "backupCount": 3,
    "formatter": "verbose",
    "level": "ERROR",
}
(BASE_DIR / "logs").mkdir(exist_ok=True)
LOGGING["root"]["handlers"].append("file")

if "postgresql" not in DATABASES["default"]["ENGINE"] and "psycopg" not in DATABASES["default"]["ENGINE"]:
    raise RuntimeError(
        "The desktop app requires PostgreSQL. Run the database setup step again — "
        "see INSTALLATION.md."
    )

# The renderer loads the built UI from a file:// origin (Chromium reports this
# as the literal Origin "null"). There is no other client on a loopback-only
# server bound to 127.0.0.1, so allowing it here does not widen the real
# attack surface — nothing outside this computer can ever reach this port.
CORS_ALLOW_ALL_ORIGINS = True

# No outbound email or background broker on a single-user desktop install.
EMAIL_BACKEND = "django.core.mail.backends.console.EmailBackend"
CELERY_TASK_ALWAYS_EAGER = True
CELERY_TASK_EAGER_PROPAGATES = True
