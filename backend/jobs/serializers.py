from rest_framework import serializers
from .models import JobCategory, Job, SavedJob, ContentReport, JobAlert
from accounts.lookup import FlexibleUUIDRelatedField
from accounts.models import Skill
from accounts.serializers import SkillSerializer
from companies.serializers import CompanyListSerializer

class JobCategorySerializer(serializers.ModelSerializer):
    id = serializers.UUIDField(source='uuid', read_only=True)

    class Meta:
        model = JobCategory
        fields = ('id', 'uuid', 'name', 'slug')
        read_only_fields = ('id', 'uuid', 'slug')

class JobListSerializer(serializers.ModelSerializer):
    id = serializers.UUIDField(source='uuid', read_only=True)
    company = CompanyListSerializer(read_only=True)
    category_name = serializers.CharField(source='category.name', read_only=True)

    class Meta:
        model = Job
        fields = (
            'id', 'uuid', 'title', 'slug', 'company', 'category_name', 'job_type',
            'location', 'is_remote', 'salary_min', 'salary_max', 'salary_currency', 'status', 'created_at'
        )
        read_only_fields = ('id', 'uuid')


class RecommendedJobListSerializer(JobListSerializer):
    match_score = serializers.IntegerField(source='_match_score', read_only=True, default=0)
    match_reasons = serializers.ListField(
        child=serializers.CharField(),
        source='_match_reasons',
        read_only=True,
        default=list,
    )

    class Meta(JobListSerializer.Meta):
        fields = JobListSerializer.Meta.fields + ('match_score', 'match_reasons')

class JobDetailSerializer(serializers.ModelSerializer):
    id = serializers.UUIDField(source='uuid', read_only=True)
    company = CompanyListSerializer(read_only=True)
    category = JobCategorySerializer(read_only=True)
    skills_required = SkillSerializer(source='skill_required', many=True, read_only=True)
    posted_by_username = serializers.CharField(source='posted_by.user.username', read_only=True)

    class Meta:
        model = Job
        fields = (
            'id', 'uuid', 'title', 'slug', 'company', 'posted_by', 'posted_by_username', 'category', 'description', 'responsibilities', 'requirements',
            'job_type', 'experience_min', 'experience_max', 'salary_min',
            'salary_max', 'salary_currency', 'location', 'is_remote',
            'skills_required', 'vacancies', 'status', 'application_deadline',
            'created_at', 'updated_at', 'views_count'
        )
        read_only_fields = ('id', 'uuid', 'slug', 'posted_by', 'created_at', 'updated_at', 'views_count')

class JobWriterSerializer(serializers.ModelSerializer):
    id = serializers.UUIDField(source='uuid', read_only=True)
    category = FlexibleUUIDRelatedField(model=JobCategory, required=False, allow_null=True)
    skills_required = FlexibleUUIDRelatedField(
        source='skill_required', model=Skill, many=True, required=False
    )

    class Meta:
        model = Job
        fields = (
            'id', 'uuid', 'title', 'company', 'category', 'description', 'responsibilities',
            'requirements', 'job_type', 'experience_min', 'experience_max', 'salary_min', 'salary_max', 'salary_currency',
            'location', 'is_remote', 'skills_required', 'vacancies', 'status', 'application_deadline',
        )
        read_only_fields = ('id', 'uuid', 'company')

class SavedJobSerializer(serializers.ModelSerializer):
    id = serializers.UUIDField(source='uuid', read_only=True)
    job = JobListSerializer(read_only=True)

    class Meta:
        model = SavedJob
        fields = ('id', 'uuid', 'job', 'saved_at')
        read_only_fields = ('id', 'uuid', 'saved_at')


class ContentReportSerializer(serializers.ModelSerializer):
    id = serializers.UUIDField(source='uuid', read_only=True)
    job_title = serializers.CharField(source='job.title', read_only=True)
    job_slug = serializers.CharField(source='job.slug', read_only=True)
    company_name = serializers.CharField(source='company.name', read_only=True)
    company_slug = serializers.CharField(source='company.slug', read_only=True)
    reporter_username = serializers.CharField(source='reporter.username', read_only=True)
    reviewed_by_username = serializers.CharField(source='reviewed_by.username', read_only=True)

    class Meta:
        model = ContentReport
        fields = (
            'id', 'uuid', 'report_type', 'job', 'job_title', 'job_slug',
            'company', 'company_name', 'company_slug', 'reporter', 'reporter_username',
            'reporter_email', 'reason', 'details', 'status', 'admin_notes',
            'reviewed_by', 'reviewed_by_username', 'reviewed_at', 'created_at', 'updated_at',
        )
        read_only_fields = ('id', 'uuid', 'reporter', 'reviewed_by', 'reviewed_at', 'created_at', 'updated_at')


class ContentReportCreateSerializer(serializers.ModelSerializer):
    job_identifier = serializers.CharField(required=False, write_only=True, allow_blank=True)
    company_identifier = serializers.CharField(required=False, write_only=True, allow_blank=True)

    class Meta:
        model = ContentReport
        fields = ('report_type', 'job_identifier', 'company_identifier', 'reason', 'details', 'reporter_email')

    def validate(self, attrs):
        report_type = attrs.get('report_type')
        job_id = attrs.get('job_identifier')
        comp_id = attrs.get('company_identifier')

        if report_type == 'job':
            if not job_id:
                raise serializers.ValidationError({"job_identifier": "job_identifier is required when report_type is 'job'."})
        elif report_type == 'company':
            if not comp_id:
                raise serializers.ValidationError({"company_identifier": "company_identifier is required when report_type is 'company'."})
        else:
            raise serializers.ValidationError({"report_type": "report_type must be 'job' or 'company'."})
        return attrs


class JobAlertSerializer(serializers.ModelSerializer):
    id = serializers.UUIDField(source='uuid', read_only=True)
    category = FlexibleUUIDRelatedField(model=JobCategory, required=False, allow_null=True)
    category_name = serializers.CharField(source='category.name', read_only=True)
    is_remote = serializers.BooleanField(required=False, allow_null=True, default=None)
    is_active = serializers.BooleanField(required=False, default=True)

    class Meta:
        model = JobAlert
        fields = (
            'id', 'uuid', 'name', 'search', 'location', 'category', 'category_name',
            'job_type', 'is_remote', 'salary_min', 'skills', 'frequency', 'is_active',
            'last_sent_at', 'created_at', 'updated_at',
        )
        read_only_fields = ('id', 'uuid', 'category_name', 'last_sent_at', 'created_at', 'updated_at')

    def validate_name(self, value):
        cleaned = (value or '').strip()
        if not cleaned:
            raise serializers.ValidationError("Alert name is required.")
        return cleaned
