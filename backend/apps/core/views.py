"""Infrastructure endpoints (not business API)."""

from django.db import connection
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.request import Request
from rest_framework.response import Response

from apps.core.constants import DEVELOPED_BY, POWERED_BY, PRODUCT_NAME, SUPPORT_EMAILS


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
