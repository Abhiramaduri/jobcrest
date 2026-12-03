from django.core.cache import cache
from django.db import connection
from django.db.models import F, Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import generics, status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.filters import OrderingFilter
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response

from accounts.lookup import get_object_by_uuid_or_id
from accounts.models import JobSeekerProfile, Skill
from accounts.permissions import IsEmployer, IsJobOwner, IsJobSeeker, IsPlatformAdmin
from accounts.serializers import SkillSerializer
from accounts.throttles import get_client_ip
from companies.models import Company, EmployerProfile
from .filters import JobFilter
from .models import ContentReport, Job, JobCategory, SavedJob
from .serializers import (
    ContentReportCreateSerializer,
    ContentReportSerializer,
    JobCategorySerializer,
    JobDetailSerializer,
    JobListSerializer,
    JobWriterSerializer,
    SavedJobSerializer,
)

BOT_USER_AGENT_KEYWORDS = (
    'bot', 'crawler', 'spider', 'slurp', 'scrapy', 'headlesschrome',
    'phantomjs', 'lighthouse', 'curl/', 'wget/', 'python-requests',
    'go-http-client', 'httpclient',
)
VIEW_DEDUPE_TTL_SECONDS = 3600


def _should_count_job_view(request, job):
    """Skip automated bots/crawlers and deduplicate repeated refreshes per user or IP."""
    user_agent = (request.META.get('HTTP_USER_AGENT') or '').lower()
    if user_agent and any(keyword in user_agent for keyword in BOT_USER_AGENT_KEYWORDS):
        return False

    if getattr(request, 'user', None) and request.user.is_authenticated:
        viewer_ident = f"user:{request.user.pk}"
    else:
        viewer_ident = f"ip:{get_client_ip(request)}"

    dedupe_key = f"job_view:{job.pk}:{viewer_ident}"
    return cache.add(dedupe_key, True, timeout=VIEW_DEDUPE_TTL_SECONDS)


def apply_job_search(queryset, search_term, has_explicit_ordering=False):
    """
    Applies full-text search on PostgreSQL (using SearchVector + SearchQuery + SearchRank
    backed by the GIN index) and falls back to icontains matching on SQLite.
    """
    if not search_term:
        return queryset

    if connection.vendor == 'postgresql':
        from django.contrib.postgres.search import SearchQuery, SearchRank, SearchVector

        vector = (
            SearchVector('title', weight='A', config='english')
            + SearchVector('description', weight='B', config='english')
            + SearchVector('requirements', weight='C', config='english')
        )
        query = SearchQuery(search_term, config='english', search_type='websearch')
        qs = queryset.annotate(search=vector, rank=SearchRank(vector, query)).filter(
            Q(search=query) | Q(title__icontains=search_term)
        )
        if not has_explicit_ordering:
            qs = qs.order_by('-rank', '-created_at')
        return qs

    return queryset.filter(
        Q(title__icontains=search_term)
        | Q(description__icontains=search_term)
        | Q(requirements__icontains=search_term)
    )


class JobCategoryListView(generics.ListAPIView):
    """Lists all available job categories."""

    permission_classes = [AllowAny]
    serializer_class = JobCategorySerializer
    queryset = JobCategory.objects.all()
    pagination_class = None


class JobSkillsListView(generics.ListAPIView):
    """Lists all canonical skill tags."""

    permission_classes = [AllowAny]
    serializer_class = SkillSerializer
    queryset = Skill.objects.all()
    pagination_class = None


class JobListCreateView(generics.ListCreateAPIView):
    """Lists published jobs with filtering, full-text search, ordering, and pagination; creates jobs for employers."""

    filter_backends = [DjangoFilterBackend, OrderingFilter]
    filterset_class = JobFilter
    ordering_fields = ('created_at', 'salary_min', 'salary_max', 'title', 'views_count')
    ordering = ('-created_at',)

    def get_permissions(self):
        if self.request.method == 'POST':
            return [IsAuthenticated(), IsEmployer()]
        return [AllowAny()]

    def get_serializer_class(self):
        if self.request.method == 'POST':
            return JobWriterSerializer
        return JobListSerializer

    def get_queryset(self):
        queryset = Job.objects.filter(status='published').select_related('company', 'category')
        search_term = (self.request.GET.get('search') or '').strip()
        if search_term:
            has_explicit_ordering = bool(self.request.GET.get('ordering'))
            queryset = apply_job_search(queryset, search_term, has_explicit_ordering=has_explicit_ordering)
        return queryset

    def filter_queryset(self, queryset):
        # Preserve search-rank ordering when PostgreSQL full-text search runs without ?ordering=
        search_term = (self.request.GET.get('search') or '').strip()
        explicit_ordering = bool(self.request.GET.get('ordering'))
        for backend in list(self.filter_backends):
            if backend is OrderingFilter and search_term and not explicit_ordering and connection.vendor == 'postgresql':
                continue
            queryset = backend().filter_queryset(self.request, queryset, self)
        return queryset

    def create(self, request, *args, **kwargs):
        employer_profile = get_object_or_404(EmployerProfile, user=request.user)
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        requested_status = serializer.validated_data.get('status', 'draft')
        if requested_status == 'published' and not employer_profile.company.is_verified:
            return Response(
                {
                    "detail": "Your company is pending verification by JobCrest administrators before jobs can be published. You may save drafts in the meantime."
                },
                status=status.HTTP_403_FORBIDDEN,
            )

        job = serializer.save(posted_by=employer_profile, company=employer_profile.company)
        return Response(JobDetailSerializer(job).data, status=status.HTTP_201_CREATED)


class JobDetailView(generics.RetrieveUpdateDestroyAPIView):
    """Retrieves job detail (with atomic bot-safe view tracking) or updates/soft-closes an owned job."""

    lookup_field = 'slug'
    queryset = Job.objects.select_related('company', 'category', 'posted_by__user').prefetch_related('skill_required')

    def get_permissions(self):
        if self.request.method == 'GET':
            return [AllowAny()]
        return [IsAuthenticated(), IsJobOwner()]

    def get_serializer_class(self):
        if self.request.method in ('PUT', 'PATCH'):
            return JobWriterSerializer
        return JobDetailSerializer

    def retrieve(self, request, *args, **kwargs):
        job = self.get_object()
        if _should_count_job_view(request, job):
            Job.objects.filter(pk=job.pk).update(views_count=F('views_count') + 1)
            job.refresh_from_db(fields=['views_count'])
        return Response(JobDetailSerializer(job).data)

    def update(self, request, *args, **kwargs):
        job = self.get_object()
        partial = kwargs.pop('partial', request.method == 'PATCH')
        serializer = self.get_serializer(job, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)

        if serializer.validated_data.get('status') == 'published' and not job.company.is_verified:
            return Response(
                {
                    "detail": "Your company is pending verification by JobCrest administrators before jobs can be published. You may save drafts in the meantime."
                },
                status=status.HTTP_403_FORBIDDEN,
            )

        serializer.save()
        return Response(JobDetailSerializer(job).data)

    def destroy(self, request, *args, **kwargs):
        job = self.get_object()
        if job.status == 'closed':
            return Response(
                {"detail": "Job posting is already closed."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        job.status = 'closed'
        job.save(update_fields=['status', 'updated_at'])
        return Response(JobDetailSerializer(job).data, status=status.HTTP_200_OK)


@api_view(['PATCH'])
@permission_classes([IsAuthenticated, IsEmployer])
def job_status_update_view(request, slug):
    job = get_object_or_404(Job.objects.select_related('company', 'posted_by__user'), slug=slug)
    perm = IsJobOwner()
    if not perm.has_object_permission(request, None, job):
        return Response({"detail": perm.message}, status=status.HTTP_403_FORBIDDEN)

    new_status = request.data.get('status')
    valid_statuses = [choice[0] for choice in Job.STATUS_CHOICE]

    if new_status not in valid_statuses:
        return Response(
            {"detail": f"Status must be one of {valid_statuses}."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    if new_status == 'published' and not job.company.is_verified:
        return Response(
            {
                "detail": "Your company is pending verification by JobCrest administrators before jobs can be published."
            },
            status=status.HTTP_403_FORBIDDEN,
        )

    job.status = new_status
    job.save(update_fields=['status'])
    return Response(JobDetailSerializer(job).data)


class MyPostingsListView(generics.ListAPIView):
    """Lists all jobs posted by the authenticated employer."""

    permission_classes = [IsAuthenticated, IsEmployer]
    serializer_class = JobListSerializer
    pagination_class = None

    def get_queryset(self):
        employers_profile = get_object_or_404(EmployerProfile, user=self.request.user)
        return (
            Job.objects.filter(posted_by=employers_profile)
            .select_related('company', 'category')
            .order_by('-created_at')
        )


class RecommendedJobsListView(generics.ListAPIView):
    """Lists published jobs matching the authenticated job seeker's top skills."""

    permission_classes = [IsAuthenticated, IsJobSeeker]
    serializer_class = JobListSerializer
    pagination_class = None

    def get_queryset(self):
        profile = get_object_or_404(JobSeekerProfile, user=self.request.user)
        skills_ids = list(profile.skills.values_list('skill_id', flat=True)[:5])
        if not skills_ids:
            return Job.objects.none()
        return (
            Job.objects.filter(status='published', skill_required__in=skills_ids)
            .select_related('company', 'category')
            .distinct()
            .order_by('-created_at')
        )


class SavedJobsListView(generics.ListAPIView):
    """Lists jobs bookmarked by the authenticated job seeker."""

    permission_classes = [IsAuthenticated, IsJobSeeker]
    serializer_class = SavedJobSerializer
    pagination_class = None

    def get_queryset(self):
        profile = get_object_or_404(JobSeekerProfile, user=self.request.user)
        return (
            SavedJob.objects.filter(jobseeker=profile)
            .select_related('job', 'job__company', 'job__category')
            .order_by('-saved_at')
        )


@api_view(['POST'])
@permission_classes([IsAuthenticated, IsJobSeeker])
def save_job_view(request, slug):
    job = get_object_or_404(Job, slug=slug)
    profile = get_object_or_404(JobSeekerProfile, user=request.user)

    saved, created = SavedJob.objects.get_or_create(jobseeker=profile, job=job)
    if not created:
        return Response({"detail": "Job already saved"}, status=status.HTTP_400_BAD_REQUEST)
    return Response(SavedJobSerializer(saved).data, status=status.HTTP_201_CREATED)


@api_view(['POST', 'DELETE'])
@permission_classes([IsAuthenticated, IsJobSeeker])
def unsave_job_view(request, slug):
    job = get_object_or_404(Job, slug=slug)
    profile = get_object_or_404(JobSeekerProfile, user=request.user)

    saved_job = get_object_or_404(SavedJob, jobseeker=profile, job=job)
    saved_job.delete()
    return Response(status=status.HTTP_204_NO_CONTENT)


@api_view(['POST'])
@permission_classes([AllowAny])
def create_report_view(request):
    """
    Submits a moderation report for a job posting or company.
    Supports authenticated users or anonymous submissions with email.
    """
    serializer = ContentReportCreateSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    validated = serializer.validated_data

    report_type = validated['report_type']
    job_target = None
    company_target = None

    if report_type == 'job':
        job_id = validated.get('job_identifier', '').strip()
        job_target = Job.objects.filter(slug=job_id).first()
        if not job_target:
            try:
                job_target = Job.objects.filter(uuid=job_id).first()
            except Exception:
                pass
        if not job_target and job_id.isdigit():
            job_target = Job.objects.filter(id=int(job_id)).first()
        if not job_target:
            return Response({"detail": f"Job '{job_id}' not found."}, status=status.HTTP_404_NOT_FOUND)
        company_target = job_target.company

    elif report_type == 'company':
        comp_id = validated.get('company_identifier', '').strip()
        company_target = Company.objects.filter(slug=comp_id).first()
        if not company_target:
            try:
                company_target = Company.objects.filter(uuid=comp_id).first()
            except Exception:
                pass
        if not company_target and comp_id.isdigit():
            company_target = Company.objects.filter(id=int(comp_id)).first()
        if not company_target:
            return Response({"detail": f"Company '{comp_id}' not found."}, status=status.HTTP_404_NOT_FOUND)

    reporter = request.user if request.user and request.user.is_authenticated else None
    reporter_email = validated.get('reporter_email', '') or (reporter.email if reporter else '')

    report = ContentReport.objects.create(
        report_type=report_type,
        job=job_target,
        company=company_target,
        reporter=reporter,
        reporter_email=reporter_email,
        reason=validated['reason'],
        details=validated.get('details', ''),
    )
    return Response(ContentReportSerializer(report).data, status=status.HTTP_201_CREATED)


class AdminReportsListView(generics.ListAPIView):
    """Admin-only: list all content moderation reports with status and type filters."""

    permission_classes = [IsAuthenticated, IsPlatformAdmin]
    serializer_class = ContentReportSerializer

    def get_queryset(self):
        queryset = ContentReport.objects.select_related('job', 'company', 'reporter', 'reviewed_by').all()
        report_status = self.request.query_params.get('status')
        if report_status:
            queryset = queryset.filter(status=report_status)
        report_type = self.request.query_params.get('report_type')
        if report_type:
            queryset = queryset.filter(report_type=report_type)
        return queryset


@api_view(['GET', 'PATCH'])
@permission_classes([IsAuthenticated, IsPlatformAdmin])
def admin_report_detail_view(request, pk):
    """Admin-only: inspect and resolve moderation reports."""
    report = get_object_by_uuid_or_id(
        ContentReport.objects.select_related('job', 'company', 'reporter', 'reviewed_by'),
        pk,
    )

    if request.method == 'GET':
        return Response(ContentReportSerializer(report).data)

    new_status = request.data.get('status')
    if new_status and new_status in dict(ContentReport.STATUS_CHOICES):
        report.status = new_status
        report.reviewed_by = request.user
        report.reviewed_at = timezone.now()

    admin_notes = request.data.get('admin_notes')
    if admin_notes is not None:
        report.admin_notes = admin_notes

    action = request.data.get('action')
    if action == 'close_job' and report.job:
        report.job.status = 'closed'
        report.job.save(update_fields=['status', 'updated_at'])
        report.status = 'action_taken'
        report.reviewed_by = request.user
        report.reviewed_at = timezone.now()
    elif action == 'suspend_company' and report.company:
        report.company.is_verified = False
        report.company.verification_status = 'rejected'
        report.company.save(update_fields=['is_verified', 'verification_status'])
        report.status = 'action_taken'
        report.reviewed_by = request.user
        report.reviewed_at = timezone.now()

    report.save()
    return Response(ContentReportSerializer(report).data, status=status.HTTP_200_OK)


job_category_list_view = JobCategoryListView.as_view()
job_skills_list_view = JobSkillsListView.as_view()
job_list_create_view = JobListCreateView.as_view()
job_detail_view = JobDetailView.as_view()
my_postings_view = MyPostingsListView.as_view()
recommended_jobs_view = RecommendedJobsListView.as_view()
saved_jobs_list_view = SavedJobsListView.as_view()
admin_reports_list_view = AdminReportsListView.as_view()
