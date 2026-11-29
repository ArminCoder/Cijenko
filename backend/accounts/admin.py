from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin

from .models import LoginCode, PushDevice, User


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    ordering = ["-date_joined"]
    list_display = ["email", "plan", "premium_until", "date_joined", "last_login", "is_staff"]
    search_fields = ["email"]
    filter_horizontal = ["favourite_chains", "groups", "user_permissions"]
    fieldsets = (
        (None, {"fields": ("email", "password")}),
        ("Cijenko", {"fields": ("premium_until", "favourite_chains", "google_sub")}),
        ("Permissions", {"fields": ("is_active", "is_staff", "is_superuser", "groups", "user_permissions")}),
        ("Dates", {"fields": ("last_login", "date_joined")}),
    )
    add_fieldsets = ((None, {"classes": ("wide",), "fields": ("email", "password1", "password2")}),)

    @admin.display(description="plan")
    def plan(self, obj):
        return obj.plan


@admin.register(LoginCode)
class LoginCodeAdmin(admin.ModelAdmin):
    list_display = ["email", "created_at", "expires_at", "attempts", "used"]
    readonly_fields = ["email", "code_hash", "created_at", "expires_at", "attempts", "used"]


@admin.register(PushDevice)
class PushDeviceAdmin(admin.ModelAdmin):
    list_display = ["user", "platform", "token", "updated_at"]
    search_fields = ["user__email", "token"]
    readonly_fields = ["created_at", "updated_at"]
