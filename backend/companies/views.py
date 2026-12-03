from django.shortcuts import get_object_or_404
from rest_framework import generics, status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response

from accounts.permissions import IsCompanyOwnerOrReadOnly, IsEmployer, IsPlatformAdmin
from notifications.services import create_notification
from .models import Company, EmployerProfile
from .serializers import CompanyListSerializer, CompanySerializer, EmployerProfileSerializer


class CompanyListCreateView(generics.ListCreateAPIView):
    """Lists all companies publicly or creates a new company for an employer."""

    queryset = Company.objects.all().order_by('-created_at')
    serializer_class = CompanyListSerializer
    pagination_class = None

    def get_permissions(self):
        if self.request.method == 'POST':
            return [IsAuthenticated(), IsEmployer()]
        return [AllowAny()]

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        company = serializer.save(created_by=request.user)

        EmployerProfile.objects.get_or_create(
            user=request.user,
            defaults={
                'company': company,
                'designation': 'Admin',
                'is_company_admin': True,
            },
        )
        return Response(CompanySerializer(company).data, status=status.HTTP_201_CREATED)


class CompanyDetailView(generics.RetrieveUpdateDestroyAPIView):
    """Retrieves a company publicly or updates/deletes it (owner only)."""

    queryset = Company.objects.select_related('created_by')
    serializer_class = CompanySerializer
    lookup_field = 'slug'
    permission_classes = [IsCompanyOwnerOrReadOnly]

    def get_permissions(self):
        if self.request.method == 'GET':
            return [AllowAny()]
        return [IsAuthenticated(), IsCompanyOwnerOrReadOnly()]


@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated, IsEmployer])
def company_recruiters_view(request, slug):
    company = get_object_or_404(Company, slug=slug)

    if request.method == 'GET':
        recruiters = EmployerProfile.objects.filter(company=company).select_related('user', 'company')
        return Response(EmployerProfileSerializer(recruiters, many=True).data)

    requester_profile = get_object_or_404(EmployerProfile, user=request.user, company=company)
    if not requester_profile.is_company_admin:
        return Response(
            {"detail": "Only a company admin can add recruiters."},
            status=status.HTTP_403_FORBIDDEN,
        )
    serializer = EmployerProfileSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    serializer.save(company=company)
    return Response(serializer.data, status=status.HTTP_201_CREATED)


@api_view(['GET', 'PUT', 'PATCH'])
@permission_classes([IsAuthenticated, IsEmployer])
def employer_profile_view(request):
    profile = get_object_or_404(
        EmployerProfile.objects.select_related('user', 'company'),
        user=request.user,
    )

    if request.method == 'GET':
        return Response(EmployerProfileSerializer(profile).data)

    partial = request.method == 'PATCH'
    serializer = EmployerProfileSerializer(profile, data=request.data, partial=partial)
    serializer.is_valid(raise_exception=True)
    serializer.save()
    return Response(serializer.data)


@api_view(['GET'])
@permission_classes([IsAuthenticated, IsPlatformAdmin])
def pending_companies_view(request):
    """Lists companies awaiting admin verification (admin/staff only)."""
    pending = Company.objects.filter(verification_status='pending').select_related('created_by').order_by('-created_at')
    return Response(CompanySerializer(pending, many=True).data)


@api_view(['PATCH', 'POST'])
@permission_classes([IsAuthenticated, IsPlatformAdmin])
def company_verify_view(request, slug):
    """
    Admin-only endpoint to approve or reject a company's verification status.
    Prevents unverified accounts from impersonating established companies.
    """
    company = get_object_or_404(Company, slug=slug)
    action_val = (request.data.get('action') or request.data.get('verification_status') or '').strip().lower()
    notes = (request.data.get('notes') or request.data.get('verification_notes') or '').strip()

    if action_val in ('approve', 'approved', 'verify', 'verified'):
        company.approve(admin_user=request.user, notes=notes)
        if company.created_by:
            create_notification(
                user=company.created_by,
                title=f"Company Verified: {company.name}",
                message=f"Your company '{company.name}' has been verified by JobCrest administrators. You can now publish jobs live.",
                notification_type='general',
            )
        return Response(CompanySerializer(company).data, status=status.HTTP_200_OK)

    if action_val in ('reject', 'rejected'):
        company.reject(admin_user=request.user, notes=notes)
        if company.created_by:
            reason_suffix = f" Reason: {notes}" if notes else ""
            create_notification(
                user=company.created_by,
                title=f"Company Verification Rejected: {company.name}",
                message=f"Verification for '{company.name}' was not approved.{reason_suffix}",
                notification_type='general',
            )
        return Response(CompanySerializer(company).data, status=status.HTTP_200_OK)

    return Response(
        {"detail": "Invalid action. Provide 'approve' or 'reject'."},
        status=status.HTTP_400_BAD_REQUEST,
    )


company_list_create_view = CompanyListCreateView.as_view()
company_detail_view = CompanyDetailView.as_view()
