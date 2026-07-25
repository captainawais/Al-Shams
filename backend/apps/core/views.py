"""Infrastructure endpoints (not business API)."""

import os

import django
from django.db import connection
from django.db.migrations.executor import MigrationExecutor
from django.http import HttpResponse
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.parsers import MultiPartParser
from rest_framework.permissions import AllowAny
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.constants import Permission
from apps.core.constants import DEVELOPED_BY, POWERED_BY, PRODUCT_NAME, SUPPORT_EMAILS
from apps.core.permissions import HasPermission


@api_view(["GET"])
@permission_classes([AllowAny])
def about_software(_request: Request) -> Response:
    """
    The software product's own identity, for About Software / Help / Contact
    Support only. Never used for the customer's own business branding, which
    lives on the Company model instead.
    """
    return Response(
        {
            "product_name": PRODUCT_NAME,
            "developed_by": DEVELOPED_BY,
            "powered_by": POWERED_BY,
            "support_emails": SUPPORT_EMAILS,
        }
    )


@api_view(["GET"])
@permission_classes([AllowAny])
def health_check(_request: Request) -> Response:
    """
    Liveness/readiness probe for Docker, Nginx, and uptime monitoring.

    Verifies the database is actually reachable rather than only that the WSGI
    process is up — a container that cannot reach PostgreSQL is not healthy and
    should not receive traffic.
    """
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT 1")
            cursor.fetchone()
    except Exception:
        return Response(
            {"status": "unhealthy", "database": "unreachable"},
            status=status.HTTP_503_SERVICE_UNAVAILABLE,
        )

    return Response({"status": "healthy", "database": "ok"}, status=status.HTTP_200_OK)


class DatabaseInfoView(APIView):
    """
    Read-only database diagnostics for Settings → About — engine, on-disk size
    (sqlite only; not meaningful for a networked Postgres server), and whether
    any migrations are unapplied. Distinct from the public `about_software`
    endpoint, which is the *product's* identity, not deployment diagnostics.
    """

    permission_classes = [HasPermission]
    required_permission = Permission.SETTINGS_MANAGE

    def get(self, request: Request) -> Response:
        db_settings = connection.settings_dict
        engine = db_settings["ENGINE"].rsplit(".", 1)[-1]

        size_bytes = None
        if engine == "sqlite3":
            db_path = db_settings.get("NAME")
            if db_path and db_path != ":memory:" and os.path.exists(db_path):
                size_bytes = os.path.getsize(db_path)

        executor = MigrationExecutor(connection)
        plan = executor.migration_plan(executor.loader.graph.leaf_nodes())

        return Response({
            "engine": engine,
            "size_bytes": size_bytes,
            "django_version": django.get_version(),
            "migrations_up_to_date": len(plan) == 0,
            "pending_migrations": len(plan),
        })


class DataExportView(APIView):
    """
    GET /settings/data/export/ — the whole catalog and party list as one
    Excel workbook (Products, Categories, Brands, Customers, Suppliers, and a
    read-only Inventory snapshot), for backing up or moving to another install.
    """

    permission_classes = [HasPermission]
    required_permission = Permission.SETTINGS_MANAGE

    def get(self, request: Request) -> HttpResponse:
        from apps.core.data_transfer import export_all_data

        content = export_all_data()
        response = HttpResponse(
            content,
            content_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        )
        response["Content-Disposition"] = 'attachment; filename="smart-pos-data-export.xlsx"'
        return response


class DataImportView(APIView):
    """
    POST /settings/data/import/{entity}/ — bulk-import products or customers
    from a .csv/.xlsx file matching the export's own column headers. Every
    row goes through the same serializer (and therefore the same validation)
    a real create-one-record API call would use.
    """

    permission_classes = [HasPermission]
    required_permission = Permission.SETTINGS_MANAGE
    parser_classes = [MultiPartParser]

    def post(self, request: Request, entity: str) -> Response:
        from apps.core.data_transfer import import_customers, import_products, parse_uploaded_spreadsheet

        importers = {"products": import_products, "customers": import_customers}
        importer = importers.get(entity)
        if importer is None:
            return Response(
                {"detail": f"Unknown import entity '{entity}'.", "code": "unknown_entity"},
                status=status.HTTP_404_NOT_FOUND,
            )

        upload = request.FILES.get("file")
        if not upload:
            return Response(
                {"detail": "A file is required.", "code": "missing_file"},
                status=status.HTTP_400_BAD_REQUEST,
            )

        rows = parse_uploaded_spreadsheet(upload)
        result = importer(rows, request=request)
        return Response(
            {
                "created": result.created,
                "total": result.total,
                # Built by hand rather than `dataclasses.asdict()` — that recurses
                # into `errors` (a DRF `ReturnDict`/`ErrorDetail` structure) and
                # tries to reconstruct it as a plain dict, which breaks on
                # `ReturnDict`'s required `serializer` constructor argument.
                "errors": [{"row": e.row, "errors": e.errors} for e in result.errors],
            }
        )
