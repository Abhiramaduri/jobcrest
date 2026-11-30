"""
Management command to close all published jobs whose application deadline has passed.

Usage:
    python manage.py close_expired_jobs

Can be scheduled via cron, Windows Task Scheduler, or Celery beat.
"""
from django.core.management.base import BaseCommand

from jobs.tasks import auto_close_expired_jobs


class Command(BaseCommand):
    help = 'Close all published jobs whose application_deadline has passed.'

    def handle(self, *args, **options):
        count = auto_close_expired_jobs()
        if count:
            self.stdout.write(self.style.SUCCESS(f'Closed {count} expired job(s).'))
        else:
            self.stdout.write(self.style.SUCCESS('No expired jobs to close.'))
