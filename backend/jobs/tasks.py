"""
Celery tasks for the jobs app.

Provides periodic maintenance tasks such as auto-closing expired job
postings whose application_deadline has passed.
"""
import logging
from datetime import date

from celery import shared_task

logger = logging.getLogger(__name__)


@shared_task(ignore_result=True)
def auto_close_expired_jobs():
    """
    Closes all published jobs whose application_deadline has passed.

    Should be run periodically (e.g., daily via cron, Celery beat, or
    the `close_expired_jobs` management command).
    """
    from .models import Job

    today = date.today()
    expired_qs = Job.objects.filter(
        status='published',
        application_deadline__lt=today,
    )
    count = expired_qs.update(status='closed')
    if count:
        logger.info("auto_close_expired_jobs: closed %d expired job(s).", count)
    return count
