"""Price alerts. Free plan: three; premium: unlimited."""

from django.conf import settings
from django.shortcuts import get_object_or_404
from rest_framework import serializers, status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from accounts import limits
from catalog.models import Product

from .models import PriceAlert


class AlertIn(serializers.Serializer):
    barcode = serializers.CharField(max_length=14)
    country = serializers.CharField(max_length=2, required=False)
    target_price = serializers.DecimalField(max_digits=10, decimal_places=2, min_value=0, required=False, allow_null=True)


def _out(a: PriceAlert) -> dict:
    return {
        "id": a.id,
        "barcode": a.product.barcode,
        "name": a.product.name,
        "target_price": a.target_price,
        "baseline_price": a.baseline_price,
        "current_price": a.product.min_price,
        "last_notified_price": a.last_notified_price,
        "active": a.active,
        "created_at": a.created_at,
    }


@api_view(["GET", "POST"])
@permission_classes([IsAuthenticated])
def alerts(request):
    if request.method == "GET":
        return Response([_out(a) for a in PriceAlert.objects.filter(user=request.user).select_related("product")])

    data = AlertIn(data=request.data)
    data.is_valid(raise_exception=True)
    country = data.validated_data.get("country", settings.CIJENKO_DEFAULT_COUNTRY)
    product = get_object_or_404(Product, country_id=country, barcode=data.validated_data["barcode"])
    existing = PriceAlert.objects.filter(user=request.user, product=product).first()
    if existing:
        # setting it again just updates the target
        existing.target_price = data.validated_data.get("target_price")
        existing.active = True
        existing.save(update_fields=["target_price", "active"])
        return Response(_out(existing))
    limits.check(request.user, "alerts", request.user.alerts.filter(active=True).count())
    if product.min_price is None:
        return Response({"detail": "Proizvod trenutno nema cijenu."}, status=status.HTTP_400_BAD_REQUEST)
    alert = PriceAlert.objects.create(
        user=request.user, product=product, target_price=data.validated_data.get("target_price"), baseline_price=product.min_price
    )
    return Response(_out(alert), status=status.HTTP_201_CREATED)


@api_view(["DELETE"])
@permission_classes([IsAuthenticated])
def alert_detail(request, pk: int):
    get_object_or_404(PriceAlert, pk=pk, user=request.user).delete()
    return Response(status=status.HTTP_204_NO_CONTENT)
