from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import IsAuthenticated, AllowAny, IsAdminUser
from django.shortcuts import get_object_or_404

from .models import Company, EmployerProfile
from .serializers import CompanySerializer, CompanyListSerializer, EmployerProfileSerializer
from accounts.permissions import IsEmployer
from notifications.services import create_notification


@api_view(['GET','POST'])
@permission_classes([AllowAny])
def company_list_create_view(request):
    if request.method == 'GET':
        companies = Company.objects.all().order_by('-created_at')
        return Response(CompanyListSerializer(companies, many=True).data)
    
    if not request.user.is_authenticated:
        return Response({
            "detail": "Authentication Required."
        }, status=status.HTTP_401_UNAUTHORIZED)
    
    if request.user.user_type != 'employer':
        return Response({
            "detail": "Only employers can create a company. "
        }, status=status.HTTP_403_FORBIDDEN)

    serializer=CompanyListSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    company=serializer.save(created_by=request.user)

    EmployerProfile.objects.get_or_create(
        user=request.user,
        defaults={
            'company':company,
            'designation':'Admin',
            'is_company_admin': True
        }
    )
    return Response(CompanySerializer(company).data, status=status.HTTP_201_CREATED)


@api_view(['GET','PUT','PATCH','DELETE'])
@permission_classes([AllowAny])
def company_detail_view(request,slug):
    company = get_object_or_404(Company, slug=slug)

    if request.method=='GET':
        return Response(CompanySerializer(company).data)
    if not request.user.is_authenticated:
        return Response({
            "detail":"Authentication required."
        },status=status.HTTP_401_UNAUTHORIZED)

    if company.created_by != request.user:
        return Response({
            "detail":"You do not have permission to modify this company."
        },status=status.HTTP_403_FORBIDDEN)
    if request.method=='DELETE':
        company.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)
    partial=request.method=='PATCH'
    serializer=CompanySerializer(company,data=request.data,partial=partial)
    serializer.is_valid(raise_exception=True)
    serializer.save()
    return Response(serializer.data)

# @api_view(['GET'])
# @permission_classes([AllowAny])
# def company_jobs_view(request,slug):
#     company=get_object_or_404(Company,slug=slug)

#     from jobs.serializers import JobListSerializer
#     jobs=company.jobs.filter(status='published').order_by('-created_at')
#     return Response(JobListSerializer(jobs,many=True).data)



#------------------------------ Recruiters (EmployerProfile) ----------------------


@api_view(['GET','POST'])
@permission_classes([IsAuthenticated,IsEmployer])
def company_recruiters_view(request,slug):
    company = get_object_or_404(Company, slug=slug)

    if request.method=='GET':
        recruiters = EmployerProfile.objects.filter(company=company)
        return Response(EmployerProfileSerializer(recruiters,many=True).data)
    requester_profile = get_object_or_404(EmployerProfile, user=request.user, company=company)
    if not requester_profile.is_company_admin:
        return Response({
            "detail":"Only a company admin can add recruiters."
        },status=status.HTTP_403_FORBIDDEN)
    serializer = EmployerProfileSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    serializer.save(company=company)
    return Response(serializer.data,status=status.HTTP_201_CREATED)


#------------------------------------Employers own Profile -----------------------------------------

@api_view(['GET', 'PUT', 'PATCH'])
@permission_classes([IsAuthenticated, IsEmployer])
def employer_profile_view(request):
    profile = get_object_or_404(EmployerProfile, user=request.user)
    
    if request.method == 'GET':
        return Response(EmployerProfileSerializer(profile).data)
    
    partial = request.method == 'PATCH'
    serializer = EmployerProfileSerializer(profile, data= request.data, partial = partial)
    serializer.is_valid(raise_exception=True)
    serializer.save()
    return Response(serializer.data)

#------------------------------------ Admin Company Verification -----------------------------------------

def _is_platform_admin(user):
    return bool(user and user.is_authenticated and (user.is_staff or user.is_superuser or getattr(user, 'user_type', '') == 'admin'))


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def pending_companies_view(request):
    """Lists companies awaiting admin verification (admin/staff only)."""
    if not _is_platform_admin(request.user):
        return Response({"detail": "Admin privileges required."}, status=status.HTTP_403_FORBIDDEN)
    pending = Company.objects.filter(verification_status='pending').order_by('-created_at')
    return Response(CompanySerializer(pending, many=True).data)


@api_view(['PATCH', 'POST'])
@permission_classes([IsAuthenticated])
def company_verify_view(request, slug):
    """
    Admin-only endpoint to approve or reject a company's verification status.
    Prevents unverified accounts from impersonating established companies.
    """
    if not _is_platform_admin(request.user):
        return Response({"detail": "Only platform administrators can verify companies."}, status=status.HTTP_403_FORBIDDEN)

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