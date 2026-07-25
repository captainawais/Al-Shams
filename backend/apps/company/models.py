"""Company profile and settings model."""

from django.db import models


class BackupFrequency(models.TextChoices):
    DAILY = "daily", "Daily"
    WEEKLY = "weekly", "Weekly"
    MONTHLY = "monthly", "Monthly"


class CurrencyPosition(models.TextChoices):
    BEFORE = "before", "Before amount"
    AFTER = "after", "After amount"


class Company(models.Model):
    """
    Singleton company profile and settings.

    This is the customer's own business identity — everything here is set by
    the customer via the First-Run Setup Wizard and Company Settings, never
    hardcoded to any particular business. The software product's own identity
    (name, developer, support contact) lives in `apps/core/constants.py`
    instead and is never mixed with this model.
    """

    # Profile
    name = models.CharField(max_length=200)
    business_name = models.CharField(max_length=200, null=True, blank=True)
    business_type = models.CharField(max_length=100, null=True, blank=True)
    registration_no = models.CharField(max_length=50, null=True, blank=True)
    tax_id = models.CharField(max_length=50, null=True, blank=True)
    phone = models.CharField(max_length=20, null=True, blank=True)
    whatsapp = models.CharField(max_length=20, null=True, blank=True)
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
    # Derived, pre-resized copy for small chrome (sidebar, topbar) — generated
    # from `logo` on upload so those spots never load/scale the full original.
    logo_thumbnail = models.ImageField(upload_to="company/thumbnails/", null=True, blank=True)
    receipt_header = models.TextField(null=True, blank=True)
    receipt_footer = models.TextField(null=True, blank=True)

    # Printer settings
    printer_name = models.CharField(max_length=200, null=True, blank=True)
    printer_paper_width = models.IntegerField(default=80, help_text="Width in mm")
    printer_paper_height = models.IntegerField(default=200, help_text="Height in mm")
    auto_print = models.BooleanField(default=True)
    print_logo = models.BooleanField(default=True)
    print_tax_number = models.BooleanField(default=False)
    print_copies = models.PositiveSmallIntegerField(default=1)

    # Preferences
    currency = models.CharField(max_length=3, default="PKR")
    timezone = models.CharField(max_length=50, default="Asia/Karachi")
    locale = models.CharField(max_length=10, default="en-US")

    # Currency formatting overrides — blank `currency_symbol` means "use the
    # ISO-code-driven Intl.NumberFormat default"; setting it opts into these
    # explicit fields instead. Zero behavior change for anyone who never
    # touches this section.
    currency_symbol = models.CharField(max_length=5, blank=True, default="")
    currency_position = models.CharField(
        max_length=6, choices=CurrencyPosition.choices, default=CurrencyPosition.BEFORE
    )
    decimal_places = models.PositiveSmallIntegerField(default=2)
    thousands_separator = models.CharField(max_length=1, blank=True, default=",")

    # Document numbering prefixes — only affect records created after a
    # change; existing invoice/purchase/customer/supplier numbers are never
    # renumbered.
    invoice_prefix = models.CharField(max_length=10, default="INV")
    purchase_prefix = models.CharField(max_length=10, default="PO")
    customer_prefix = models.CharField(max_length=10, default="CUST")
    supplier_prefix = models.CharField(max_length=10, default="SUP")

    # Notification category toggles, keyed by `apps.activity.models.NotificationType`.
    # An absent key means "enabled" — this only gates notification-emitting
    # code paths (none exist yet); it does not silence anything today.
    notification_toggles = models.JSONField(default=dict, blank=True)
    default_tax_rate = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    allow_below_cost = models.BooleanField(default=False)
    enforce_credit_limit = models.BooleanField(default=True)
    warn_negative_stock = models.BooleanField(default=True)
    overdue_after_days = models.PositiveSmallIntegerField(default=30)

    # Pricing configuration — not every business sells at every tier. Retail
    # is always available (it's the fallback price everywhere); wholesale and
    # VIP pricing are opt-in so a retail-only shop is never forced to enter
    # or see prices it doesn't use.
    enable_wholesale_pricing = models.BooleanField(default=True)
    enable_vip_pricing = models.BooleanField(default=False)

    # Outbound email (password reset, OTP, username recovery). Blank host
    # means "use the process default" (console backend in dev/unconfigured
    # desktop installs, whatever `.env` sets in a server deployment) — this
    # lets an Owner plug in their own mailbox/SMTP relay without needing a
    # code change or restart.
    smtp_host = models.CharField(max_length=200, blank=True, default="")
    smtp_port = models.PositiveIntegerField(default=587)
    smtp_username = models.CharField(max_length=200, blank=True, default="")
    smtp_password = models.CharField(max_length=200, blank=True, default="")
    smtp_use_tls = models.BooleanField(default=True)
    smtp_from_email = models.CharField(max_length=200, blank=True, default="")

    # Backup & maintenance
    last_backup = models.DateTimeField(null=True, blank=True)
    auto_backup_enabled = models.BooleanField(default=False)
    backup_frequency = models.CharField(
        max_length=10, choices=BackupFrequency.choices, default=BackupFrequency.DAILY
    )
    backup_retention_count = models.PositiveSmallIntegerField(default=7)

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
        """Get or create the singleton instance — no business name is assumed."""
        instance, _ = cls.objects.get_or_create(pk=1, defaults={"name": ""})
        return instance
