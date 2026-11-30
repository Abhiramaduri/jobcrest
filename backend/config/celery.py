"""
Celery application configuration for JobCrest.

Initializes the Celery app with Django settings, auto-discovers tasks
from all installed apps, and configures the Redis broker and result backend.
"""
import os
from celery import Celery
from celery.schedules import crontab

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')

app = Celery('jobcrest')

# Load Celery settings from Django settings prefixed with CELERY_
app.config_from_object('django.conf:settings', namespace='CELERY')

# Auto-discover tasks.py in each installed app
app.autodiscover_tasks()

# Periodic beat schedule (runs daily at 00:05 UTC when Celery beat is active)
app.conf.beat_schedule = {
    'auto-close-expired-jobs-daily': {
        'task': 'jobs.tasks.auto_close_expired_jobs',
        'schedule': crontab(hour=0, minute=5),
    },
}


@app.task(bind=True, ignore_result=True)
def debug_task(self):
    """Diagnostic task for verifying Celery worker connectivity."""
    print(f'Request: {self.request!r}')
