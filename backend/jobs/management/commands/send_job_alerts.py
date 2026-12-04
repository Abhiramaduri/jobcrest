"""
Management command to send due daily/weekly job alert email digests.

Usage:
    python manage.py send_job_alerts
    python manage.py send_job_alerts --force
"""
from django.core.management.base import BaseCommand

from jobs.tasks import send_daily_job_alerts


class Command(BaseCommand):
    help = 'Dispatch saved-search job alert digests to subscribed job seekers.'

    def add_arguments(self, parser):
        parser.add_argument(
            '--force',
            action='store_true',
            help='Ignore last_sent_at cooldown and send alerts for any recent matches.',
        )

    def handle(self, *args, **options):
        sent = send_daily_job_alerts(force=options['force'])
        self.stdout.write(self.style.SUCCESS(f'Sent {sent} job alert digest(s).'))
