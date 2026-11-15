from django.contrib import admin

from .models import ListItem, ShoppingList


class ItemInline(admin.TabularInline):
    model = ListItem
    raw_id_fields = ["product"]
    extra = 0


@admin.register(ShoppingList)
class ShoppingListAdmin(admin.ModelAdmin):
    list_display = ["name", "user", "updated_at"]
    search_fields = ["user__email", "name"]
    inlines = [ItemInline]
