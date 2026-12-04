"""
Management command to seed sample companies, jobs, candidates, and applications.

Usage:
    python manage.py seed_data
    python manage.py seed_data --dataset indian
    python manage.py seed_data --dataset extended
"""
from django.core.management.base import BaseCommand
from django.test import override_settings

from scripts.seed_indian_data import seed as seed_indian
from scripts.seed_more_dummy_data import run_seed as seed_extended


class Command(BaseCommand):
    help = 'Seed JobCrest database with Indian tech ecosystem sample data.'

    def add_arguments(self, parser):
        parser.add_argument(
            '--dataset',
            choices=('indian', 'extended', 'all'),
            default='all',
            help='Which sample dataset to seed (default: all).',
        )

    def handle(self, *args, **options):
        dataset = options['dataset']
        # Avoid attempting outbound SMTP connections while creating sample history/interview rows
        with override_settings(EMAIL_BACKEND='django.core.mail.backends.locmem.EmailBackend'):
            if dataset in ('indian', 'all'):
                self.stdout.write('Seeding initial Indian tech companies and jobs...')
                seed_indian()
            if dataset in ('extended', 'all'):
                self.stdout.write('Seeding extended dummy dataset...')
                seed_extended()
        self.stdout.write(self.style.SUCCESS(f'Completed seeding dataset: {dataset}'))
