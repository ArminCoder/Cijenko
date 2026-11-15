"""Free vs premium limits. Same numbers as packages/core/src/limits.ts."""

from rest_framework import status
from rest_framework.exceptions import APIException
from rest_framework.response import Response
from rest_framework.views import exception_handler as drf_handler

FREE = {"alerts": 3, "lists": 1, "favourite_chains": 2}


class LimitReached(APIException):
    """403 with a body the web and apps turn into an "upgrade to premium" prompt."""

    status_code = status.HTTP_403_FORBIDDEN
    default_code = "limit_reached"

    def __init__(self, kind: str):
        self.payload = {
            "code": "limit_reached",
            "limit": kind,
            "max": FREE[kind],
            "detail": "Besplatni plan je dostigao ograničenje. Premium ga uklanja.",
        }
        super().__init__(self.payload["detail"])


def exception_handler(exc, context):
    if isinstance(exc, LimitReached):
        return Response(exc.payload, status=exc.status_code)
    return drf_handler(exc, context)


def check(user, kind: str, current: int) -> None:
    """Before adding one more."""
    if user.plan != "premium" and current >= FREE[kind]:
        raise LimitReached(kind)


def check_total(user, kind: str, total: int) -> None:
    """For a whole set replaced at once (favourite stores)."""
    if user.plan != "premium" and total > FREE[kind]:
        raise LimitReached(kind)
