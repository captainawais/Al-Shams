"""Invoice Designer serializers."""

from __future__ import annotations

from typing import Any

from rest_framework import serializers

from apps.core.mixins import AuditableModelMixin
from apps.invoice_templates.defaults import build_layout_for_base, preset_style
from apps.invoice_templates.models import InvoiceTemplate

#: Top-level section keys a `layout` blob is expected to carry. Per-field
#: configuration inside each section is intentionally left unvalidated so new
#: fields/sections can appear without a backend change.
KNOWN_LAYOUT_SECTIONS = {"header", "customerInfo", "invoiceInfo", "productTable", "totals", "footer"}


class InvoiceTemplateSerializer(AuditableModelMixin, serializers.ModelSerializer):
    class Meta:
        model = InvoiceTemplate
        fields = (
            "id",
            "name",
            "base_template",
            "paper_size",
            "custom_width_mm",
            "custom_height_mm",
            "orientation",
            "direction",
            "font_family",
            "base_font_size",
            "line_height",
            "border_style",
            "corner_radius",
            "theme",
            "print_density",
            "layout",
            "is_default",
            "is_active",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("id", "created_at", "updated_at")

    def validate_layout(self, value: Any) -> dict:
        if not isinstance(value, dict):
            raise serializers.ValidationError("layout must be a JSON object.")
        unknown = set(value) - KNOWN_LAYOUT_SECTIONS
        if unknown:
            raise serializers.ValidationError(f"Unknown layout section(s): {', '.join(sorted(unknown))}.")
        return value

    def create(self, validated_data: dict) -> InvoiceTemplate:
        # A client creating "from a base template" sends `base_template` and
        # omits `layout`/style fields — seed sensible defaults for those from
        # the preset rather than falling back to the bare-default layout.
        base_template = validated_data.get("base_template")
        if base_template and "layout" not in validated_data:
            validated_data["layout"] = build_layout_for_base(base_template)
        if base_template:
            for field, value in preset_style(base_template).items():
                validated_data.setdefault(field, value)
        return super().create(validated_data)
