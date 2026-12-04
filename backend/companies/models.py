from django.db import models
from django.core.validators import MaxValueValidator, MinValueValidator
from django.utils import timezone
from django.utils.text import slugify
from accounts.models import User
import uuid


class Company(models.Model):
    uuid = models.UUIDField(default=uuid.uuid4, unique=True, editable=False, db_index=True)
    SIZE_CHOICES = (
        ('1-10', '1-10'),
        ('11-50', '11-50'),
        ('51-200', '51-200'),
        ('201-500', '201-500'),
        ('500+', '500+'),
    )
    VERIFICATION_STATUS_CHOICES = (
        ('pending', 'Pending'),
        ('approved', 'Approved'),
        ('rejected', 'Rejected'),
    )
    name = models.CharField(max_length=255)
    slug = models.SlugField(unique=True, blank=True)
    logo = models.ImageField(upload_to='company_logos/', blank=True, null=True)
    description = models.TextField(blank=True)
    website = models.URLField(blank=True)
    industry = models.CharField(max_length=255, blank=True)
    company_size = models.CharField(max_length=20, choices=SIZE_CHOICES, blank=True)
    founded_year = models.PositiveBigIntegerField(blank=True, null=True)
    location = models.CharField(max_length=255, blank=True)
    is_verified = models.BooleanField(default=False, db_index=True)
    verification_status = models.CharField(
        max_length=20,
        choices=VERIFICATION_STATUS_CHOICES,
        default='pending',
        db_index=True,
    )
    verification_notes = models.TextField(blank=True)
    verified_at = models.DateTimeField(null=True, blank=True)
    verified_by = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='verified_companies',
    )
    created_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name='created_companies')
    created_at = models.DateTimeField(auto_now_add=True)

    def approve(self, admin_user=None, notes=''):
        """Marks the company as verified and approved by an administrator."""
        self.is_verified = True
        self.verification_status = 'approved'
        self.verification_notes = notes or ''
        self.verified_at = timezone.now()
        if admin_user is not None:
            self.verified_by = admin_user
        self.save(update_fields=[
            'is_verified', 'verification_status', 'verification_notes', 'verified_at', 'verified_by'
        ])

    def reject(self, admin_user=None, notes=''):
        """Rejects company verification and revokes publishing privileges."""
        self.is_verified = False
        self.verification_status = 'rejected'
        self.verification_notes = notes or ''
        self.verified_at = timezone.now()
        if admin_user is not None:
            self.verified_by = admin_user
        self.save(update_fields=[
            'is_verified', 'verification_status', 'verification_notes', 'verified_at', 'verified_by'
        ])

    def save(self, *args, **kwargs):
        if not self.slug:
            self.slug = slugify(self.name)[:50].rstrip('-')
        if self.is_verified and self.verification_status == 'pending':
            self.verification_status = 'approved'
            if not self.verified_at:
                self.verified_at = timezone.now()
        elif self.verification_status == 'approved' and not self.is_verified:
            self.is_verified = True
            if not self.verified_at:
                self.verified_at = timezone.now()
        elif self.verification_status in ('pending', 'rejected') and self.is_verified:
            self.is_verified = False
        super().save(*args, **kwargs)

    def __str__(self):
        return self.name


class EmployerProfile(models.Model):
    uuid = models.UUIDField(default=uuid.uuid4, unique=True, editable=False, db_index=True)
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='employer_profile')
    company = models.ForeignKey(Company, on_delete=models.CASCADE, related_name='employers')
    designation = models.CharField(max_length=255, blank=True)
    is_company_admin = models.BooleanField(default=False)

    def __str__(self):
        return f"{self.user.username} - {self.company.name}"


class CompanyReview(models.Model):
    """Candidate and employee reviews with ratings, pros/cons, and helpful votes."""

    EMPLOYMENT_STATUS_CHOICES = (
        ('current', 'Current Employee'),
        ('former', 'Former Employee'),
        ('interviewed', 'Interview Candidate'),
    )

    uuid = models.UUIDField(default=uuid.uuid4, unique=True, editable=False, db_index=True)
    company = models.ForeignKey(Company, on_delete=models.CASCADE, related_name='reviews')
    reviewer = models.ForeignKey(User, on_delete=models.CASCADE, related_name='company_reviews')
    rating = models.PositiveSmallIntegerField(
        validators=[MinValueValidator(1), MaxValueValidator(5)]
    )
    title = models.CharField(max_length=150)
    pros = models.TextField()
    cons = models.TextField()
    role_title = models.CharField(max_length=120, blank=True)
    employment_status = models.CharField(
        max_length=20,
        choices=EMPLOYMENT_STATUS_CHOICES,
        default='current',
    )
    is_recommended = models.BooleanField(default=True)
    helpful_count = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ('company', 'reviewer')
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.company.name} ({self.rating}/5) by {self.reviewer.username}"