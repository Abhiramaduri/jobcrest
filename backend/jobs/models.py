from django.db import models
from django.utils.text import slugify
from companies.models import Company, EmployerProfile
from accounts.models import Skill, User
import uuid


class JobCategory(models.Model):
    uuid = models.UUIDField(default=uuid.uuid4, unique=True, editable=False, db_index=True)
    name = models.CharField(max_length=255)
    slug = models.SlugField(unique=True, blank=True)

    def save(self, *args, **kwargs):
        if not self.slug:
            self.slug = slugify(self.name)
        super().save(*args, **kwargs)

    def __str__(self):
        return self.name


class Job(models.Model):
    uuid = models.UUIDField(default=uuid.uuid4, unique=True, editable=False, db_index=True)
    JOB_TYPE_CHOICE = (
        ('full-time', 'Full Time'),
        ('part-time', 'Part Time'),
        ('internship', 'Internship'),
        ('contract', 'Contract'),
        ('remote', 'Remote'),
    )
    STATUS_CHOICE = (
        ('draft', 'Draft'),
        ('published', 'Published'),
        ('closed', 'Closed'),
        ('expired', 'Expired'),
    )

    title = models.CharField(max_length=255)
    slug = models.SlugField(unique=True, blank=True)
    company = models.ForeignKey(Company, on_delete=models.CASCADE, related_name='jobs')
    posted_by = models.ForeignKey(EmployerProfile, on_delete=models.SET_NULL, null=True, blank=True, related_name='posted_jobs')
    category = models.ForeignKey(JobCategory, on_delete=models.SET_NULL, null=True, blank=True, related_name='jobs')
    description = models.TextField()
    responsibilities = models.TextField()
    requirements = models.TextField(blank=True)
    job_type = models.CharField(max_length=20, choices=JOB_TYPE_CHOICE)
    experience_min = models.PositiveBigIntegerField(default=0)
    experience_max = models.PositiveBigIntegerField(null=True, blank=True)
    salary_min = models.DecimalField(max_digits=12, decimal_places=2, blank=True, null=True)
    salary_max = models.DecimalField(max_digits=12, decimal_places=2, blank=True, null=True)
    salary_currency = models.CharField(max_length=10, default='INR')
    location = models.CharField(max_length=255, blank=True, db_index=True)
    is_remote = models.BooleanField(default=False)
    skill_required = models.ManyToManyField(Skill, blank=True, related_name='jobs')
    vacancies = models.PositiveIntegerField(default=1)
    status = models.CharField(max_length=20, choices=STATUS_CHOICE, default='draft', db_index=True)
    application_deadline = models.DateField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)
    views_count = models.PositiveIntegerField(default=0)

    class Meta:
        indexes = [
            models.Index(fields=['status', '-created_at'], name='job_status_created_idx'),
            models.Index(fields=['category', 'status'], name='job_category_status_idx'),
        ]

    def save(self, *args, **kwargs):
        if not self.slug:
            self.slug = slugify(f"{self.title}-{self.company.name}")[:50].rstrip('-')
        super().save(*args, **kwargs)

    def __str__(self):
        return self.title


class SavedJob(models.Model):
    uuid = models.UUIDField(default=uuid.uuid4, unique=True, editable=False, db_index=True)
    jobseeker = models.ForeignKey('accounts.JobSeekerProfile', on_delete=models.CASCADE, related_name='saved_jobs')
    job = models.ForeignKey(Job, on_delete=models.CASCADE, related_name='saved_by')
    saved_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ('jobseeker', 'job')

    def __str__(self):
        return f"{self.jobseeker} saved {self.job}"


class ContentReport(models.Model):
    REPORT_TYPE_CHOICES = (
        ('job', 'Job Posting'),
        ('company', 'Company'),
    )
    REASON_CHOICES = (
        ('spam', 'Spam / Misleading'),
        ('fraud_scam', 'Fraud / Scam / Fee Demanded'),
        ('impersonation', 'Impersonation of Company'),
        ('harassment', 'Offensive / Harassment'),
        ('expired_fake', 'Expired / Closed / Fake Posting'),
        ('other', 'Other'),
    )
    STATUS_CHOICES = (
        ('pending', 'Pending Review'),
        ('under_review', 'Under Review'),
        ('action_taken', 'Action Taken'),
        ('dismissed', 'Dismissed'),
    )

    uuid = models.UUIDField(default=uuid.uuid4, unique=True, editable=False, db_index=True)
    report_type = models.CharField(max_length=20, choices=REPORT_TYPE_CHOICES, db_index=True)
    job = models.ForeignKey(Job, on_delete=models.CASCADE, null=True, blank=True, related_name='reports')
    company = models.ForeignKey(Company, on_delete=models.CASCADE, null=True, blank=True, related_name='reports')
    reporter = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name='submitted_reports')
    reporter_email = models.EmailField(blank=True)
    reason = models.CharField(max_length=30, choices=REASON_CHOICES)
    details = models.TextField(blank=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='pending', db_index=True)
    admin_notes = models.TextField(blank=True)
    reviewed_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name='reviewed_reports')
    reviewed_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        target = self.job.title if self.job else (self.company.name if self.company else "Unknown")
        return f"Report #{self.id} [{self.report_type}] on '{target}' - {self.status}"


class JobAlert(models.Model):
    """Saved job search criteria subscribed for daily or weekly email digests."""

    FREQUENCY_CHOICES = (
        ('daily', 'Daily'),
        ('weekly', 'Weekly'),
    )

    uuid = models.UUIDField(default=uuid.uuid4, unique=True, editable=False, db_index=True)
    jobseeker = models.ForeignKey(
        'accounts.JobSeekerProfile',
        on_delete=models.CASCADE,
        related_name='job_alerts',
    )
    name = models.CharField(max_length=150)
    search = models.CharField(max_length=255, blank=True)
    location = models.CharField(max_length=255, blank=True)
    category = models.ForeignKey(
        JobCategory,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='job_alerts',
    )
    job_type = models.CharField(max_length=20, blank=True)
    is_remote = models.BooleanField(null=True, blank=True)
    salary_min = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    skills = models.CharField(max_length=500, blank=True)
    frequency = models.CharField(max_length=20, choices=FREQUENCY_CHOICES, default='daily')
    is_active = models.BooleanField(default=True, db_index=True)
    last_sent_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"Alert '{self.name}' ({self.jobseeker})"

    