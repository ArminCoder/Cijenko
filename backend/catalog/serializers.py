from rest_framework import serializers

from .models import Product


class SearchRowSerializer(serializers.ModelSerializer):
    category = serializers.CharField(source="category.code", default=None)

    class Meta:
        model = Product
        fields = ["barcode", "name", "brand", "category", "min_price", "max_price", "chain_count", "on_sale"]


class BasketItemSerializer(serializers.Serializer):
    barcode = serializers.CharField(max_length=14)
    qty = serializers.IntegerField(min_value=1, max_value=99, default=1)


class BasketSerializer(serializers.Serializer):
    items = BasketItemSerializer(many=True, allow_empty=False, max_length=100)
    # only these stores (the user's favourites); all stores when left out
    chains = serializers.ListField(child=serializers.SlugField(), required=False, max_length=100)
