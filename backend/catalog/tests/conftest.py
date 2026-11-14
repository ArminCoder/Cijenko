from datetime import date

import pytest

from catalog.importer.run import run_import

TODAY = date(2026, 11, 13)


@pytest.fixture
def imported(db):
    """The sample data (12 real products, 3 chains) imported into the test database."""
    return run_import("rs", use_fixtures=True, today=TODAY, log=lambda _: None)


@pytest.fixture(autouse=True)
def _hosts(settings):
    settings.ALLOWED_HOSTS = ["testserver"]
