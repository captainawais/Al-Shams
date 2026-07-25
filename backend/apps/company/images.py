"""
Logo upload processing — validation warnings + a derived, pre-resized copy.

Every screen that shows the business logo (sidebar, topbar, login, receipts)
should render it with `object-fit: contain` and a centered fallback; that part
is a frontend concern. This module only handles what the backend owns: warn
(never reject) if the upload isn't square/high-res enough to look crisp
everywhere, and produce one small derived size so low-chrome spots don't have
to downscale the full original in the browser.
"""

from __future__ import annotations

from io import BytesIO

from django.core.files.base import ContentFile
from PIL import Image

RECOMMENDED_MIN_DIMENSION = 512
THUMBNAIL_SIZE = (256, 256)


def validate_logo_dimensions(file) -> str | None:
    """Return a human-readable warning if the upload isn't an ideal square
    logo, or None if it already is. Never blocks the upload either way."""
    file.seek(0)
    with Image.open(file) as image:
        width, height = image.size
    file.seek(0)

    if width != height:
        return (
            "For the best appearance, please upload a square logo (1:1 ratio), "
            "preferably 1024x1024 pixels with a transparent background."
        )
    if min(width, height) < RECOMMENDED_MIN_DIMENSION:
        return (
            f"This logo is {width}x{height}px — {RECOMMENDED_MIN_DIMENSION}x"
            f"{RECOMMENDED_MIN_DIMENSION}px or larger will look sharper at every size."
        )
    return None


def build_logo_thumbnail(file, *, name: str) -> ContentFile:
    """
    A small, contained-fit derived copy for low-chrome spots (sidebar icon,
    topbar). Uses `Image.thumbnail()`, which preserves aspect ratio — never
    stretches or crops, matching the "object-fit: contain" rule everywhere else.
    """
    file.seek(0)
    with Image.open(file) as image:
        image = image.convert("RGBA") if image.mode in ("P", "LA") else image
        image.thumbnail(THUMBNAIL_SIZE, Image.LANCZOS)
        buffer = BytesIO()
        image.save(buffer, format="PNG")
    file.seek(0)
    return ContentFile(buffer.getvalue(), name=f"{name}-thumb.png")
