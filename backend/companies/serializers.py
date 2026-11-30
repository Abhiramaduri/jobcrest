from rest_framework import serializers
from .models import Company, EmployerProfile

class CompanySerializer(serializers.ModelSerializer):
    id = serializers.UUIDField(source='uuid', read_only=True)
    created_by_username = serializers.CharField(source='created_by.username', read_only=True)

    class Meta:
        model = Company
        fields = (
            'id', 'uuid', 'name', 'slug', 'logo', 'description', 'website', 'industry', 'company_size', 'founded_year',
            'location', 'is_verified', 'verification_status', 'verification_notes', 'verified_at',
            'created_by', 'created_by_username', 'created_at',
        )
        read_only_fields = (
            'id', 'uuid', 'slug', 'is_verified', 'verification_status',
            'verification_notes', 'verified_at', 'created_by', 'created_at',
        )

class CompanyListSerializer(serializers.ModelSerializer):
    id = serializers.UUIDField(source='uuid', read_only=True)

    class Meta:
        model = Company
        fields = (
            'id', 'uuid', 'name', 'slug', 'logo', 'industry', 'location',
            'company_size', 'is_verified', 'verification_status',
        )
        read_only_fields = ('id', 'uuid', 'is_verified', 'verification_status')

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