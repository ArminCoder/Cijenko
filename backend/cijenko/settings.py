"""Cijenko backend settings. Everything that differs between laptop and server comes from environment variables."""

import os
from datetime import timedelta
from pathlib import Path

import dj_database_url

BASE_DIR = Path(__file__).resolve().parent.parent
REPO_DIR = BASE_DIR.parent


def env_bool(name: str, default: bool = False) -> bool:
    return os.environ.get(name, str(default)).lower() in ("1", "true", "yes")


DEBUG = env_bool("DJANGO_DEBUG", True)
SECRET_KEY = os.environ.get("DJANGO_SECRET_KEY", "dev-only-not-secret-key-for-local-work-only" if DEBUG else "")
if not SECRET_KEY:
    raise RuntimeError("Set DJANGO_SECRET_KEY in production")

ALLOWED_HOSTS = [h for h in os.environ.get("DJANGO_ALLOWED_HOSTS", "localhost,127.0.0.1").split(",") if h]
CSRF_TRUSTED_ORIGINS = [o for o in os.environ.get("DJANGO_CSRF_TRUSTED_ORIGINS", "").split(",") if o]

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "corsheaders",
    "rest_framework",
    "rest_framework_simplejwt.token_blacklist",
    "catalog",
    "accounts",
    "lists",
    "alerts",
    "listings",
]

AUTH_USER_MODEL = "accounts.User"

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "corsheaders.middleware.CorsMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "cijenko.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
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

WSGI_APPLICATION = "cijenko.wsgi.application"

# SQLite on a laptop, PostgreSQL on the server (DATABASE_URL=postgres://...)
DATABASES = {
    "default": dj_database_url.config(default=f"sqlite:///{BASE_DIR / 'db.sqlite3'}", conn_max_age=60),
}

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator"},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]

LANGUAGE_CODE = "bs"
TIME_ZONE = "Europe/Sarajevo"
USE_I18N = True
USE_TZ = True

STATIC_URL = "static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

if not DEBUG:
    SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
    SESSION_COOKIE_SECURE = True
    CSRF_COOKIE_SECURE = True

REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": [
        "rest_framework_simplejwt.authentication.JWTAuthentication",
        "rest_framework.authentication.SessionAuthentication",
    ],
    "DEFAULT_PERMISSION_CLASSES": ["rest_framework.permissions.AllowAny"],
    "EXCEPTION_HANDLER": "accounts.limits.exception_handler",
    # behind nginx (and the website's server), so throttles see the visitor's address
    "NUM_PROXIES": int(os.environ["API_NUM_PROXIES"]) if os.environ.get("API_NUM_PROXIES") else None,
    "DEFAULT_RENDERER_CLASSES": ["rest_framework.renderers.JSONRenderer"] + (["rest_framework.renderers.BrowsableAPIRenderer"] if DEBUG else []),
    "DEFAULT_PAGINATION_CLASS": "rest_framework.pagination.PageNumberPagination",
    "PAGE_SIZE": 40,
    # prices go out as JSON numbers, which web and apps use directly
    "COERCE_DECIMAL_TO_STRING": False,
    "DEFAULT_THROTTLE_CLASSES": ["rest_framework.throttling.AnonRateThrottle"],
    "DEFAULT_THROTTLE_RATES": {
        "anon": os.environ.get("API_ANON_RATE", "120/min"),
        # sign-in code requests per IP
        "login": os.environ.get("API_LOGIN_RATE", "20/hour"),
        # user-submitted price reports, per account
        "report": os.environ.get("API_REPORT_RATE", "30/hour"),
    },
}

# Web and apps get a short-lived access token and a 30-day refresh token.
SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(minutes=15),
    "REFRESH_TOKEN_LIFETIME": timedelta(days=30),
    # not rotated: a page that loads several things at once may refresh in parallel.
    # Signing out blacklists the refresh token.
    "ROTATE_REFRESH_TOKENS": False,
    "UPDATE_LAST_LOGIN": True,
}

# Email: printed to the console on a laptop, SMTP on the server.
EMAIL_BACKEND = os.environ.get(
    "EMAIL_BACKEND", "django.core.mail.backends.console.EmailBackend" if DEBUG else "django.core.mail.backends.smtp.EmailBackend"
)
EMAIL_HOST = os.environ.get("EMAIL_HOST", "")
EMAIL_PORT = int(os.environ.get("EMAIL_PORT", "587"))
EMAIL_HOST_USER = os.environ.get("EMAIL_HOST_USER", "")
EMAIL_HOST_PASSWORD = os.environ.get("EMAIL_HOST_PASSWORD", "")
EMAIL_USE_TLS = env_bool("EMAIL_USE_TLS", True)
EMAIL_FILE_PATH = os.environ.get("EMAIL_FILE_PATH", "/tmp/cijenko-mail")
DEFAULT_FROM_EMAIL = os.environ.get("DEFAULT_FROM_EMAIL", "Cijenko <no-reply@cijenko.example>")

# Google sign-in: OAuth client ids allowed to issue ID tokens (web, Android, iOS), comma separated.
GOOGLE_CLIENT_IDS = [c for c in os.environ.get("GOOGLE_CLIENT_IDS", "").split(",") if c]

CORS_ALLOWED_ORIGINS = [o for o in os.environ.get("CORS_ALLOWED_ORIGINS", "http://localhost:3000,http://localhost:5173").split(",") if o]

# ---- Cijenko
# The country the web and apps show by default. Switching to BiH on launch day
# is this one setting; the apps read it from /api/v1/config.
CIJENKO_DEFAULT_COUNTRY = os.environ.get("CIJENKO_DEFAULT_COUNTRY", "rs")
# Hand-curated categories (Ogrjev, Zdravlje) are BiH data in KM, so they live under their own
# country, separate from the grocery demo. Switching grocery to BiH later does not touch this.
CIJENKO_LISTINGS_COUNTRY = os.environ.get("CIJENKO_LISTINGS_COUNTRY", "ba")
# A listing price older than this many days is shown greyed out.
CIJENKO_LISTINGS_STALE_DAYS = int(os.environ.get("CIJENKO_LISTINGS_STALE_DAYS", "30"))
# Free plan: days of price history (premium sees all of it). Same number as packages/core/src/limits.ts.
CIJENKO_FREE_HISTORY_DAYS = int(os.environ.get("CIJENKO_FREE_HISTORY_DAYS", "30"))
# "Coming soon" mode. While on, the website shows only the landing page and hides the rest,
# until public BiH price data is available. Turning it off needs only this env change + API restart.
CIJENKO_COMING_SOON = os.environ.get("CIJENKO_COMING_SOON", "0").strip().lower() in ("1", "true", "yes", "on")
# Ads master switch. While off, no ad slot is shown anywhere (ad networks reject thin/"coming soon"
# pages, so this stays off until there is real content and traffic). Premium users never see ads
# regardless. Turn on with this env change + API restart.
CIJENKO_ADS_ENABLED = os.environ.get("CIJENKO_ADS_ENABLED", "0").strip().lower() in ("1", "true", "yes", "on")
# Public address of the website, for links in emails.
CIJENKO_SITE_URL = os.environ.get("CIJENKO_SITE_URL", "http://localhost:3000").rstrip("/")
# Optional Expo access token for push notifications (not required for the demo).
CIJENKO_EXPO_ACCESS_TOKEN = os.environ.get("CIJENKO_EXPO_ACCESS_TOKEN", "")
# Sample price files for tests and offline work.
CIJENKO_FIXTURES_DIR = REPO_DIR / "fixtures"
