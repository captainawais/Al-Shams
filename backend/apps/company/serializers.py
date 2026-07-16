"""Company serializers."""

from __future__ import annotations

from rest_framework import serializers

from apps.company.models import Company


class CompanySerializer(serializers.ModelSerializer):
    """Company profile and settings."""

    logo_url = serializers.SerializerMethodField()

    class Meta:
        model = Company
        fields = (
            "id", "name", "business_name", "registration_no", "tax_id",
            "phone", "email", "website", "address", "city", "state", "postal_code", "country",
            "logo", "logo_url",
            "printer_name", "printer_paper_width", "printer_paper_height",
            "currency", "timezone", "locale",
            "last_backup",
        )
        read_only_fields = ("id", "last_backup")

    def get_logo_url(self, obj: Company) -> str | None:
        if obj.logo:
            return obj.logo.url
        return None
