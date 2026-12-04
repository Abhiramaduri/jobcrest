import uuid
from django.db import IntegrityError, transaction
from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from rest_framework import generics, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from accounts.lookup import get_object_by_uuid_or_id
from accounts.models import JobSeekerProfile
from accounts.permissions import (
    IsApplicationApplicant,
    IsApplicationEmployer,
    IsApplicationParticipant,
    IsEmployer,
    IsInterviewEmployer,
    IsInterviewParticipant,
    IsJobSeeker,
)
from companies.models import EmployerProfile
from config.ai_service import compute_candidate_job_match, generate_applicant_ai_evaluation
from jobs.models import Job
from notifications.emails import build_interview_ics
from notifications.tasks import send_interview_invite_email_task
from .models import Application, ApplicationStatusHistory, Interview
from .serializers import (
    ApplicationCreateSerializer,
    ApplicationDetailSerializer,
    ApplicationListSerializer,
    ApplicationStatusHistorySerializer,
    ApplicationStatusUpdateSerializer,
    InterviewSerializer,
)


class ApplicationApplyView(generics.CreateAPIView):
    """Submits a new job application for an authenticated job seeker."""

    permission_classes = [IsAuthenticated, IsJobSeeker]
    serializer_class = ApplicationCreateSerializer

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        profile = get_object_or_404(JobSeekerProfile, user=request.user)
        try:
            with transaction.atomic():
                extra_kwargs = {'applicant': profile}
                if not serializer.validated_data.get('resume') and profile.resume:
                    extra_kwargs['resume'] = profile.resume.name
                application = serializer.save(**extra_kwargs)
        except IntegrityError:
            return Response(
                {'detail': 'You have already applied to this job.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        ApplicationStatusHistory.objects.create(
            application=application,
            old_status='',
            new_status='applied',
            changed_by=request.user,
            notes='Application submitted.',
        )
        return Response(
            ApplicationDetailSerializer(application, context={'request': request}).data,
            status=status.HTTP_201_CREATED,
        )


class MyApplicationsListView(generics.ListAPIView):
    """Lists all applications submitted by the authenticated job seeker."""

    permission_classes = [IsAuthenticated, IsJobSeeker]
    serializer_class = ApplicationListSerializer
    pagination_class = None

    def get_queryset(self):
        profile = get_object_or_404(JobSeekerProfile, user=self.request.user)
        return (
            Application.objects.filter(applicant=profile)
            .select_related('job', 'job__company', 'applicant')
            .order_by('-applied_at')
        )


class ApplicationDetailWithdrawView(generics.RetrieveDestroyAPIView):
    """Retrieves application details (participant) or soft-withdraws (applicant)."""

    serializer_class = ApplicationDetailSerializer
    queryset = Application.objects.select_related(
        'job', 'job__company', 'job__category', 'job__posted_by__user', 'applicant__user'
    ).prefetch_related('history__changed_by', 'interviews', 'job__skill_required')

    def get_permissions(self):
        if self.request.method == 'DELETE':
            return [IsAuthenticated(), IsApplicationApplicant()]
        return [IsAuthenticated(), IsApplicationParticipant()]

    def get_object(self):
        obj = get_object_by_uuid_or_id(self.get_queryset(), self.kwargs['pk'])
        self.check_object_permissions(self.request, obj)
        return obj

    def destroy(self, request, *args, **kwargs):
        application = self.get_object()
        with transaction.atomic():
            locked_app = Application.objects.select_for_update().get(pk=application.pk)
            if locked_app.status not in Application.WITHDRAWABLE_STATUSES:
                return Response(
                    {"detail": f"Cannot withdraw an application with status '{locked_app.status}'."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            old_status = locked_app.status
            locked_app.status = 'withdrawn'
            locked_app.save(update_fields=['status', 'updated_at'])
            ApplicationStatusHistory.objects.create(
                application=locked_app,
                old_status=old_status,
                new_status='withdrawn',
                changed_by=request.user,
                notes='Application withdrawn by applicant.',
            )

        return Response(
            ApplicationDetailSerializer(locked_app, context={'request': request}).data,
            status=status.HTTP_200_OK,
        )


class ApplicationStatusUpdateView(generics.UpdateAPIView):
    """Advances an application through the allowed pipeline state machine."""

    permission_classes = [IsAuthenticated, IsEmployer, IsApplicationEmployer]
    serializer_class = ApplicationStatusUpdateSerializer
    http_method_names = ['patch', 'options', 'head']

    def get_object(self):
        obj = get_object_by_uuid_or_id(
            Application.objects.select_related('job__posted_by__user', 'job__company', 'applicant__user'),
            self.kwargs['pk'],
        )
        self.check_object_permissions(self.request, obj)
        return obj

    def partial_update(self, request, *args, **kwargs):
        application = self.get_object()
        with transaction.atomic():
            locked_app = Application.objects.select_for_update().get(pk=application.pk)
            serializer = self.get_serializer(instance=locked_app, data=request.data)
            serializer.is_valid(raise_exception=True)

            old_status = locked_app.status
            new_status = serializer.validated_data['status']
            notes = serializer.validated_data.get('notes', '')

            locked_app.status = new_status
            locked_app.save(update_fields=['status', 'updated_at'])

            ApplicationStatusHistory.objects.create(
                application=locked_app,
                old_status=old_status,
                new_status=new_status,
                changed_by=request.user,
                notes=notes,
            )
        return Response(ApplicationDetailSerializer(locked_app, context={'request': request}).data)


class ApplicationHistoryView(generics.ListAPIView):
    """Returns chronological status history for an application."""

    permission_classes = [IsAuthenticated, IsApplicationParticipant]
    serializer_class = ApplicationStatusHistorySerializer
    pagination_class = None

    def get_queryset(self):
        application = get_object_by_uuid_or_id(
            Application.objects.select_related('job__posted_by__user', 'applicant__user'),
            self.kwargs['pk'],
        )
        self.check_object_permissions(self.request, application)
        return application.history.select_related('changed_by').order_by('-changed_at')


class ApplicationsByJobView(generics.ListAPIView):
    """Lists all applications for a specific employer-owned job posting."""

    permission_classes = [IsAuthenticated, IsEmployer]
    serializer_class = ApplicationListSerializer
    pagination_class = None

    def get_queryset(self):
        employer_profile = get_object_or_404(EmployerProfile, user=self.request.user)
        job_id_str = str(self.kwargs['job_id']).strip()
        job = None
        try:
            val_uuid = uuid.UUID(job_id_str)
            job = Job.objects.filter(uuid=val_uuid).first()
        except (ValueError, AttributeError):
            pass
        if not job and job_id_str.isdigit():
            job = Job.objects.filter(id=int(job_id_str)).first()
        if not job:
            job = Job.objects.filter(slug=job_id_str).first()

        if not job:
            return Application.objects.none()

        return (
            Application.objects.filter(job=job, job__posted_by=employer_profile)
            .select_related('job', 'job__company', 'applicant')
            .prefetch_related('applicant__skills__skill', 'job__skill_required')
            .order_by('-applied_at')
        )


class ApplicationAIMatchView(generics.GenericAPIView):
    """Employer-only: generates AI match evaluation (score, strengths, gaps, summary) for an applicant."""

    permission_classes = [IsAuthenticated, IsEmployer, IsApplicationEmployer]
    queryset = Application.objects.select_related(
        'job__company', 'job__posted_by__user', 'applicant__user'
    ).prefetch_related('applicant__skills__skill', 'job__skill_required')

    def post(self, request, *args, **kwargs):
        application = get_object_by_uuid_or_id(self.get_queryset(), self.kwargs['pk'])
        self.check_object_permissions(request, application)
        evaluation = generate_applicant_ai_evaluation(application)
        return Response(evaluation, status=status.HTTP_200_OK)


class InterviewCreateView(generics.CreateAPIView):
    """Schedules an interview for an employer's candidate and dispatches an .ics email."""

    permission_classes = [IsAuthenticated, IsEmployer, IsApplicationEmployer]
    serializer_class = InterviewSerializer

    def create(self, request, *args, **kwargs):
        application = get_object_by_uuid_or_id(
            Application.objects.select_related('job__posted_by__user'),
            request.data.get('application'),
        )
        self.check_object_permissions(request, application)

        with transaction.atomic():
            locked_app = Application.objects.select_for_update().get(pk=application.pk)
            old_status = locked_app.status
            allowed = Application.ALLOWED_STATUS_TRANSITIONS.get(old_status, ())
            if old_status != 'interview_scheduled' and 'interview_scheduled' not in allowed:
                return Response(
                    {"detail": f"Cannot schedule an interview for an application with status '{old_status}'."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            serializer = self.get_serializer(data=request.data)
            serializer.is_valid(raise_exception=True)
            interview = serializer.save()

            if old_status != 'interview_scheduled':
                locked_app.status = 'interview_scheduled'
                locked_app.save(update_fields=['status', 'updated_at'])
            ApplicationStatusHistory.objects.create(
                application=locked_app,
                old_status=old_status,
                new_status='interview_scheduled',
                changed_by=request.user,
                notes='Interview Scheduled.',
            )

        send_interview_invite_email_task.delay(interview.pk)
        return Response(InterviewSerializer(interview).data, status=status.HTTP_201_CREATED)


class InterviewDetailView(generics.RetrieveUpdateAPIView):
    """Retrieves an interview (participant) or updates/reschedules it (employer)."""

    serializer_class = InterviewSerializer
    queryset = Interview.objects.select_related(
        'application__job__company',
        'application__job__posted_by__user',
        'application__applicant__user',
    )

    def get_permissions(self):
        if self.request.method == 'GET':
            return [IsAuthenticated(), IsInterviewParticipant()]
        return [IsAuthenticated(), IsInterviewEmployer()]

    def get_object(self):
        obj = get_object_by_uuid_or_id(self.get_queryset(), self.kwargs['pk'])
        self.check_object_permissions(self.request, obj)
        return obj

    def update(self, request, *args, **kwargs):
        interview = self.get_object()
        old_scheduled_at = interview.scheduled_at
        old_mode = interview.mode
        old_link = interview.meeting_link

        partial = kwargs.pop('partial', request.method == 'PATCH')
        serializer = self.get_serializer(interview, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        updated_interview = serializer.save()

        if (
            updated_interview.scheduled_at != old_scheduled_at
            or updated_interview.mode != old_mode
            or updated_interview.meeting_link != old_link
        ):
            send_interview_invite_email_task.delay(updated_interview.pk, rescheduled=True)

        return Response(serializer.data)


class MyInterviewsListView(generics.ListAPIView):
    """Lists interviews scheduled for the authenticated job seeker."""

    permission_classes = [IsAuthenticated, IsJobSeeker]
    serializer_class = InterviewSerializer
    pagination_class = None

    def get_queryset(self):
        profile = get_object_or_404(JobSeekerProfile, user=self.request.user)
        return (
            Interview.objects.filter(application__applicant=profile)
            .select_related('application__job', 'application__job__company', 'application__applicant')
            .order_by('scheduled_at')
        )


class EmployerInterviewsListView(generics.ListAPIView):
    """Lists interviews for all jobs posted by the authenticated employer."""

    permission_classes = [IsAuthenticated, IsEmployer]
    serializer_class = InterviewSerializer
    pagination_class = None

    def get_queryset(self):
        employer_profile = get_object_or_404(EmployerProfile, user=self.request.user)
        return (
            Interview.objects.filter(application__job__posted_by=employer_profile)
            .select_related('application__job', 'application__job__company', 'application__applicant')
            .order_by('scheduled_at')
        )


class InterviewICSDownloadView(generics.GenericAPIView):
    """Downloads an RFC 5545 .ics calendar file for an interview participant."""

    permission_classes = [IsAuthenticated, IsInterviewParticipant]
    queryset = Interview.objects.select_related(
        'application__job__company',
        'application__job__posted_by__user',
        'application__applicant__user',
    )

    def get(self, request, *args, **kwargs):
        interview = get_object_by_uuid_or_id(self.get_queryset(), self.kwargs['pk'])
        self.check_object_permissions(request, interview)
        ics_content = build_interview_ics(interview)
        response = HttpResponse(ics_content, content_type='text/calendar; charset=utf-8')
        response['Content-Disposition'] = f'attachment; filename="jobcrest-interview-{interview.uuid}.ics"'
        return response


apply_to_job_view = ApplicationApplyView.as_view()
my_application_view = MyApplicationsListView.as_view()
application_detail_view = ApplicationDetailWithdrawView.as_view()
application_status_update_view = ApplicationStatusUpdateView.as_view()
application_history_view = ApplicationHistoryView.as_view()
applications_by_job_view = ApplicationsByJobView.as_view()
application_ai_match_view = ApplicationAIMatchView.as_view()
interview_create_view = InterviewCreateView.as_view()
interview_detail_view = InterviewDetailView.as_view()
interview_ics_view = InterviewICSDownloadView.as_view()
my_interviews_view = MyInterviewsListView.as_view()
employer_interviews_view = EmployerInterviewsListView.as_view()
