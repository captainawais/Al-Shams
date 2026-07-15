"""
Development settings.

Conveniences here must never leak into production, which is precisely why this
file exists separately rather than as `if DEBUG:` branches in base.py.
"""

from .base import *  # noqa: F403
from .base import BASE_DIR, env  # noqa: F401

DEBUG = True
ALLOWED_HOSTS = ["*"]

# Allow SQLite locally so a reviewer can clone and run without PostgreSQL.
# Production always uses PostgreSQL — see prod.py, which refuses anything else.
if env.bool("USE_SQLITE", default=False):
    DATABASES = {  # noqa: F405
        "default": {
            "ENGINE": "django.db.backends.sqlite3",
            "NAME": BASE_DIR / "db.sqlite3",
        }
    }

# Print emails (password resets) to the console instead of sending them.
EMAIL_BACKEND = "django.core.mail.backends.console.EmailBackend"

# Run Celery tasks inline so no broker is needed for local development.
CELERY_TASK_ALWAYS_EAGER = True
CELERY_TASK_EAGER_PROPAGATES = True

INSTALLED_APPS += ["django_extensions"]  # noqa: F405
