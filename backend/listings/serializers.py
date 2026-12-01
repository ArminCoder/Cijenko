from __future__ import annotations

from rest_framework import serializers

from .models import Flyer, Kind, ListingItem, Offer, Provider


class ProviderSerializer(serializers.ModelSerializer):
    class Meta:
        model = Provider
        fields = ["slug", "name", "city", "address", "phone", "website", "price_list_url", "delivery", "delivery_note", "lat", "lng"]


class OfferSerializer(serializers.ModelSerializer):
    provider = ProviderSerializer(read_only=True)
    stale = serializers.SerializerMethodField()

    class Meta:
        model = Offer
        fields = ["provider", "price", "compare_price", "date_seen", "source_type", "source_url", "note", "stale"]

    def get_stale(self, offer: Offer) -> bool:
        return offer.is_stale(self.context["stale_days"], self.context["today"])


class ListingItemSerializer(serializers.ModelSerializer):
    compare_label = serializers.CharField(read_only=True)

    class Meta:
        model = ListingItem
        fields = ["code", "name", "unit", "compare_basis", "compare_label"]


class ReportSerializer(serializers.Serializer):
    """A user-submitted price. Either an existing provider (slug) or a new name is given."""

    country = serializers.SlugField()
    kind = serializers.ChoiceField(choices=Kind.choices)
    item = serializers.SlugField()
    provider = serializers.SlugField(required=False, allow_blank=True)
    provider_name = serializers.CharField(max_length=120, required=False, allow_blank=True)
    city = serializers.CharField(max_length=80, required=False, allow_blank=True)
    price = serializers.DecimalField(max_digits=10, decimal_places=2, min_value=0)
    date_seen = serializers.DateField(required=False)
    source_type = serializers.ChoiceField(choices=Offer.Source.choices, required=False)
    source_url = serializers.URLField(required=False, allow_blank=True)
    note = serializers.CharField(max_length=200, required=False, allow_blank=True)

    def validate(self, data):
        if not data.get("provider") and not data.get("provider_name"):
            raise serializers.ValidationError("Navedi prodavca (slug) ili ime novog prodavca.")
        return data


class FlyerSerializer(serializers.ModelSerializer):
    class Meta:
        model = Flyer
        fields = ["retailer", "region", "title", "url", "valid_from", "valid_to"]
