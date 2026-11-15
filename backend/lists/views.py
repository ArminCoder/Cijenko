"""The user's shopping lists. Free plan: one list; premium: unlimited."""

from django.conf import settings
from django.db import transaction
from django.db.models import Count
from django.shortcuts import get_object_or_404
from rest_framework import serializers, status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from accounts import limits
from catalog.models import Product

from .models import ListItem, ShoppingList


class ItemIn(serializers.Serializer):
    barcode = serializers.CharField(max_length=14)
    qty = serializers.IntegerField(min_value=1, max_value=99, default=1)


class ListIn(serializers.Serializer):
    name = serializers.CharField(max_length=80)
    country = serializers.CharField(max_length=2, required=False)
    items = ItemIn(many=True, required=False, max_length=200)


def _products(country: str, barcodes: list[str]) -> dict[str, Product]:
    return {p.barcode: p for p in Product.objects.filter(country_id=country, barcode__in=barcodes)}


def _list_out(lst: ShoppingList) -> dict:
    items = lst.items.select_related("product")
    return {
        "id": lst.id,
        "name": lst.name,
        "updated_at": lst.updated_at,
        "items": [
            {
                "barcode": i.product.barcode,
                "name": i.product.name,
                "qty": i.qty,
                "min_price": i.product.min_price,
                "chain_count": i.product.chain_count,
            }
            for i in items
        ],
    }


@api_view(["GET", "POST"])
@permission_classes([IsAuthenticated])
def lists(request):
    if request.method == "GET":
        rows = ShoppingList.objects.filter(user=request.user).annotate(n=Count("items"))
        return Response([{"id": lst.id, "name": lst.name, "item_count": lst.n, "updated_at": lst.updated_at} for lst in rows])

    data = ListIn(data=request.data)
    data.is_valid(raise_exception=True)
    limits.check(request.user, "lists", request.user.lists.count())
    country = data.validated_data.get("country", settings.CIJENKO_DEFAULT_COUNTRY)
    items = data.validated_data.get("items", [])
    found = _products(country, [i["barcode"] for i in items])
    with transaction.atomic():
        lst = ShoppingList.objects.create(user=request.user, name=data.validated_data["name"])
        ListItem.objects.bulk_create([ListItem(list=lst, product=found[i["barcode"]], qty=i["qty"]) for i in items if i["barcode"] in found])
    return Response(_list_out(lst), status=status.HTTP_201_CREATED)


@api_view(["GET", "PATCH", "DELETE"])
@permission_classes([IsAuthenticated])
def list_detail(request, pk: int):
    lst = get_object_or_404(ShoppingList, pk=pk, user=request.user)
    if request.method == "DELETE":
        lst.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)
    if request.method == "PATCH":
        name = serializers.CharField(max_length=80).run_validation(request.data.get("name"))
        lst.name = name
        lst.save(update_fields=["name", "updated_at"])
    return Response(_list_out(lst))


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def list_add(request, pk: int):
    """Add a product, or add to its quantity if it is already on the list."""
    lst = get_object_or_404(ShoppingList, pk=pk, user=request.user)
    data = ItemIn(data=request.data)
    data.is_valid(raise_exception=True)
    country = request.data.get("country", settings.CIJENKO_DEFAULT_COUNTRY)
    product = get_object_or_404(Product, country_id=country, barcode=data.validated_data["barcode"])
    item, created = ListItem.objects.get_or_create(list=lst, product=product, defaults={"qty": data.validated_data["qty"]})
    if not created:
        item.qty = min(99, item.qty + data.validated_data["qty"])
        item.save(update_fields=["qty"])
    lst.save(update_fields=["updated_at"])
    return Response(_list_out(lst), status=status.HTTP_201_CREATED if created else status.HTTP_200_OK)


@api_view(["PATCH", "DELETE"])
@permission_classes([IsAuthenticated])
def list_item(request, pk: int, barcode: str):
    lst = get_object_or_404(ShoppingList, pk=pk, user=request.user)
    item = get_object_or_404(ListItem, list=lst, product__barcode=barcode)
    if request.method == "DELETE":
        item.delete()
    else:
        item.qty = serializers.IntegerField(min_value=1, max_value=99).run_validation(request.data.get("qty"))
        item.save(update_fields=["qty"])
    lst.save(update_fields=["updated_at"])
    return Response(_list_out(lst))
