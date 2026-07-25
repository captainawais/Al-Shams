"""Company settings endpoints."""

from __future__ import annotations

from datetime import UTC, datetime
from pathlib import Path

from django.conf import settings as django_settings
from django.core.management import call_command
from django.http import FileResponse
from rest_framework import status, viewsets
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.parsers import MultiPartParser
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.request import Request
from rest_framework.response import Response

from apps.accounts.constants import Permission
from apps.activity.constants import ACTION_UPDATE
from apps.activity.services import record_activity
from apps.company.models import Company
from apps.company.serializers import CompanySerializer, LogoUploadSerializer, TestEmailSerializer
from apps.core.exceptions import BusinessRuleError
from apps.core.mail import send_test_email
from apps.core.permissions import HasPermission, HasReadWritePermission

BACKUP_DIR = Path(django_settings.BASE_DIR) / "backups"


@api_view(["GET"])
@permission_classes([AllowAny])
def branding(_request: Request) -> Response:
    """
    Public, unauthenticated: the customer's own business name/logo — needed
    on the (pre-login) sign-in screen and in the sidebar for every signed-in
    role, regardless of who has the `settings.view` permission.

    Deliberately minimal: no contact details, tax numbers, or anything else
    that shouldn't be visible before signing in.
    """
    company = Company.get_instance()
    return Response(
        {
            "name": company.name,
            "logo_url": company.logo.url if company.logo else None,
            "logo_thumbnail_url": company.logo_thumbnail.url if company.logo_thumbnail else None,
            "currency": company.currency,
            "locale": company.locale,
            # Formatting preferences only — never a secret, and every screen
            # that renders money (including pre-login) needs these to agree.
            "currency_symbol": company.currency_symbol,
            "currency_position": company.currency_position,
            "decimal_places": company.decimal_places,
            "thousands_separator": company.thousands_separator,
        }
    )


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def receipt_profile(_request: Request) -> Response:
    """
    Everything the POS receipt template needs — any signed-in role can print
    a sale, so this only requires authentication, not `settings.view` (which
    cashiers and sales staff don't hold).
    """
    company = Company.get_instance()
    return Response(
        {
            "name": company.name,
            "logo_url": company.logo.url if (company.logo and company.print_logo) else None,
            "address": company.address,
            "phone": company.phone,
            "tax_number": company.tax_id if company.print_tax_number else None,
            "receipt_header": company.receipt_header,
            "receipt_footer": company.receipt_footer,
            "currency": company.currency,
        }
    )


class CompanyViewSet(viewsets.ViewSet):
    """/settings/company/ — company profile and settings (singleton)."""

    permission_classes = [HasReadWritePermission]
    read_permission = Permission.SETTINGS_VIEW
    write_permission = Permission.SETTINGS_MANAGE

    def list(self, request):
        """Get company settings."""
        company = Company.get_instance()
        serializer = CompanySerializer(company)
        return Response(serializer.data)

    def retrieve(self, request, pk=None):
        """Get company settings (alias for list)."""
        company = Company.get_instance()
        serializer = CompanySerializer(company)
        return Response(serializer.data)

    def update(self, request, pk=None):
        """Update company settings."""
        company = Company.get_instance()
        serializer = CompanySerializer(company, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        record_activity(
            user=request.user, action=ACTION_UPDATE, resource="Company",
            resource_id=company.id, description="Updated company settings", request=request,
        )
        return Response(serializer.data)

    def partial_update(self, request, pk=None):
        """Partial update company settings."""
        return self.update(request, pk)

    @action(detail=False, methods=["post"], parser_classes=[MultiPartParser])
    def logo(self, request):
        """Upload/replace the business logo. Multipart, unlike the JSON settings PATCH."""
        company = Company.get_instance()
        serializer = LogoUploadSerializer(company, data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        response_data = CompanySerializer(company).data
        response_data["warning"] = serializer.warning
        return Response(response_data)

    @action(detail=False, methods=["post"], url_path="email/test")
    def test_email(self, request):
        """Send a test email through whatever SMTP settings are currently saved,
        so the Owner can confirm delivery actually works before relying on it."""
        serializer = TestEmailSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            send_test_email(serializer.validated_data["recipient"])
        except Exception as exc:
            raise BusinessRuleError(
                f"Could not send test email: {exc}", code="email_send_failed"
            ) from exc
        return Response({"status": "sent"})


def _backup_record(path: Path) -> dict:
    stat = path.stat()
    return {
        "id": path.name,
        "created_at": _to_iso(stat.st_mtime),
        "size_bytes": stat.st_size,
        "kind": "manual",
    }


def _to_iso(timestamp: float) -> str:
    return datetime.fromtimestamp(timestamp, tz=UTC).isoformat()


def _list_backup_files() -> list[Path]:
    """Every backup file on disk (SQLite `.sqlite3` copies or PostgreSQL `.dump` archives)."""
    if not BACKUP_DIR.exists():
        return []
    files = list(BACKUP_DIR.glob("*.dump")) + list(BACKUP_DIR.glob("*.sqlite3"))
    return sorted(files, key=lambda p: p.stat().st_mtime, reverse=True)


class BackupView(viewsets.ViewSet):
    """/settings/backups/ — list, trigger, download, and restore database backups."""

    permission_classes = [HasPermission]
    required_permission = Permission.SETTINGS_MANAGE

    def list(self, request):
        """List every backup file on disk, newest first."""
        return Response([_backup_record(f) for f in _list_backup_files()])

    def create(self, request):
        """Trigger a new backup via `manage.py backup_db`."""
        try:
            call_command("backup_db")
        except Exception as exc:  # Surfaced to the admin UI verbatim.
            return Response({"detail": str(exc)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

        files = _list_backup_files()
        if not files:
            return Response(
                {"detail": "Backup command reported success but no file was found."},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )
        return Response(_backup_record(files[0]), status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["get"])
    def download(self, request, pk=None):
        """Download a specific backup file."""
        target = (BACKUP_DIR / pk).resolve()
        if BACKUP_DIR.resolve() not in target.parents or not target.exists():
            return Response({"detail": "Backup not found."}, status=status.HTTP_404_NOT_FOUND)
        return FileResponse(open(target, "rb"), as_attachment=True, filename=target.name)

    @action(detail=True, methods=["post"])
    def restore(self, request, pk=None):
        """Restore the database from a specific backup file."""
        target = (BACKUP_DIR / pk).resolve()
        if BACKUP_DIR.resolve() not in target.parents or not target.exists():
            return Response({"detail": "Backup not found."}, status=status.HTTP_404_NOT_FOUND)

        try:
            call_command("restore_db", str(target), "--yes")
        except Exception as exc:  # Surfaced to the admin UI verbatim.
            return Response({"detail": str(exc)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

        return Response({"status": "restored"})
