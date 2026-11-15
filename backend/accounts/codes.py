"""Email sign-in codes: create, send, verify. Codes are short-lived, single-use and rate-limited."""

from __future__ import annotations

import hashlib
import hmac
import secrets
from datetime import timedelta

from django.conf import settings
from django.core.mail import send_mail
from django.utils import timezone

from .models import LoginCode

TTL = timedelta(minutes=10)
MAX_ATTEMPTS = 5
MAX_CODES_PER_HOUR = 5


def _hash(email: str, code: str) -> str:
    return hmac.new(settings.SECRET_KEY.encode(), f"{email}:{code}".encode(), hashlib.sha256).hexdigest()


class TooManyCodes(Exception):
    pass


def start(email: str) -> None:
    email = email.strip().lower()
    recent = LoginCode.objects.filter(email=email, created_at__gte=timezone.now() - timedelta(hours=1)).count()
    if recent >= MAX_CODES_PER_HOUR:
        raise TooManyCodes
    code = f"{secrets.randbelow(1_000_000):06d}"
    LoginCode.objects.create(email=email, code_hash=_hash(email, code), expires_at=timezone.now() + TTL)
    send_mail(
        subject=f"Cijenko kod za prijavu: {code}",
        message=(
            f"Tvoj kod za prijavu u Cijenko je {code}\n\nKod važi 10 minuta. Ako se nisi ti prijavljivao, slobodno ignoriši ovu poruku.\n\nCijenko"
        ),
        from_email=None,
        recipient_list=[email],
    )


def verify(email: str, code: str) -> bool:
    """True once for the newest valid code. Wrong guesses count against it."""
    email = email.strip().lower()
    lc = LoginCode.objects.filter(email=email, used=False, expires_at__gt=timezone.now()).first()
    if lc is None or lc.attempts >= MAX_ATTEMPTS:
        return False
    if not hmac.compare_digest(lc.code_hash, _hash(email, code.strip())):
        lc.attempts += 1
        lc.save(update_fields=["attempts"])
        return False
    lc.used = True
    lc.save(update_fields=["used"])
    return True
