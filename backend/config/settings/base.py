"""
Base Django settings for the Smart POS Software backend.

Settings are split into base / dev / prod so that a production deploy can never
accidentally inherit a development convenience (DEBUG, permissive CORS, a
throwaway SECRET_KEY). Everything environment-specific is read from the
environment via django-environ — never hardcoded here.
"""

from datetime import timedelta
from pathlib import Path

import environ

# backend/config/settings/base.py -> backend/
BASE_DIR = Path(__file__).resolve().parent.parent.parent

env = environ.Env()
# Load backend/.env when present. Deployments inject real env vars instead.
environ.Env.read_env(BASE_DIR / ".env")


# --- Core -------------------------------------------------------------------

SECRET_KEY = env("DJANGO_SECRET_KEY", default="insecure-dev-key-override-in-env")
DEBUG = env.bool("DJANGO_DEBUG", default=False)
ALLOWED_HOSTS = env.list("DJANGO_ALLOWED_HOSTS", default=["localhost", "127.0.0.1"])

ROOT_URLCONF = "config.urls"
WSGI_APPLICATION = "config.wsgi.application"
ASGI_APPLICATION = "config.asgi.application"

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

# The custom user carries the ERP role, so it must be set before the first
# migration — swapping AUTH_USER_MODEL later is extremely painful.
AUTH_USER_MODEL = "accounts.User"


# --- Applications -----------------------------------------------------------

DJANGO_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
]

THIRD_PARTY_APPS = [
    "rest_framework",
    # Required for ROTATE_REFRESH_TOKENS + BLACKLIST_AFTER_ROTATION below:
    # without it, a rotated refresh token would stay valid forever.
    "rest_framework_simplejwt.token_blacklist",
    "corsheaders",
    "django_filters",
]

# Local apps mirror the frontend's feature modules one-to-one, so a change in
# the domain lands in the same named place on both sides of the wire.
LOCAL_APPS = [
    "apps.core",
    "apps.accounts",
    "apps.catalog",
    "apps.inventory",
    "apps.parties",
    "apps.sales",
    "apps.purchases",
    "apps.accounting",
    "apps.reports",
    "apps.dashboard",
    "apps.company",
    "apps.activity",
    "apps.setup",
    "apps.invoice_templates",
]

INSTALLED_APPS = DJANGO_APPS + THIRD_PARTY_APPS + LOCAL_APPS


# --- Middleware -------------------------------------------------------------

MIDDLEWARE = [
    "corsheaders.middleware.CorsMiddleware",
    "django.middleware.security.SecurityMiddleware",
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
    # Captures the acting user for audit logging (must follow auth middleware).
    "apps.core.middleware.CurrentUserMiddleware",
]


# --- Templates --------------------------------------------------------------

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [BASE_DIR / "templates"],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]


# --- Database ---------------------------------------------------------------

# PostgreSQL is the target for every environment. Defaults point at a local
# instance so a fresh clone runs after `docker compose up db`.
DATABASES = {
    "default": env.db_url(
        "DATABASE_URL",
        default="postgres://alshams:alshams@localhost:5432/alshams",
    )
}
# Reuse connections rather than reconnecting per request.
DATABASES["default"]["CONN_MAX_AGE"] = env.int("DB_CONN_MAX_AGE", default=60)


# --- Password validation ----------------------------------------------------

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {
        "NAME": "django.contrib.auth.password_validation.MinimumLengthValidator",
        "OPTIONS": {"min_length": 8},
    },
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]


# --- Internationalisation ---------------------------------------------------

LANGUAGE_CODE = "en-us"
# Business runs in Pakistan; storing UTC and rendering local keeps reports and
# "today's sales" aligned with the shopkeeper's actual day.
TIME_ZONE = env("DJANGO_TIME_ZONE", default="Asia/Karachi")
USE_I18N = True
USE_TZ = True


# --- Static & media ---------------------------------------------------------

STATIC_URL = "/static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
STORAGES = {
    "default": {"BACKEND": "django.core.files.storage.FileSystemStorage"},
    "staticfiles": {"BACKEND": "whitenoise.storage.CompressedManifestStaticFilesStorage"},
}

MEDIA_URL = "/media/"
MEDIA_ROOT = BASE_DIR / "mediafiles"


# --- REST framework ---------------------------------------------------------

REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": (
        "rest_framework_simplejwt.authentication.JWTAuthentication",
    ),
    # Deny by default: an endpoint must opt in to being public. A forgotten
    # permission class then fails closed rather than leaking data.
    "DEFAULT_PERMISSION_CLASSES": ("rest_framework.permissions.IsAuthenticated",),
    "DEFAULT_PAGINATION_CLASS": "apps.core.pagination.StandardPagination",
    "PAGE_SIZE": 20,
    "DEFAULT_FILTER_BACKENDS": (
        "django_filters.rest_framework.DjangoFilterBackend",
        "rest_framework.filters.SearchFilter",
        "rest_framework.filters.OrderingFilter",
    ),
    "EXCEPTION_HANDLER": "apps.core.exceptions.api_exception_handler",
    "DEFAULT_RENDERER_CLASSES": ("rest_framework.renderers.JSONRenderer",),
    "TEST_REQUEST_DEFAULT_FORMAT": "json",
    # Every frontend TS type declares money/quantity fields as `number`, not
    # `string` — without this, DecimalField serializes as "148200.00" and every
    # numeric field across the whole API would arrive as a string.
    "COERCE_DECIMAL_TO_STRING": False,
}


# --- SimpleJWT --------------------------------------------------------------

# Short access token + long refresh matches the frontend's silent-refresh
# interceptor: a stolen access token expires quickly, and rotation with
# blacklisting means a stolen refresh token is single-use.
SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(minutes=env.int("JWT_ACCESS_MINUTES", default=30)),
    "REFRESH_TOKEN_LIFETIME": timedelta(days=env.int("JWT_REFRESH_DAYS", default=7)),
    "ROTATE_REFRESH_TOKENS": True,
    "BLACKLIST_AFTER_ROTATION": True,
    "UPDATE_LAST_LOGIN": True,
    "AUTH_HEADER_TYPES": ("Bearer",),
    "SIGNING_KEY": SECRET_KEY,
}


# --- CORS -------------------------------------------------------------------

# Explicit allowlist only — never CORS_ALLOW_ALL_ORIGINS in a shared setting.
CORS_ALLOWED_ORIGINS = env.list(
    "CORS_ALLOWED_ORIGINS",
    default=["http://localhost:5173", "http://127.0.0.1:5173"],
)
CORS_ALLOW_CREDENTIALS = True


# --- Celery -----------------------------------------------------------------

CELERY_BROKER_URL = env("REDIS_URL", default="redis://localhost:6379/0")
CELERY_RESULT_BACKEND = env("REDIS_URL", default="redis://localhost:6379/1")
CELERY_TASK_SERIALIZER = "json"
CELERY_RESULT_SERIALIZER = "json"
CELERY_ACCEPT_CONTENT = ["json"]
CELERY_TIMEZONE = TIME_ZONE


# --- Business defaults ------------------------------------------------------

# Money is stored as Decimal, never float. These govern every monetary column.
MONEY_MAX_DIGITS = 14
MONEY_DECIMAL_PLACES = 2
# Quantities need more precision than money: 0.4 of a 40kg bag is 16kg exactly.
QUANTITY_MAX_DIGITS = 14
QUANTITY_DECIMAL_PLACES = 3


# --- Logging ----------------------------------------------------------------

LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "formatters": {
        "verbose": {"format": "{levelname} {asctime} {name} {message}", "style": "{"},
    },
    "handlers": {
        "console": {"class": "logging.StreamHandler", "formatter": "verbose"},
    },
    "root": {"handlers": ["console"], "level": env("DJANGO_LOG_LEVEL", default="INFO")},
    "loggers": {
        "django.db.backends": {"level": "WARNING", "handlers": ["console"], "propagate": False},
    },
}
