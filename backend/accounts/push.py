"""Sending push notifications through Expo's push service.

Kept in one small function so the price-alert command (and later features) can send
pushes the same way, and so tests can replace it without touching the network.
See https://docs.expo.dev/push-notifications/sending-notifications/
"""

from django.conf import settings

EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send"


def send_expo_push(messages: list[dict]) -> None:
    """POST a batch of Expo push messages. Does nothing when there is nothing to send.

    Each message is `{"to": "ExponentPushToken[...]", "title": ..., "body": ..., "data": {...}}`.
    Network and HTTP errors are swallowed on purpose: a failed push must never stop the
    daily alert run or break email delivery. Tests patch this function.
    """
    if not messages:
        return
    import httpx

    token = getattr(settings, "CIJENKO_EXPO_ACCESS_TOKEN", "")
    headers = {"accept": "application/json", "content-type": "application/json"}
    if token:
        headers["authorization"] = f"Bearer {token}"
    try:
        httpx.post(EXPO_PUSH_URL, json=messages, headers=headers, timeout=10)
    except Exception:
        pass
