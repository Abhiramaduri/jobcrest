from django.core.cache import cache
from django.db import IntegrityError, transaction
from django.db.models import Avg, Count, F, Q
from django.shortcuts import get_object_or_404
from rest_framework import generics, status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response

from accounts.lookup import get_object_by_uuid_or_id
from accounts.permissions import IsCompanyOwnerOrReadOnly, IsEmployer, IsJobSeeker, IsPlatformAdmin
from notifications.services import create_notification
from .models import Company, CompanyReview, EmployerProfile
from .serializers import (
    CompanyListSerializer,
    CompanyReviewSerializer,
    CompanySerializer,
    EmployerProfileSerializer,
)


def _annotated_companies_qs():
    return Company.objects.annotate(
        _avg_rating=Avg('reviews__rating'),
        _reviews_count=Count('reviews', distinct=True),
        _recommended_count=Count('reviews', filter=Q(reviews__is_recommended=True), distinct=True),
    )


class CompanyListCreateView(generics.ListCreateAPIView):
    """Lists all companies publicly or creates a new company for an employer."""

    queryset = _annotated_companies_qs().order_by('-is_verified', '-created_at')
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

    queryset = _annotated_companies_qs().select_related('created_by')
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


class CompanyReviewListCreateView(generics.GenericAPIView):
    """Lists public reviews & rating summary for a company, or lets job seekers submit a review."""

    serializer_class = CompanyReviewSerializer

    def get_permissions(self):
        if self.request.method == 'POST':
            return [IsAuthenticated(), IsJobSeeker()]
        return [AllowAny()]

    def get(self, request, slug):
        company = get_object_or_404(Company, slug=slug)
        reviews = CompanyReview.objects.filter(company=company).select_related('reviewer', 'company')

        agg = reviews.aggregate(
            avg=Avg('rating'),
            cnt=Count('id'),
            rec=Count('id', filter=Q(is_recommended=True)),
        )
        total = agg['cnt'] or 0
        distribution = {str(star): 0 for star in range(1, 6)}
        for row in reviews.values('rating').annotate(c=Count('id')):
            distribution[str(row['rating'])] = row['c']

        summary = {
            'average_rating': round(float(agg['avg']), 1) if agg['avg'] is not None else None,
            'reviews_count': total,
            'recommend_percentage': round(((agg['rec'] or 0) / total) * 100) if total else None,
            'distribution': distribution,
        }
        serialized = CompanyReviewSerializer(reviews, many=True, context={'request': request}).data
        return Response({'summary': summary, 'results': serialized}, status=status.HTTP_200_OK)

    def post(self, request, slug):
        company = get_object_or_404(Company, slug=slug)
        if company.created_by_id == request.user.id:
            return Response(
                {"detail": "You cannot review your own company."},
                status=status.HTTP_403_FORBIDDEN,
            )

        if CompanyReview.objects.filter(company=company, reviewer=request.user).exists():
            return Response(
                {"detail": "You have already reviewed this company. You can edit your existing review."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        serializer = self.get_serializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)
        try:
            with transaction.atomic():
                review = serializer.save(company=company, reviewer=request.user)
        except IntegrityError:
            return Response(
                {"detail": "You have already reviewed this company. You can edit your existing review."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return Response(
            CompanyReviewSerializer(review, context={'request': request}).data,
            status=status.HTTP_201_CREATED,
        )


@api_view(['PATCH', 'DELETE'])
@permission_classes([IsAuthenticated])
def company_review_detail_view(request, slug, pk):
    """Reviewer (or admin) can edit or delete their company review."""
    company = get_object_or_404(Company, slug=slug)
    review = get_object_by_uuid_or_id(
        CompanyReview.objects.filter(company=company).select_related('reviewer', 'company'),
        pk,
    )
    is_admin = request.user.is_staff or request.user.is_superuser or getattr(request.user, 'user_type', '') == 'admin'
    if review.reviewer_id != request.user.id and not is_admin:
        return Response(
            {"detail": "You do not have permission to modify this review."},
            status=status.HTTP_403_FORBIDDEN,
        )

    if request.method == 'DELETE':
        review.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)

    serializer = CompanyReviewSerializer(
        review,
        data=request.data,
        partial=True,
        context={'request': request},
    )
    serializer.is_valid(raise_exception=True)
    serializer.save()
    return Response(serializer.data, status=status.HTTP_200_OK)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def company_review_helpful_view(request, slug, pk):
    """Marks a review helpful (deduplicated per user via cache)."""
    company = get_object_or_404(Company, slug=slug)
    review = get_object_by_uuid_or_id(CompanyReview.objects.filter(company=company), pk)
    cache_key = f"review_helpful:{review.pk}:{request.user.pk}"
    if cache.add(cache_key, True, timeout=86400 * 30):
        CompanyReview.objects.filter(pk=review.pk).update(helpful_count=F('helpful_count') + 1)
        review.refresh_from_db(fields=['helpful_count'])
    return Response({'helpful_count': review.helpful_count}, status=status.HTTP_200_OK)


company_review_list_create_view = CompanyReviewListCreateView.as_view()
