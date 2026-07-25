"""First-run setup wizard endpoints — unauthenticated by design, since no
admin account exists yet on a fresh install."""

from __future__ import annotations

from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import User
from apps.setup.serializers import SetupInitializeSerializer, SetupRequestOtpSerializer


class SetupStatusView(APIView):
    """GET /setup/status/ — has this install already been initialized?"""

    permission_classes = [AllowAny]

    def get(self, request):
        return Response({"is_configured": User.objects.exists()})


class SetupRequestOtpView(APIView):
    """
    POST /setup/request-otp/ — email a verification code for the Owner's
    address before first-run activation completes.

    Same one-time guard as `SetupInitializeView`: refuses once the
    installation is already configured, so this can't be replayed against a
    live install.
    """

    permission_classes = [AllowAny]

    def post(self, request):
        if User.objects.exists():
            return Response(
                {"detail": "This installation has already been configured."},
                status=status.HTTP_409_CONFLICT,
            )

        serializer = SetupRequestOtpSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response({"status": "sent"})


class SetupInitializeView(APIView):
    """
    POST /setup/initialize/ — one-time first-run wizard submission.

    Refuses outright once any user exists, so this can never be replayed to
    reset an already-configured install.
    """

    permission_classes = [AllowAny]

    def post(self, request):
        if User.objects.exists():
            return Response(
                {"detail": "This installation has already been configured."},
                status=status.HTTP_409_CONFLICT,
            )

        serializer = SetupInitializeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response({"status": "initialized"}, status=status.HTTP_201_CREATED)
