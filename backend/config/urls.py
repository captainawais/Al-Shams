"""
Root URL configuration.

Every business endpoint lives under /api/v1/ so the API can be versioned without
disturbing the admin or static routes. The frontend's `endpoints.ts` registry
mirrors these paths exactly.
"""

from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path

from apps.core.views import health_check

api_v1 = [
    path("auth/", include("apps.accounts.urls")),
    path("", include("apps.accounts.user_urls")),
    path("", include("apps.catalog.urls")),
    path("", include("apps.inventory.urls")),
    # Mounted as each domain lands: parties, sales, purchases, accounting,
    # reports, notifications, company.
]

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/v1/", include((api_v1, "api"), namespace="v1")),
    # Unauthenticated liveness probe for Docker/Nginx health checks.
    path("health/", health_check, name="health-check"),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
