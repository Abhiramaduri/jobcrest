"""
Celery tasks for dispatching notification emails asynchronously.

Each task wraps a synchronous email function from notifications.emails,
allowing emails to be sent in a background worker without blocking
the request/response cycle.
"""
import logging
from celery import shared_task

logger = logging.getLogger(__name__)


@shared_task(bind=True, max_retries=3, default_retry_delay=30, ignore_result=True)
def send_welcome_email_task(self, user_id):
    """Async: sends welcome email after registration verification."""
    from accounts.models import User
    from .emails import send_welcome_email

    try:
        user = User.objects.get(pk=user_id)
        send_welcome_email(user, fail_silently=False)
    except User.DoesNotExist:
        logger.warning("send_welcome_email_task: User %s not found, skipping.", user_id)
    except Exception as exc:
        logger.exception("send_welcome_email_task failed for user %s: %s", user_id, exc)
        raise self.retry(exc=exc)


@shared_task(bind=True, max_retries=3, default_retry_delay=30, ignore_result=True)
def send_application_received_email_task(self, application_id):
    """Async: sends application-received confirmation to applicant and employer."""
    from applications.models import Application
    from .emails import send_application_received_email

    try:
        application = Application.objects.select_related(
            'job__company', 'job__posted_by__user', 'applicant__user'
        ).get(pk=application_id)
        send_application_received_email(application, fail_silently=False)
    except Application.DoesNotExist:
        logger.warning("send_application_received_email_task: Application %s not found.", application_id)
    except Exception as exc:
        logger.exception("send_application_received_email_task failed for app %s: %s", application_id, exc)
        raise self.retry(exc=exc)


@shared_task(bind=True, max_retries=3, default_retry_delay=30, ignore_result=True)
def send_status_update_email_task(self, application_id, old_status, new_status, notes=''):
    """Async: sends status-update email to applicant (or employer on withdrawal)."""
    from applications.models import Application
    from .emails import send_status_update_email

    try:
        application = Application.objects.select_related(
            'job__company', 'job__posted_by__user', 'applicant__user'
        ).get(pk=application_id)
        send_status_update_email(application, old_status, new_status, notes, fail_silently=False)
    except Application.DoesNotExist:
        logger.warning("send_status_update_email_task: Application %s not found.", application_id)
    except Exception as exc:
        logger.exception("send_status_update_email_task failed for app %s: %s", application_id, exc)
        raise self.retry(exc=exc)


@shared_task(bind=True, max_retries=3, default_retry_delay=30, ignore_result=True)
def send_interview_invite_email_task(self, interview_id, rescheduled=False):
    """Async: sends interview invitation with .ics attachment."""
    from applications.models import Interview
    from .emails import send_interview_invite_email

    try:
        interview = Interview.objects.select_related(
            'application__job__company', 'application__job__posted_by__user', 'application__applicant__user'
        ).get(pk=interview_id)
        send_interview_invite_email(interview, rescheduled=rescheduled, fail_silently=False)
    except Interview.DoesNotExist:
        logger.warning("send_interview_invite_email_task: Interview %s not found.", interview_id)
    except Exception as exc:
        logger.exception("send_interview_invite_email_task failed for interview %s: %s", interview_id, exc)
        raise self.retry(exc=exc)
