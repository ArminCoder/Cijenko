"""Hand-curated price categories (Ogrjev, Zdravlje).

These are not groceries: items have no barcode, prices are not a daily chain import, and each
price carries its own source and date. So this app keeps its own models and leaves catalog
untouched. Both categories share one shape and are told apart by `kind`.
"""

from __future__ import annotations

from decimal import ROUND_HALF_UP, Decimal

from django.conf import settings
from django.db import models

from catalog.models import Country

CENT = Decimal("0.01")


class Kind(models.TextChoices):
    OGRJEV = "ogrjev", "Ogrjev"
    ZDRAVLJE = "zdravlje", "Zdravlje"


class CompareBasis(models.TextChoices):
    TONNE = "tonne", "po toni"
    M3 = "m3", "po m³"
    EACH = "each", "po usluzi"


class Provider(models.Model):
    """A seller (Ogrjev) or a clinic (Zdravlje)."""

    country = models.ForeignKey(Country, on_delete=models.PROTECT, related_name="providers")
    kind = models.CharField(max_length=10, choices=Kind.choices)
    slug = models.SlugField(max_length=60)
    name = models.CharField(max_length=120)
    city = models.CharField(max_length=80, blank=True)
    address = models.CharField(max_length=200, blank=True)
    phone = models.CharField(max_length=40, blank=True)
    website = models.URLField(blank=True)
    price_list_url = models.URLField(blank=True)
    delivery = models.BooleanField(default=False)
    delivery_note = models.CharField(max_length=120, blank=True)
    lat = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    lng = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    active = models.BooleanField(default=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["country", "kind", "slug"], name="uniq_provider_slug")]
        ordering = ["name"]

    def __str__(self) -> str:
        return f"{self.name} ({self.city})" if self.city else self.name


class ListingCategory(models.Model):
    """A group inside a kind: pelet/drva/ugalj, or kardiologija/ultrazvuk/laboratorija..."""

    country = models.ForeignKey(Country, on_delete=models.PROTECT, related_name="listing_categories")
    kind = models.CharField(max_length=10, choices=Kind.choices)
    code = models.SlugField(max_length=40)
    name = models.CharField(max_length=120)
    sort = models.PositiveSmallIntegerField(default=0)

    class Meta:
        verbose_name_plural = "listing categories"
        constraints = [models.UniqueConstraint(fields=["country", "kind", "code"], name="uniq_listing_category")]
        ordering = ["sort", "name"]

    def __str__(self) -> str:
        return f"{self.get_kind_display()}: {self.name}"


class ListingItem(models.Model):
    """One fixed item that offers are compared on, e.g. 'pelet, vreca 15 kg' or 'Ultrazvuk srca'."""

    category = models.ForeignKey(ListingCategory, on_delete=models.CASCADE, related_name="items")
    code = models.SlugField(max_length=60)
    name = models.CharField(max_length=160)
    unit = models.CharField(max_length=40, blank=True)  # sale unit: "vreca 15 kg", "tona", "m3", "pregled"
    compare_basis = models.CharField(max_length=6, choices=CompareBasis.choices, default=CompareBasis.EACH)
    # how much of the compare unit one sale unit is, e.g. a 15 kg bag is 0.015 t
    base_quantity = models.DecimalField(max_digits=10, decimal_places=4, default=Decimal("1"))
    sort = models.PositiveSmallIntegerField(default=0)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["category", "code"], name="uniq_listing_item")]
        ordering = ["sort", "name"]

    def __str__(self) -> str:
        return self.name

    @property
    def kind(self) -> str:
        return self.category.kind

    @property
    def compare_label(self) -> str:
        return CompareBasis(self.compare_basis).label


class Offer(models.Model):
    """One price for one item from one provider. User reports land here as `pending`."""

    class Source(models.TextChoices):
        SELLER_SITE = "seller_site", "stranica prodavca"
        CLINIC_SITE = "clinic_site", "stranica ustanove"
        OLX = "olx", "OLX oglas"
        PHONE = "phone", "telefon"
        USER_REPORT = "user_report", "prijava korisnika"

    class Status(models.TextChoices):
        PUBLISHED = "published", "objavljeno"
        PENDING = "pending", "ceka"
        REJECTED = "rejected", "odbijeno"

    item = models.ForeignKey(ListingItem, on_delete=models.CASCADE, related_name="offers")
    provider = models.ForeignKey(Provider, on_delete=models.CASCADE, related_name="offers")
    price = models.DecimalField(max_digits=10, decimal_places=2)
    # price normalised to the item's compare unit (price / base_quantity); set in save()
    compare_price = models.DecimalField(max_digits=12, decimal_places=2, editable=False)
    date_seen = models.DateField()
    source_type = models.CharField(max_length=12, choices=Source.choices, default=Source.SELLER_SITE)
    source_url = models.URLField(blank=True)
    note = models.CharField(max_length=200, blank=True)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.PENDING)
    submitted_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="price_reports")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        indexes = [models.Index(fields=["item", "status", "compare_price"])]
        ordering = ["compare_price"]

    def __str__(self) -> str:
        return f"{self.item.code} @ {self.provider.name}: {self.price}"

    def save(self, *args, **kwargs):
        base = self.item.base_quantity or Decimal("1")
        self.compare_price = (self.price / base).quantize(CENT, rounding=ROUND_HALF_UP)
        super().save(*args, **kwargs)

    def is_stale(self, days: int, today) -> bool:
        from datetime import timedelta

        return self.date_seen < today - timedelta(days=days)


class Flyer(models.Model):
    """A grocery chain's promotional catalog (akcija / letak).

    Not barcode price data: a dated link to a chain's current flyer, for the
    Akcije hub. BiH grocers publish only promo catalogs (mostly PDF, per region)
    and no per-item web prices, so until the country opens price data this is
    what a shopper can get in one place. `retailer` is a plain name, not a
    catalog.Chain, because these carry no products to compare by barcode.
    """

    country = models.ForeignKey(Country, on_delete=models.PROTECT, related_name="flyers")
    retailer = models.CharField(max_length=60)  # "Bingo", "Konzum", "Hoše"
    region = models.CharField(max_length=60, blank=True)  # city/region; "" = whole country
    title = models.CharField(max_length=160)
    url = models.URLField(max_length=400)  # the flyer itself (PDF or page)
    valid_from = models.DateField(null=True, blank=True)
    valid_to = models.DateField(null=True, blank=True)
    source_url = models.URLField(max_length=400, blank=True)  # index page it was found on
    active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["country", "retailer", "url"], name="uniq_flyer")]
        ordering = ["retailer", "-valid_from", "title"]

    def __str__(self) -> str:
        return f"{self.retailer}: {self.title}"

    def is_current(self, today=None) -> bool:
        from django.utils import timezone

        today = today or timezone.localdate()
        if self.valid_to and self.valid_to < today:
            return False
        if self.valid_from and self.valid_from > today:
            return False
        return True
