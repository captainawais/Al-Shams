"""
Celery application.

Background work the shopkeeper must never wait for: nightly backups, payment
reminders, and heavy report aggregation.
"""

import os

from celery import Celery

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings.dev")

app = Celery("alshams")

# Read CELERY_* keys straight from Django settings.
app.config_from_object("django.conf:settings", namespace="CELERY")

# Discover tasks.py in every installed app.
app.autodiscover_tasks()


@app.task(bind=True, ignore_result=True)
def debug_task(self) -> None:
    """Smoke test that the worker is wired up correctly."""
    print(f"Celery request: {self.request!r}")
