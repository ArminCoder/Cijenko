from datetime import date, timedelta

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from catalog.importer.run import run_import

TODAY = date(2026, 11, 13)


@pytest.fixture
def imported(db):
    """The sample data (12 real products, 3 chains) imported into the test database."""
    return run_import("rs", use_fixtures=True, today=TODAY, log=lambda _: None)


@pytest.fixture(autouse=True)
def _settings(settings):
    settings.ALLOWED_HOSTS = ["testserver"]
    settings.EMAIL_BACKEND = "django.core.mail.backends.locmem.EmailBackend"
    settings.CIJENKO_SITE_URL = "https://cijenko.test"
    # throttles off in tests unless a test turns them on
    settings.REST_FRAMEWORK = {**settings.REST_FRAMEWORK, "DEFAULT_THROTTLE_CLASSES": []}


@pytest.fixture
def user(db):
    from accounts.models import User

    return User.objects.create_user(email="ana@example.com")


@pytest.fixture
def premium_user(db):
    from accounts.models import User

    return User.objects.create_user(email="premium@example.com", premium_until=timezone.now() + timedelta(days=30))


@pytest.fixture
def api():
    return APIClient()


@pytest.fixture
def auth(user):
    c = APIClient()
    c.force_authenticate(user)
    return c


@pytest.fixture
def auth_premium(premium_user):
    c = APIClient()
    c.force_authenticate(premium_user)
    return c
