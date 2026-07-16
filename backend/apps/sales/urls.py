"""Sales routes — paths match the frontend's endpoint registry."""

from django.urls import include, path
from rest_framework.routers import DefaultRouter

from apps.sales import views

router = DefaultRouter()
router.register("sales/orders", views.SaleViewSet, basename="sale")
router.register("sales/returns", views.SalesReturnViewSet, basename="sale-return")
router.register("sales/pos", views.PosCheckoutView, basename="pos-checkout")

urlpatterns = [path("", include(router.urls))]
