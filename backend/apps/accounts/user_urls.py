"""
User-management routes.

Mounted at the API root (not under /auth/) because the frontend's endpoint
registry expects /users/, /roles/, and /permissions/ as top-level resources.
"""

from django.urls import include, path
from rest_framework.routers import DefaultRouter

from apps.accounts import views

router = DefaultRouter()
router.register("users", views.UserViewSet, basename="user")

urlpatterns = [
    path("", include(router.urls)),
    path("roles/", views.roles_view, name="roles"),
    path("permissions/", views.permissions_view, name="permissions"),
]
