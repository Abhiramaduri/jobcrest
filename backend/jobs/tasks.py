"""
Celery tasks for the jobs app.

Provides periodic maintenance tasks such as auto-closing expired job
postings and dispatching daily/weekly saved-search job alert digests.
"""
import logging
from datetime import date, timedelta

from celery import shared_task
from django.db.models import Q
from django.utils import timezone

logger = logging.getLogger(__name__)


def match_jobs_for_alert(alert, since=None):
    """Returns published Job queryset matching a JobAlert's saved search filters."""
    from .models import Job

    queryset = Job.objects.filter(status='published').select_related('company', 'category')

    if since is not None:
        queryset = queryset.filter(created_at__gte=since)
    if alert.category_id:
        queryset = queryset.filter(category_id=alert.category_id)
    if alert.job_type:
        queryset = queryset.filter(job_type=alert.job_type)
    if alert.is_remote is not None:
        queryset = queryset.filter(is_remote=alert.is_remote)
    if alert.location:
        queryset = queryset.filter(location__icontains=alert.location)
    if alert.salary_min is not None:
        queryset = queryset.filter(salary_min__gte=alert.salary_min)
    if alert.skills:
        skill_names = [s.strip() for s in alert.skills.split(',') if s.strip()]
        if skill_names:
            queryset = queryset.filter(skill_required__name__in=skill_names).distinct()
    if alert.search:
        queryset = queryset.filter(
            Q(title__icontains=alert.search)
            | Q(description__icontains=alert.search)
            | Q(requirements__icontains=alert.search)
        )

    return queryset.order_by('-created_at')


@shared_task(ignore_result=True)
def send_daily_job_alerts(force=False):
    """
    Sends daily (and due weekly) job alert email digests for active JobAlert records.
    """
    from notifications.emails import send_job_alert_digest_email
    from .models import JobAlert

    now = timezone.now()
    alerts = JobAlert.objects.filter(is_active=True).select_related(
        'jobseeker__user', 'category'
    )
    sent_count = 0

    for alert in alerts:
        if not force and alert.last_sent_at is not None:
            min_interval = timedelta(days=7 if alert.frequency == 'weekly' else 1)
            if now - alert.last_sent_at < min_interval:
                continue

        since = alert.last_sent_at or (now - timedelta(days=7 if alert.frequency == 'weekly' else 1))
        matched = list(match_jobs_for_alert(alert, since=since)[:10])
        if not matched:
            continue

        if send_job_alert_digest_email(alert, matched, fail_silently=True):
            alert.last_sent_at = now
            alert.save(update_fields=['last_sent_at'])
            sent_count += 1

    if sent_count:
        logger.info("send_daily_job_alerts: dispatched %d digest email(s).", sent_count)
    return sent_count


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
