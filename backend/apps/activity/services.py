"""Activity log writer — the one place `ActivityLog` rows are created."""

from __future__ import annotations

import logging

from apps.activity.models import ActivityLog

logger = logging.getLogger(__name__)


def record_activity(
    *,
    user,
    action: str,
    resource: str,
    resource_id: int | str | None = None,
    description: str = "",
    request=None,
) -> None:
    """
    Write one `ActivityLog` row.

    Never raises: a logging failure must not roll back the real transaction
    (a sale/purchase/adjustment) it is describing, so any error here is
    swallowed and logged instead.
    """
    try:
        ip_address = None
        if request is not None:
            ip_address = request.META.get("REMOTE_ADDR")

        ActivityLog.objects.create(
            user=user if (user is not None and getattr(user, "is_authenticated", True)) else None,
            action=action,
            resource=resource,
            resource_id=resource_id,
            description=description,
            ip_address=ip_address,
        )
    except Exception:
        logger.exception("Failed to record activity: %s %s#%s", action, resource, resource_id)
