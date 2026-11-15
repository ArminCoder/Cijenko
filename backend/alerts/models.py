from django.conf import settings
from django.db import models

from catalog.models import Product


class PriceAlert(models.Model):
    """'Tell me when it gets cheaper.' Without a target, any drop below the price at signup counts."""

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="alerts")
    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name="alerts")
    target_price = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    # the lowest price when the alert was set
    baseline_price = models.DecimalField(max_digits=10, decimal_places=2)
    last_notified_price = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    last_notified_at = models.DateTimeField(null=True, blank=True)
    active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [models.UniqueConstraint(fields=["user", "product"], name="uniq_alert_user_product")]

    def __str__(self) -> str:
        return f"{self.user_id} -> {self.product_id}"

    def should_notify(self, price) -> bool:
        """True when today's lowest price is news for this user."""
        if price is None:
            return False
        if self.last_notified_price is not None and price >= self.last_notified_price:
            return False  # already told them about this price or a lower one
        if self.target_price is not None:
            return price <= self.target_price
        return price < self.baseline_price
