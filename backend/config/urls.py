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

from apps.core.views import DatabaseInfoView, DataExportView, DataImportView, about_software, health_check

api_v1 = [
    path("auth/", include("apps.accounts.urls")),
    path("", include("apps.accounts.user_urls")),
    path("", include("apps.catalog.urls")),
    path("", include("apps.inventory.urls")),
    path("", include("apps.parties.urls")),
    path("", include("apps.sales.urls")),
    path("", include("apps.purchases.urls")),
    path("", include("apps.accounting.urls")),
    path("", include("apps.reports.urls")),
    path("", include("apps.dashboard.urls")),
    path("", include("apps.company.urls")),
    path("", include("apps.activity.urls")),
    path("", include("apps.setup.urls")),
    path("", include("apps.invoice_templates.urls")),
    path("about/", about_software, name="about-software"),
    path("settings/database-info/", DatabaseInfoView.as_view(), name="database-info"),
    path("settings/data/export/", DataExportView.as_view(), name="data-export"),
    path("settings/data/import/<str:entity>/", DataImportView.as_view(), name="data-import"),
]

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/v1/", include((api_v1, "api"), namespace="v1")),
    # Unauthenticated liveness probe for Docker/Nginx health checks.
    path("health/", health_check, name="health-check"),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
