from django.contrib import admin

from .models import PriceAlert


@admin.register(PriceAlert)
class PriceAlertAdmin(admin.ModelAdmin):
    list_display = ["user", "product", "target_price", "baseline_price", "last_notified_price", "last_notified_at", "active"]
    list_filter = ["active"]
    search_fields = ["user__email", "product__barcode"]
    raw_id_fields = ["user", "product"]
