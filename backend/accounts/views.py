"""Sign-in (email code, Google) and the user's own account."""

from django.conf import settings
from django.db import transaction
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes, throttle_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import RefreshToken

from . import codes, limits
from .models import PushDevice, User
from .serializers import (
    EmailStartSerializer,
    EmailVerifySerializer,
    FavouritesSerializer,
    GoogleSerializer,
    MeSerializer,
    PushDeviceSerializer,
)


def _tokens(user: User) -> dict:
    refresh = RefreshToken.for_user(user)
    return {"access": str(refresh.access_token), "refresh": str(refresh), "user": MeSerializer(user).data}


def _get_or_create(email: str) -> User:
    user = User.objects.filter(email__iexact=email).first()
    return user or User.objects.create_user(email=email)


@api_view(["POST"])
@throttle_classes([ScopedRateThrottle])
def email_start(request):
    """Send a 6-digit sign-in code. Same answer whether or not the address has an account."""
    data = EmailStartSerializer(data=request.data)
    data.is_valid(raise_exception=True)
    try:
        codes.start(data.validated_data["email"])
    except codes.TooManyCodes:
        return Response({"detail": "Previše zahtjeva. Pokušaj ponovo za sat vremena."}, status=status.HTTP_429_TOO_MANY_REQUESTS)
    return Response(status=status.HTTP_204_NO_CONTENT)


email_start.cls.throttle_scope = "login"


@api_view(["POST"])
def email_verify(request):
    data = EmailVerifySerializer(data=request.data)
    data.is_valid(raise_exception=True)
    email = data.validated_data["email"].lower()
    if not codes.verify(email, data.validated_data["code"]):
        return Response({"code": "invalid_code", "detail": "Kod nije tačan ili je istekao."}, status=status.HTTP_400_BAD_REQUEST)
    return Response(_tokens(_get_or_create(email)))


def verify_google_token(token: str) -> dict:
    """Checks the signature, expiry and audience of a Google ID token. Replaced in tests."""
    from google.auth.transport import requests as google_requests
    from google.oauth2 import id_token

    info = id_token.verify_oauth2_token(token, google_requests.Request())
    if info.get("aud") not in settings.GOOGLE_CLIENT_IDS:
        raise ValueError("token is for another app")
    return info


@api_view(["POST"])
def google(request):
    if not settings.GOOGLE_CLIENT_IDS:
        return Response({"detail": "Google prijava nije uključena."}, status=status.HTTP_501_NOT_IMPLEMENTED)
    data = GoogleSerializer(data=request.data)
    data.is_valid(raise_exception=True)
    try:
        info = verify_google_token(data.validated_data["id_token"])
    except ValueError:
        return Response({"code": "invalid_token", "detail": "Google prijava nije uspjela."}, status=status.HTTP_400_BAD_REQUEST)
    if not info.get("email_verified") or not info.get("email"):
        return Response({"code": "email_not_verified", "detail": "Google račun nema potvrđen email."}, status=status.HTTP_400_BAD_REQUEST)
    with transaction.atomic():
        user = User.objects.filter(google_sub=info["sub"]).first() or _get_or_create(info["email"].lower())
        if user.google_sub != info["sub"]:
            user.google_sub = info["sub"]
            user.save(update_fields=["google_sub"])
    return Response(_tokens(user))


@api_view(["POST"])
def logout(request):
    """Ends the session on this device: the refresh token stops working."""
    try:
        RefreshToken(request.data.get("refresh", "")).blacklist()
    except TokenError:
        pass
    return Response(status=status.HTTP_204_NO_CONTENT)


@api_view(["GET", "DELETE"])
@permission_classes([IsAuthenticated])
def me(request):
    if request.method == "DELETE":
        # deleting the account removes lists and alerts with it
        request.user.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)
    return Response(MeSerializer(request.user).data)


@api_view(["POST", "DELETE"])
@permission_classes([IsAuthenticated])
def devices(request):
    """Register (POST) or remove (DELETE) this phone's Expo push token for the user.

    A token is unique to a device: if someone else was signed in on it before, POST
    moves the token to the current user so alerts stop going to the old account.
    """
    data = PushDeviceSerializer(data=request.data)
    data.is_valid(raise_exception=True)
    token = data.validated_data["token"]
    if request.method == "DELETE":
        PushDevice.objects.filter(user=request.user, token=token).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)
    PushDevice.objects.update_or_create(
        token=token,
        defaults={"user": request.user, "platform": data.validated_data.get("platform", "")},
    )
    return Response(status=status.HTTP_204_NO_CONTENT)


@api_view(["PUT"])
@permission_classes([IsAuthenticated])
def favourites(request):
    """Replace the user's favourite stores in one country."""
    data = FavouritesSerializer(data=request.data)
    data.is_valid(raise_exception=True)
    user = request.user
    others = user.favourite_chains.exclude(country_id=data.validated_data["country"])
    chains = data.validated_data["chain_objs"]
    limits.check_total(user, "favourite_chains", len(chains))
    user.favourite_chains.set([*others, *chains])
    return Response(MeSerializer(user).data)
