"""Infrastructure endpoints (not business API)."""

from django.db import connection
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.request import Request
from rest_framework.response import Response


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
    except Exception:  # noqa: BLE001 - any DB failure means "not ready"
        return Response(
            {"status": "unhealthy", "database": "unreachable"},
            status=status.HTTP_503_SERVICE_UNAVAILABLE,
        )

    return Response({"status": "healthy", "database": "ok"}, status=status.HTTP_200_OK)
