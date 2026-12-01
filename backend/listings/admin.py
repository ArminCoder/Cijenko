from django.contrib import admin

from .models import Flyer, ListingCategory, ListingItem, Offer, Provider


class OfferInline(admin.TabularInline):
    model = Offer
    extra = 0
    fields = ["item", "price", "compare_price", "date_seen", "source_type", "source_url", "status"]
    readonly_fields = ["compare_price"]
    raw_id_fields = ["item"]


@admin.register(Provider)
class ProviderAdmin(admin.ModelAdmin):
    list_display = ["name", "kind", "city", "phone", "delivery", "active"]
    list_filter = ["country", "kind", "active", "delivery", "city"]
    list_editable = ["active"]
    search_fields = ["name", "city", "slug"]
    prepopulated_fields = {"slug": ["name"]}
    inlines = [OfferInline]


@admin.register(ListingCategory)
class ListingCategoryAdmin(admin.ModelAdmin):
    list_display = ["name", "kind", "code", "sort", "country"]
    list_filter = ["country", "kind"]
    prepopulated_fields = {"code": ["name"]}


@admin.register(ListingItem)
class ListingItemAdmin(admin.ModelAdmin):
    list_display = ["name", "category", "unit", "compare_basis", "base_quantity", "sort"]
    list_filter = ["category__country", "category__kind", "category"]
    search_fields = ["name", "code"]
    prepopulated_fields = {"code": ["name"]}


@admin.register(Offer)
class OfferAdmin(admin.ModelAdmin):
    list_display = ["item", "provider", "price", "compare_price", "date_seen", "source_type", "status"]
    list_filter = ["status", "source_type", "item__category__kind", "item__category__country"]
    list_editable = ["status"]
    search_fields = ["item__name", "item__code", "provider__name"]
    raw_id_fields = ["item", "provider"]
    readonly_fields = ["compare_price", "submitted_by", "created_at", "updated_at"]
    date_hierarchy = "date_seen"
    actions = ["publish", "reject"]

    @admin.action(description="Objavi izabrane cijene")
    def publish(self, request, queryset):
        n = queryset.update(status=Offer.Status.PUBLISHED)
        self.message_user(request, f"Objavljeno: {n}")

    @admin.action(description="Odbij izabrane cijene")
    def reject(self, request, queryset):
        n = queryset.update(status=Offer.Status.REJECTED)
        self.message_user(request, f"Odbijeno: {n}")


@admin.register(Flyer)
class FlyerAdmin(admin.ModelAdmin):
    list_display = ["retailer", "title", "region", "valid_from", "valid_to", "active", "url"]
    list_filter = ["country", "retailer", "active", "region"]
    list_editable = ["title", "region", "valid_from", "valid_to", "active"]
    search_fields = ["retailer", "title", "url"]
    date_hierarchy = "valid_from"
    actions = ["activate", "deactivate"]

    @admin.action(description="Prikaži izabrane kataloge")
    def activate(self, request, queryset):
        n = queryset.update(active=True)
        self.message_user(request, f"Prikazano: {n}")

    @admin.action(description="Sakrij izabrane kataloge")
    def deactivate(self, request, queryset):
        n = queryset.update(active=False)
        self.message_user(request, f"Sakriveno: {n}")
