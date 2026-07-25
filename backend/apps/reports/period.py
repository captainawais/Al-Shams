"""Report period resolution — the single source of truth for date-range boundaries."""

from __future__ import annotations

from datetime import date, timedelta

from django.utils import timezone

PERIODS = ("today", "week", "month", "quarter", "year")


def resolve_period(period: str, today: date | None = None) -> tuple[date, date]:
    """
    Inclusive `(start, end)` date range for a report period keyword.

    `today` defaults to `timezone.localdate()`, not `date.today()`: callers
    filter on DateTimeField columns via `__date` lookups, which Django
    converts to the configured `TIME_ZONE` before comparing — using the OS's
    local date here (which may not match `TIME_ZONE` in every deployment)
    would silently misalign the boundary from what the query actually applies.
    """
    today = today or timezone.localdate()

    if period == "today":
        return today, today
    if period == "week":
        return today - timedelta(days=today.weekday()), today
    if period == "month":
        return today.replace(day=1), today
    if period == "quarter":
        quarter_start_month = ((today.month - 1) // 3) * 3 + 1
        return today.replace(month=quarter_start_month, day=1), today
    if period == "year":
        return today.replace(month=1, day=1), today

    raise ValueError(f"Unknown report period: {period!r}")
