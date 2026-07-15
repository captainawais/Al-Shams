"""
Project package.

Importing the Celery app here guarantees `@shared_task` is bound to our app as
soon as Django starts, whether the process is a web worker or a Celery worker.
"""

from .celery import app as celery_app

__all__ = ("celery_app",)
