"""Invoice Designer endpoints."""

from __future__ import annotations

from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.request import Request
from rest_framework.response import Response

from apps.accounts.constants import Permission
from apps.core.permissions import HasReadWritePermission
from apps.invoice_templates.defaults import BASE_TEMPLATES
from apps.invoice_templates.models import InvoiceTemplate
from apps.invoice_templates.serializers import InvoiceTemplateSerializer


class InvoiceTemplateViewSet(viewsets.ModelViewSet):
    """/invoice-templates/ — saved invoice/receipt designs."""

    serializer_class = InvoiceTemplateSerializer
    permission_classes = [HasReadWritePermission]
    read_permission = Permission.SETTINGS_VIEW
    write_permission = Permission.SETTINGS_MANAGE

    search_fields = ["name"]
    ordering_fields = ["name", "created_at"]
    ordering = ["-is_default", "name"]

    def get_queryset(self):
        return InvoiceTemplate.objects.all()

    def get_permissions(self):
        # Any signed-in role prints a receipt/invoice — that must not require
        # `settings.view`, which cashiers and sales staff don't hold.
        if self.action == "default_template":
            return [IsAuthenticated()]
        return super().get_permissions()

    @action(detail=False, methods=["get"], url_path="base-templates")
    def base_templates(self, request: Request) -> Response:
        """The ~20 built-in starting points, for the "new from template" picker."""
        return Response(
            [
                {
                    "slug": slug,
                    "label": preset["label"],
                    "paper_size": preset["paper_size"],
                    "direction": preset["direction"],
                    "theme": preset["theme"],
                }
                for slug, preset in BASE_TEMPLATES.items()
            ]
        )

    @action(detail=True, methods=["post"], url_path="set-default")
    def set_default(self, request: Request, pk: str | None = None) -> Response:
        template = self.get_object()
        template.is_default = True
        template.save(update_fields=["is_default", "updated_at"])
        return Response(InvoiceTemplateSerializer(template).data)

    @action(detail=False, methods=["get"], url_path="default")
    def default_template(self, request: Request) -> Response:
        """The template POS receipts and Sale/Purchase print use, or null if none is set."""
        template = InvoiceTemplate.objects.filter(is_default=True).first()
        if not template:
            return Response(None)
        return Response(InvoiceTemplateSerializer(template).data)
