from django.contrib import admin

from .models import Category, Chain, Country, CurrentPrice, ImportRun, PriceSnapshot, Product


@admin.register(Country)
class CountryAdmin(admin.ModelAdmin):
    list_display = ["code", "name", "currency", "locale"]


@admin.register(Chain)
class ChainAdmin(admin.ModelAdmin):
    list_display = ["name", "slug", "country", "active", "source_ref"]
    list_filter = ["country", "active"]
    list_editable = ["active"]
    search_fields = ["name", "slug"]


@admin.register(Category)
class CategoryAdmin(admin.ModelAdmin):
    list_display = ["code", "name", "country"]
    list_filter = ["country"]


class CurrentPriceInline(admin.TabularInline):
    model = CurrentPrice
    extra = 0
    fields = ["chain", "regular", "sale", "sale_until", "effective", "price_date"]
    readonly_fields = fields
    can_delete = False


@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    list_display = ["name", "barcode", "brand", "category", "chain_count", "min_price", "max_price", "on_sale"]
    list_filter = ["country", "on_sale", "category"]
    search_fields = ["barcode", "search_text"]
    inlines = [CurrentPriceInline]
    readonly_fields = ["search_text", "chain_count", "min_price", "max_price", "on_sale", "updated_at"]


@admin.register(PriceSnapshot)
class PriceSnapshotAdmin(admin.ModelAdmin):
    list_display = ["product", "chain", "date", "regular", "sale"]
    list_filter = ["chain__country", "chain", "date"]
    search_fields = ["product__barcode"]
    raw_id_fields = ["product"]


@admin.register(ImportRun)
class ImportRunAdmin(admin.ModelAdmin):
    list_display = ["started_at", "country", "status", "rows", "products", "snapshots_added", "failed_chains"]
    list_filter = ["country", "status"]
    readonly_fields = [f.name for f in ImportRun._meta.fields]
