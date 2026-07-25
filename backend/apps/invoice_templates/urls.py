"""Invoice Designer routes."""

from django.urls import include, path
from rest_framework.routers import DefaultRouter

from apps.invoice_templates import views

router = DefaultRouter()
router.register("invoice-templates", views.InvoiceTemplateViewSet, basename="invoice-template")

urlpatterns = [path("", include(router.urls))]
