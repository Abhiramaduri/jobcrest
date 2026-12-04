from rest_framework import serializers
from django.utils import timezone
from .models import Application, ApplicationStatusHistory, Interview
from jobs.models import Job
from jobs.serializers import JobListSerializer
from accounts.models import JobSeekerProfile
from accounts.resume_security import generate_signed_resume_url
from accounts.lookup import FlexibleUUIDRelatedField
from config.ai_service import compute_candidate_job_match

class ApplicationStatusHistorySerializer(serializers.ModelSerializer):
    id = serializers.UUIDField(source='uuid', read_only=True)
    changed_by_username = serializers.CharField(source='changed_by.username', read_only=True)

    class Meta:
        model = ApplicationStatusHistory
        fields = ('id', 'uuid', 'old_status', 'new_status', 'changed_by', 'changed_by_username', 'changed_at', 'notes')
        read_only_fields = ('id', 'uuid', 'changed_by', 'changed_at')

class InterviewSerializer(serializers.ModelSerializer):
    id = serializers.UUIDField(source='uuid', read_only=True)
    application = FlexibleUUIDRelatedField(model=Application)
    job_title = serializers.CharField(source='application.job.title', read_only=True)
    company_name = serializers.CharField(source='application.job.company.name', read_only=True)
    applicant_name = serializers.CharField(source='application.applicant.full_name', read_only=True)
    meeting_link = serializers.CharField(max_length=500, required=False, allow_blank=True, default='')
    interview_notes = serializers.CharField(required=False, allow_blank=True, default='')
    result = serializers.CharField(max_length=20, required=False, default='pending')

    class Meta:
        model = Interview
        fields = (
            'id', 'uuid', 'application', 'scheduled_at', 'mode', 'meeting_link', 'interview_notes', 'result',
            'job_title', 'company_name', 'applicant_name'
        )
        read_only_fields = ('id', 'uuid', 'job_title', 'company_name', 'applicant_name')

    def validate_mode(self, value):
        val = str(value).lower().strip()
        if val in ('virtual', 'online'):
            return 'virtual'
        elif val in ('in-person', 'in_person'):
            return 'in_person'
        elif val == 'phone':
            return 'phone'
        return val

class ApplicationListSerializer(serializers.ModelSerializer):
    id = serializers.UUIDField(source='uuid', read_only=True)
    job = serializers.UUIDField(source='job.uuid', read_only=True)
    job_slug = serializers.CharField(source='job.slug', read_only=True)
    applicant = serializers.UUIDField(source='applicant.uuid', read_only=True)
    job_title = serializers.CharField(source='job.title', read_only=True)
    company_name = serializers.CharField(source='job.company.name', read_only=True)
    applicant_name = serializers.CharField(source='applicant.full_name', read_only=True)
    match_score = serializers.SerializerMethodField()
    match_label = serializers.SerializerMethodField()

    def _get_match_data(self, obj):
        if hasattr(obj, '_match_data'):
            return obj._match_data
        request = self.context.get('request') if isinstance(self.context, dict) else None
        if request and getattr(request.user, 'user_type', '') == 'employer':
            obj._match_data = compute_candidate_job_match(obj.job, obj.applicant)
            return obj._match_data
        return None

    def get_match_score(self, obj):
        data = self._get_match_data(obj)
        return data['score'] if data else None

    def get_match_label(self, obj):
        data = self._get_match_data(obj)
        return data['label'] if data else None

    class Meta:
        model = Application
        fields = (
            'id', 'uuid', 'job', 'job_slug', 'job_title', 'company_name',
            'applicant', 'applicant_name', 'status', 'applied_at',
            'match_score', 'match_label',
        )
        read_only_fields = ('id', 'uuid')

class ApplicationDetailSerializer(serializers.ModelSerializer):
    id = serializers.UUIDField(source='uuid', read_only=True)
    job = JobListSerializer(read_only=True)
    applicant = serializers.UUIDField(source='applicant.uuid', read_only=True)
    applicant_name = serializers.CharField(source='applicant.full_name', read_only=True)
    history = ApplicationStatusHistorySerializer(many=True, read_only=True)
    interviews = InterviewSerializer(many=True, read_only=True)
    resume = serializers.SerializerMethodField()
    match_analysis = serializers.SerializerMethodField()

    def get_resume(self, obj):
        request = self.context.get('request') if isinstance(self.context, dict) else None
        if obj.resume:
            return generate_signed_resume_url(obj.resume.name, request=request)
        if obj.applicant and obj.applicant.resume:
            return generate_signed_resume_url(obj.applicant.resume.name, request=request)
        return None

    def get_match_analysis(self, obj):
        request = self.context.get('request') if isinstance(self.context, dict) else None
        if request and getattr(request.user, 'user_type', '') == 'employer':
            return compute_candidate_job_match(obj.job, obj.applicant)
        return None

    class Meta:
        model = Application
        fields = (
            'id', 'uuid', 'job', 'applicant', 'applicant_name', 'resume', 'cover_letter',
            'status', 'history', 'interviews', 'match_analysis', 'applied_at', 'updated_at'
        )
        read_only_fields = ('id', 'uuid', 'applicant', 'applied_at', 'updated_at')

class ApplicationCreateSerializer(serializers.ModelSerializer):
    id = serializers.UUIDField(source='uuid', read_only=True)
    job = FlexibleUUIDRelatedField(model=Job, slug_field='slug')
    use_profile_resume = serializers.BooleanField(required=False, write_only=True, default=False)

    class Meta:
        model = Application
        fields = ('id', 'uuid', 'job', 'resume', 'cover_letter', 'use_profile_resume')
        read_only_fields = ('id', 'uuid')

    def validate(self, attrs):
        request = self.context['request']
        job = attrs['job']
        use_profile_resume = attrs.pop('use_profile_resume', False)

        if job.status != 'published':
            raise serializers.ValidationError({
                'job': f"This job is not accepting applications (status: {job.status})."
            })

        if job.application_deadline and job.application_deadline < timezone.localdate():
            raise serializers.ValidationError({
                'job': "The application deadline for this job has passed."
            })

        profile = JobSeekerProfile.objects.filter(user=request.user).first()
        if profile and Application.objects.filter(job=job, applicant=profile).exists():
            raise serializers.ValidationError("You have already applied to this job.")

        if use_profile_resume and not attrs.get('resume'):
            if not profile or not profile.resume:
                raise serializers.ValidationError({
                    'resume': "No saved resume found on your profile. Please upload a resume first."
                })

        return attrs

class ApplicationStatusUpdateSerializer(serializers.ModelSerializer):
    notes = serializers.CharField(write_only=True, required=False, allow_blank=True)

    class Meta:
        model = Application
        fields = ('status', 'notes')

    def validate_status(self, value):
        if value == 'withdrawn':
            raise serializers.ValidationError("Employers cannot set status to 'withdrawn'.")
        if self.instance is not None:
            old_status = self.instance.status
            allowed = Application.ALLOWED_STATUS_TRANSITIONS.get(old_status, ())
            if value not in allowed:
                allowed_str = ', '.join(allowed) if allowed else 'none (terminal state)'
                raise serializers.ValidationError(
                    f"Invalid status transition from '{old_status}' to '{value}'. Allowed transitions: {allowed_str}."
                )
        return value