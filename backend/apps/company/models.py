"""Company profile and settings model."""

from django.db import models


class Company(models.Model):
    """Singleton company profile and settings."""

    # Profile
    name = models.CharField(max_length=200)
    business_name = models.CharField(max_length=200, null=True, blank=True)
    registration_no = models.CharField(max_length=50, null=True, blank=True)
    tax_id = models.CharField(max_length=50, null=True, blank=True)
    phone = models.CharField(max_length=20, null=True, blank=True)
    email = models.EmailField(null=True, blank=True)
    website = models.URLField(null=True, blank=True)

    # Address
    address = models.TextField(null=True, blank=True)
    city = models.CharField(max_length=100, null=True, blank=True)
    state = models.CharField(max_length=100, null=True, blank=True)
    postal_code = models.CharField(max_length=20, null=True, blank=True)
    country = models.CharField(max_length=100, default="Pakistan")

    # Logo & branding
    logo = models.ImageField(upload_to="company/", null=True, blank=True)

    # Printer settings
    printer_name = models.CharField(max_length=200, null=True, blank=True)
    printer_paper_width = models.IntegerField(default=80, help_text="Width in mm")
    printer_paper_height = models.IntegerField(default=200, help_text="Height in mm")

    # Preferences
    currency = models.CharField(max_length=3, default="PKR")
    timezone = models.CharField(max_length=50, default="Asia/Karachi")
    locale = models.CharField(max_length=10, default="en-US")

    # Backup & maintenance
    last_backup = models.DateTimeField(null=True, blank=True)

    class Meta:
        verbose_name = "Company"
        verbose_name_plural = "Company"

    def __str__(self):
        return self.name or "Company Settings"

    def save(self, *args, **kwargs):
        # Enforce singleton
        self.pk = 1
        super().save(*args, **kwargs)

    def delete(self, *args, **kwargs):
        # Prevent deletion
        pass

    @classmethod
    def get_instance(cls):
        """Get or create the singleton instance."""
        instance, _ = cls.objects.get_or_create(pk=1, defaults={"name": "Al Shams Traders"})
        return instance
