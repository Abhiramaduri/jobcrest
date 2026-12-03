"""
Consolidated DRF role-based and object-level permissions for JobCrest.
"""
from django.db.models import Q
from rest_framework.permissions import BasePermission, SAFE_METHODS


class IsJobSeeker(BasePermission):
    """Allows access only to authenticated users with user_type='jobseeker'."""

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.user_type == 'jobseeker'
        )


class IsEmployer(BasePermission):
    """Allows access only to authenticated users with user_type='employer'."""

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.user_type == 'employer'
        )


class IsPlatformAdmin(BasePermission):
    """Allows access only to platform staff, superusers, or admin accounts."""

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and (
                request.user.is_staff
                or request.user.is_superuser
                or getattr(request.user, 'user_type', '') == 'admin'
            )
        )


class IsCompanyOwnerOrReadOnly(BasePermission):
    """Allows public reads; restricts writes to the company's creator."""

    message = "You do not have permission to modify this company."

    def has_object_permission(self, request, view, obj):
        if request.method in SAFE_METHODS:
            return True
        return bool(request.user and request.user.is_authenticated and obj.created_by == request.user)


class IsJobOwner(BasePermission):
    """Allows public reads; restricts modifications to the posting employer."""

    message = "You do not have permission to modify this job."

    def has_object_permission(self, request, view, obj):
        if request.method in SAFE_METHODS:
            return True
        return bool(
            request.user
            and request.user.is_authenticated
            and obj.posted_by
            and obj.posted_by.user == request.user
        )


def _is_application_applicant(user, application):
    return bool(
        user
        and user.is_authenticated
        and hasattr(user, 'jobseeker_profile')
        and application.applicant == user.jobseeker_profile
    )


def _is_application_employer(user, application):
    return bool(
        user
        and user.is_authenticated
        and hasattr(user, 'employer_profile')
        and application.job.posted_by
        and application.job.posted_by.user == user
    )


class IsApplicationParticipant(BasePermission):
    """Allows access to either the candidate who applied or the posting employer."""

    message = "You do not have permission to access this application."

    def has_object_permission(self, request, view, obj):
        return _is_application_applicant(request.user, obj) or _is_application_employer(request.user, obj)


class IsApplicationApplicant(BasePermission):
    """Restricts action (e.g. withdraw) strictly to the applicant."""

    message = "Only the applicant can withdraw this application."

    def has_object_permission(self, request, view, obj):
        return _is_application_applicant(request.user, obj)


class IsApplicationEmployer(BasePermission):
    """Restricts action (e.g. stage transition / interview schedule) to the posting employer."""

    message = "You do not have permission to modify this application."

    def has_object_permission(self, request, view, obj):
        return _is_application_employer(request.user, obj)


class IsInterviewParticipant(BasePermission):
    """Allows read access to the interviewed candidate or the posting employer."""

    message = "You do not have permission to view this interview."

    def has_object_permission(self, request, view, obj):
        app = obj.application
        return _is_application_applicant(request.user, app) or _is_application_employer(request.user, app)


class IsInterviewEmployer(BasePermission):
    """Restricts interview edits/rescheduling to the posting employer."""

    message = "Only the employer can update this interview."

    def has_object_permission(self, request, view, obj):
        return _is_application_employer(request.user, obj.application)


class IsCandidateProfileViewer(BasePermission):
    """
    Permits viewing a JobSeekerProfile only for:
    - Platform staff / superusers
    - The profile owner themselves
    - An employer who has received an application from this candidate
    """

    message = "You do not have permission to view this candidate profile."

    def has_object_permission(self, request, view, obj):
        user = request.user
        if not user or not user.is_authenticated:
            return False
        if user.is_staff or user.is_superuser:
            return True
        if obj.user == user:
            return True
        employer_profile = getattr(user, 'employer_profile', None)
        if employer_profile:
            from applications.models import Application
            return Application.objects.filter(applicant=obj).filter(
                Q(job__posted_by=employer_profile) | Q(job__company=employer_profile.company)
            ).exists()
        return False
