from rest_framework import serializers

from catalog.models import Chain

from .models import User


class EmailStartSerializer(serializers.Serializer):
    email = serializers.EmailField(max_length=254)


class EmailVerifySerializer(serializers.Serializer):
    email = serializers.EmailField(max_length=254)
    code = serializers.RegexField(r"^\s*\d{6}\s*$", error_messages={"invalid": "Kod ima 6 cifara."})


class GoogleSerializer(serializers.Serializer):
    id_token = serializers.CharField(max_length=4096)


class MeSerializer(serializers.ModelSerializer):
    plan = serializers.CharField(read_only=True)
    favourite_chains = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ["email", "plan", "premium_until", "favourite_chains", "date_joined"]
        read_only_fields = fields

    def get_favourite_chains(self, user):
        return [{"country": c.country_id, "slug": c.slug, "name": c.name} for c in user.favourite_chains.select_related("country")]


class PushDeviceSerializer(serializers.Serializer):
    token = serializers.RegexField(
        r"^Expo(nent)?PushToken\[[^\]]+\]$",
        max_length=256,
        error_messages={"invalid": "Nije ispravan Expo push token."},
    )
    platform = serializers.ChoiceField(choices=["ios", "android"], required=False, default="")


class FavouritesSerializer(serializers.Serializer):
    country = serializers.CharField(max_length=2)
    chains = serializers.ListField(child=serializers.SlugField(), max_length=100)

    def validate(self, data):
        found = list(Chain.objects.filter(country_id=data["country"], slug__in=data["chains"], active=True))
        missing = set(data["chains"]) - {c.slug for c in found}
        if missing:
            raise serializers.ValidationError({"chains": f"Nepoznate trgovine: {', '.join(sorted(missing))}"})
        data["chain_objs"] = found
        return data
