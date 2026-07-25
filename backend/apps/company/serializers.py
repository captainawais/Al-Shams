"""
Company settings serializer.

The frontend's Settings page (built before this backend endpoint existed)
expects a single document shaped like:

    {company: {...}, printer: {...}, preferences: {...}, backup: {...}}

and PATCHes back whichever section changed, always with every field in that
section populated (see `CompanySettingsTab.tsx` etc. — each tab spreads the
existing section and overrides only its own fields). This serializer is a
plain Serializer, not a ModelSerializer, because the wire shape is nested
while the underlying `Company` model is flat — DRF's nested-writable-serializer
machinery is more trouble than it's worth for a single singleton row.
"""

from __future__ import annotations

from rest_framework import serializers

from apps.company.models import Company

_PAPER_WIDTH_TO_ENUM = {58: "58mm", 80: "80mm"}
_ENUM_TO_PAPER_WIDTH = {"58mm": 58, "80mm": 80, "a4": 210}


def _width_to_enum(width: int) -> str:
    return _PAPER_WIDTH_TO_ENUM.get(width, "a4")


class CompanySerializer(serializers.Serializer):
    """Reads/writes the full {company, printer, preferences, backup} document."""

    def to_representation(self, instance: Company) -> dict:
        return {
            "company": {
                "name": instance.name,
                "legal_name": instance.business_name,
                "business_type": instance.business_type,
                "tax_number": instance.tax_id,
                "phone": instance.phone,
                "whatsapp": instance.whatsapp,
                "email": instance.email,
                "address": instance.address,
                "city": instance.city,
                "logo_url": instance.logo.url if instance.logo else None,
                "logo_thumbnail_url": instance.logo_thumbnail.url if instance.logo_thumbnail else None,
                "receipt_header": instance.receipt_header,
                "receipt_footer": instance.receipt_footer,
                "currency": instance.currency,
                "locale": instance.locale,
                "currency_symbol": instance.currency_symbol,
                "currency_position": instance.currency_position,
                "decimal_places": instance.decimal_places,
                "thousands_separator": instance.thousands_separator,
            },
            "printer": {
                "receipt_width": _width_to_enum(instance.printer_paper_width),
                "auto_print": instance.auto_print,
                "print_logo": instance.print_logo,
                "print_tax_number": instance.print_tax_number,
                "copies": instance.print_copies,
            },
            "preferences": {
                "default_tax_rate": instance.default_tax_rate,
                "allow_below_cost": instance.allow_below_cost,
                "enforce_credit_limit": instance.enforce_credit_limit,
                "warn_negative_stock": instance.warn_negative_stock,
                "overdue_after_days": instance.overdue_after_days,
            },
            "backup": {
                "auto_backup_enabled": instance.auto_backup_enabled,
                "frequency": instance.backup_frequency,
                "retention_count": instance.backup_retention_count,
                "last_backup_at": instance.last_backup,
            },
            "pricing": {
                "enable_wholesale_pricing": instance.enable_wholesale_pricing,
                "enable_vip_pricing": instance.enable_vip_pricing,
            },
            "numbering": {
                "invoice_prefix": instance.invoice_prefix,
                "purchase_prefix": instance.purchase_prefix,
                "customer_prefix": instance.customer_prefix,
                "supplier_prefix": instance.supplier_prefix,
            },
            "notifications": {
                "toggles": instance.notification_toggles,
            },
            "email": {
                "smtp_host": instance.smtp_host,
                "smtp_port": instance.smtp_port,
                "smtp_username": instance.smtp_username,
                # Password is write-only — never echoed back. A blank string
                # here just means "unchanged"; the frontend never displays it.
                "smtp_password_set": bool(instance.smtp_password),
                "smtp_use_tls": instance.smtp_use_tls,
                "smtp_from_email": instance.smtp_from_email,
            },
        }

    def update(self, instance: Company, validated_data: dict) -> Company:
        data = self.initial_data
        company = data.get("company")
        printer = data.get("printer")
        preferences = data.get("preferences")
        backup = data.get("backup")
        pricing = data.get("pricing")
        numbering = data.get("numbering")
        notifications = data.get("notifications")

        if company:
            instance.name = company.get("name", instance.name)
            instance.business_name = company.get("legal_name", instance.business_name)
            instance.business_type = company.get("business_type", instance.business_type)
            instance.tax_id = company.get("tax_number", instance.tax_id)
            instance.phone = company.get("phone", instance.phone)
            instance.whatsapp = company.get("whatsapp", instance.whatsapp)
            instance.email = company.get("email", instance.email)
            instance.address = company.get("address", instance.address)
            instance.city = company.get("city", instance.city)
            instance.receipt_header = company.get("receipt_header", instance.receipt_header)
            instance.receipt_footer = company.get("receipt_footer", instance.receipt_footer)
            instance.currency = company.get("currency", instance.currency)
            instance.locale = company.get("locale", instance.locale)
            instance.currency_symbol = company.get("currency_symbol", instance.currency_symbol)
            instance.currency_position = company.get("currency_position", instance.currency_position)
            instance.decimal_places = company.get("decimal_places", instance.decimal_places)
            instance.thousands_separator = company.get(
                "thousands_separator", instance.thousands_separator
            )

        if printer:
            if "receipt_width" in printer:
                instance.printer_paper_width = _ENUM_TO_PAPER_WIDTH.get(
                    printer["receipt_width"], instance.printer_paper_width
                )
            instance.auto_print = printer.get("auto_print", instance.auto_print)
            instance.print_logo = printer.get("print_logo", instance.print_logo)
            instance.print_tax_number = printer.get("print_tax_number", instance.print_tax_number)
            instance.print_copies = printer.get("copies", instance.print_copies)

        if preferences:
            instance.default_tax_rate = preferences.get("default_tax_rate", instance.default_tax_rate)
            instance.allow_below_cost = preferences.get("allow_below_cost", instance.allow_below_cost)
            instance.enforce_credit_limit = preferences.get(
                "enforce_credit_limit", instance.enforce_credit_limit
            )
            instance.warn_negative_stock = preferences.get(
                "warn_negative_stock", instance.warn_negative_stock
            )
            instance.overdue_after_days = preferences.get(
                "overdue_after_days", instance.overdue_after_days
            )

        if backup:
            instance.auto_backup_enabled = backup.get("auto_backup_enabled", instance.auto_backup_enabled)
            instance.backup_frequency = backup.get("frequency", instance.backup_frequency)
            instance.backup_retention_count = backup.get(
                "retention_count", instance.backup_retention_count
            )

        if pricing:
            instance.enable_wholesale_pricing = pricing.get(
                "enable_wholesale_pricing", instance.enable_wholesale_pricing
            )
            instance.enable_vip_pricing = pricing.get(
                "enable_vip_pricing", instance.enable_vip_pricing
            )

        if numbering:
            instance.invoice_prefix = numbering.get("invoice_prefix", instance.invoice_prefix)
            instance.purchase_prefix = numbering.get("purchase_prefix", instance.purchase_prefix)
            instance.customer_prefix = numbering.get("customer_prefix", instance.customer_prefix)
            instance.supplier_prefix = numbering.get("supplier_prefix", instance.supplier_prefix)

        if notifications and "toggles" in notifications:
            instance.notification_toggles = notifications["toggles"]

        email = data.get("email")
        if email:
            instance.smtp_host = email.get("smtp_host", instance.smtp_host)
            instance.smtp_port = email.get("smtp_port", instance.smtp_port)
            instance.smtp_username = email.get("smtp_username", instance.smtp_username)
            # Only overwrite the password if a non-blank one was actually sent —
            # this is how the frontend can PATCH other email fields without
            # having to re-enter (or re-transmit) a password it never sees back.
            if email.get("smtp_password"):
                instance.smtp_password = email["smtp_password"]
            instance.smtp_use_tls = email.get("smtp_use_tls", instance.smtp_use_tls)
            instance.smtp_from_email = email.get("smtp_from_email", instance.smtp_from_email)

        instance.save()
        return instance


class TestEmailSerializer(serializers.Serializer):
    """Write-only payload for /settings/email/test/."""

    recipient = serializers.EmailField()


class LogoUploadSerializer(serializers.Serializer):
    """
    A dedicated endpoint for logo upload — multipart, unlike the JSON settings
    PATCH. Never rejects an upload for being non-square/low-res — `warning`
    on the response just suggests a better one — and always (re)generates the
    small derived thumbnail alongside the original.
    """

    logo = serializers.ImageField()

    def update(self, instance: Company, validated_data: dict) -> Company:
        from apps.company.images import build_logo_thumbnail, validate_logo_dimensions

        logo_file = validated_data["logo"]
        self.warning = validate_logo_dimensions(logo_file)

        instance.logo = logo_file
        instance.logo_thumbnail = build_logo_thumbnail(logo_file, name=logo_file.name)
        instance.save(update_fields=["logo", "logo_thumbnail"])
        return instance
