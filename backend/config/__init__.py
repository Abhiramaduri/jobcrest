"""
Package initializer for the config module.

Imports the Celery app instance so that it is available as `config.celery_app`
and is loaded when Django starts.
"""
from .celery import app as celery_app

__all__ = ('celery_app',)
