from django.db.models import Avg, Count, Q
from rest_framework import serializers
from .models import Company, CompanyReview, EmployerProfile


def _get_company_review_stats(obj):
    if hasattr(obj, '_reviews_count') and hasattr(obj, '_avg_rating'):
        count = obj._reviews_count or 0
        avg = round(float(obj._avg_rating), 1) if obj._avg_rating is not None else None
        rec_count = getattr(obj, '_recommended_count', 0) or 0
        rec_pct = round((rec_count / count) * 100) if count else None
        return avg, count, rec_pct

    agg = obj.reviews.aggregate(
        avg=Avg('rating'),
        cnt=Count('id'),
        rec=Count('id', filter=Q(is_recommended=True)),
    )
    count = agg['cnt'] or 0
    avg = round(float(agg['avg']), 1) if agg['avg'] is not None else None
    rec_pct = round(((agg['rec'] or 0) / count) * 100) if count else None
    return avg, count, rec_pct


class CompanySerializer(serializers.ModelSerializer):
    id = serializers.UUIDField(source='uuid', read_only=True)
    created_by_username = serializers.CharField(source='created_by.username', read_only=True)
    average_rating = serializers.SerializerMethodField()
    reviews_count = serializers.SerializerMethodField()
    recommend_percentage = serializers.SerializerMethodField()

    def get_average_rating(self, obj):
        return _get_company_review_stats(obj)[0]

    def get_reviews_count(self, obj):
        return _get_company_review_stats(obj)[1]

    def get_recommend_percentage(self, obj):
        return _get_company_review_stats(obj)[2]

    class Meta:
        model = Company
        fields = (
            'id', 'uuid', 'name', 'slug', 'logo', 'description', 'website', 'industry', 'company_size', 'founded_year',
            'location', 'is_verified', 'verification_status', 'verification_notes', 'verified_at',
            'average_rating', 'reviews_count', 'recommend_percentage',
            'created_by', 'created_by_username', 'created_at',
        )
        read_only_fields = (
            'id', 'uuid', 'slug', 'is_verified', 'verification_status',
            'verification_notes', 'verified_at', 'average_rating', 'reviews_count',
            'recommend_percentage', 'created_by', 'created_at',
        )


class CompanyListSerializer(serializers.ModelSerializer):
    id = serializers.UUIDField(source='uuid', read_only=True)
    average_rating = serializers.SerializerMethodField()
    reviews_count = serializers.SerializerMethodField()

    def get_average_rating(self, obj):
        return _get_company_review_stats(obj)[0]

    def get_reviews_count(self, obj):
        return _get_company_review_stats(obj)[1]

    class Meta:
        model = Company
        fields = (
            'id', 'uuid', 'name', 'slug', 'logo', 'industry', 'location', 'description',
            'company_size', 'is_verified', 'verification_status',
            'average_rating', 'reviews_count',
        )
        read_only_fields = (
            'id', 'uuid', 'is_verified', 'verification_status',
            'average_rating', 'reviews_count',
        )


class EmployerProfileSerializer(serializers.ModelSerializer):
    id = serializers.UUIDField(source='uuid', read_only=True)
    username = serializers.CharField(source='user.username', read_only=True)
    email = serializers.CharField(source='user.email', read_only=True)
    company_name = serializers.CharField(source='company.name', read_only=True)
    company_slug = serializers.CharField(source='company.slug', read_only=True)
    company_is_verified = serializers.BooleanField(source='company.is_verified', read_only=True)
    company_verification_status = serializers.CharField(source='company.verification_status', read_only=True)

    class Meta:
        model = EmployerProfile
        fields = (
            'id', 'uuid', 'username', 'email', 'company', 'company_name', 'company_slug',
            'company_is_verified', 'company_verification_status', 'designation', 'is_company_admin'
        )
        read_only_fields = ('id', 'uuid', 'company_is_verified', 'company_verification_status')


class CompanyReviewSerializer(serializers.ModelSerializer):
    id = serializers.UUIDField(source='uuid', read_only=True)
    reviewer_username = serializers.CharField(source='reviewer.username', read_only=True)
    is_own_review = serializers.SerializerMethodField()
    company_name = serializers.CharField(source='company.name', read_only=True)
    company_slug = serializers.CharField(source='company.slug', read_only=True)
    is_recommended = serializers.BooleanField(required=False, default=True)

    def get_is_own_review(self, obj):
        request = self.context.get('request') if isinstance(self.context, dict) else None
        return bool(request and request.user.is_authenticated and obj.reviewer_id == request.user.id)

    class Meta:
        model = CompanyReview
        fields = (
            'id', 'uuid', 'company_name', 'company_slug', 'reviewer_username', 'is_own_review',
            'rating', 'title', 'pros', 'cons', 'role_title', 'employment_status',
            'is_recommended', 'helpful_count', 'created_at', 'updated_at',
        )
        read_only_fields = (
            'id', 'uuid', 'company_name', 'company_slug', 'reviewer_username',
            'is_own_review', 'helpful_count', 'created_at', 'updated_at',
        )

    def validate_title(self, value):
        cleaned = (value or '').strip()
        if not cleaned:
            raise serializers.ValidationError("Review headline is required.")
        return cleaned

    def validate_pros(self, value):
        cleaned = (value or '').strip()
        if not cleaned:
            raise serializers.ValidationError("Please share pros / positives.")
        return cleaned

    def validate_cons(self, value):
        cleaned = (value or '').strip()
        if not cleaned:
            raise serializers.ValidationError("Please share cons / areas to improve.")
        return cleaned
