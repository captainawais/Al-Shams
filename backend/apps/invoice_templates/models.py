"""
Invoice Designer templates.

One `layout` JSON blob per template holds the ordered section/field
configuration (header, customer info, invoice info, product table, totals,
footer). Keeping it as a single loosely-validated JSON field — rather than a
table per section — is what lets new section types show up later without a
migration.
"""

from __future__ import annotations

from django.db import models

from apps.core.models import BaseModel
from apps.invoice_templates.defaults import default_layout


class PaperSize(models.TextChoices):
    THERMAL_58MM = "58mm", "58mm Thermal"
    THERMAL_80MM = "80mm", "80mm Thermal"
    A4 = "a4", "A4"
    CUSTOM = "custom", "Custom"


class Orientation(models.TextChoices):
    PORTRAIT = "portrait", "Portrait"
    LANDSCAPE = "landscape", "Landscape"


class Direction(models.TextChoices):
    LTR = "ltr", "Left to right"
    RTL = "rtl", "Right to left"


class Theme(models.TextChoices):
    CLASSIC = "classic", "Classic"
    MODERN = "modern", "Modern"
    MINIMAL = "minimal", "Minimal"


class FontFamily(models.TextChoices):
    SANS = "sans", "Sans-serif"
    SERIF = "serif", "Serif"
    MONO = "mono", "Monospace"


class InvoiceTemplate(BaseModel):
    """A saved, fully-customized invoice/receipt design."""

    name = models.CharField(max_length=80)
    base_template = models.CharField(
        max_length=40,
        blank=True,
        help_text="Built-in slug used only to seed defaults on creation; not referenced afterward.",
    )

    paper_size = models.CharField(max_length=10, choices=PaperSize.choices, default=PaperSize.THERMAL_80MM)
    custom_width_mm = models.PositiveIntegerField(null=True, blank=True)
    custom_height_mm = models.PositiveIntegerField(null=True, blank=True)
    orientation = models.CharField(max_length=10, choices=Orientation.choices, default=Orientation.PORTRAIT)
    direction = models.CharField(max_length=3, choices=Direction.choices, default=Direction.LTR)

    font_family = models.CharField(max_length=10, choices=FontFamily.choices, default=FontFamily.SANS)
    base_font_size = models.PositiveSmallIntegerField(default=12)
    line_height = models.DecimalField(max_digits=3, decimal_places=1, default=1.4)
    border_style = models.CharField(max_length=20, default="solid")
    corner_radius = models.PositiveSmallIntegerField(default=0)
    theme = models.CharField(max_length=10, choices=Theme.choices, default=Theme.CLASSIC)
    print_density = models.CharField(max_length=10, default="normal")

    layout = models.JSONField(default=default_layout)

    is_default = models.BooleanField(
        default=False,
        help_text="POS receipts and Sale/Purchase print use this template.",
    )

    class Meta:
        db_table = "invoice_templates_template"
        ordering = ["-is_default", "name"]
        constraints = [
            models.UniqueConstraint(
                fields=["is_default"],
                condition=models.Q(is_default=True, is_active=True),
                name="only_one_default_invoice_template",
            )
        ]

    def __str__(self) -> str:
        return self.name

    def save(self, *args, **kwargs):
        if self.is_default:
            InvoiceTemplate.objects.filter(is_default=True).exclude(pk=self.pk).update(is_default=False)
        super().save(*args, **kwargs)
