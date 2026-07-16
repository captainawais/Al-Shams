"""Activity models — notifications and audit logs."""

from django.conf import settings
from django.db import models


class NotificationType(models.TextChoices):
    """Notification types."""

    LOW_STOCK = "low_stock", "Low Stock Alert"
    PAYMENT_DUE = "payment_due", "Payment Due"
    INVENTORY_ALERT = "inventory_alert", "Inventory Alert"
    SYSTEM = "system", "System"


class Notification(models.Model):
    """User notifications — system alerts, reminders, etc."""

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="notifications")
    type = models.CharField(max_length=50, choices=NotificationType.choices)
    title = models.CharField(max_length=200)
    message = models.TextField()
    read = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return self.title


class ActivityLog(models.Model):
    """Activity log — track user actions."""

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True)
    action = models.CharField(max_length=50)  # e.g., "create", "update", "delete"
    resource = models.CharField(max_length=100)  # e.g., "Sale", "Product"
    resource_id = models.IntegerField(null=True, blank=True)
    description = models.TextField()
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.user}: {self.action} {self.resource}"
