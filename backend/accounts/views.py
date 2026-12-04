import os
import uuid
import mimetypes
from django.shortcuts import render
from django.http import FileResponse
from django.views.decorators.clickjacking import xframe_options_sameorigin
from django.core.signing import BadSignature, SignatureExpired
from rest_framework.decorators import api_view, permission_classes, parser_classes, throttle_classes
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework.parsers import MultiPartParser, FormParser
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.serializers import TokenRefreshSerializer
from rest_framework_simplejwt.exceptions import InvalidToken, TokenError
from .auth_cookies import (
    clear_refresh_cookie,
    get_refresh_token_from_request,
    set_refresh_cookie,
)
from django.contrib.auth import authenticate
from django.contrib.auth.password_validation import validate_password
from django.contrib.auth.tokens import default_token_generator
from django.core.exceptions import ValidationError as DjangoValidationError
from django.utils.encoding import force_bytes, force_str
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode
from django.shortcuts import get_object_or_404
from django.db.models import Q
from django.core.mail import send_mail
from django.conf import settings as django_settings
from django.core.files.storage import default_storage
from .models import (
    CoverLetterTemplate,
    Education,
    Experience,
    JobSeekerProfile,
    JobSeekerSkill,
    OTPVerification,
    Skill,
    User,
)
from .resume_security import verify_signed_resume_token
from .validators import validate_resume_file
from .lookup import get_object_by_uuid_or_id
from .throttles import (
    LoginRateThrottle, RegisterRateThrottle, PasswordResetRateThrottle,
    OTPRateThrottle, get_client_ip, is_account_locked, record_failed_attempt,
    clear_failed_attempts, LOCKOUT_THRESHOLD
)
from notifications.emails import (
    send_otp_email_message,
    send_verify_email,
    verify_email_token,
)
from notifications.tasks import send_welcome_email_task
from .tasks import parse_resume_skills_task
from rest_framework import status

from .serializers import (
    CoverLetterTemplateSerializer,
    EducationSerializer,
    ExperienceSerializer,
    JobSeekerProfileSerializer,
    JobSeekerSkillSerializer,
    RegisterSerializer,
    SkillSerializer,
    UserSerializer,
)
from .permissions import IsCandidateProfileViewer, IsJobSeeker, IsPlatformAdmin


# ─────────────────────────────────────────────────────────
# EMAIL HELPER
# ─────────────────────────────────────────────────────────

def send_otp_email(email, otp_code, purpose, reset_url=None):
    send_otp_email_message(
        email=email,
        otp_code=otp_code,
        purpose=purpose,
        fail_silently=False,
        reset_url=reset_url,
    )


# ─────────────────────────────────────────────────────────
# STEP 1 — SEND REGISTRATION OTP
# ─────────────────────────────────────────────────────────

@api_view(['POST'])
@permission_classes([AllowAny])
@throttle_classes([OTPRateThrottle, RegisterRateThrottle])
def send_registration_otp_view(request):
    email = request.data.get('email', '').strip()
    if not email:
        return Response({'detail': 'Email is required.'}, status=status.HTTP_400_BAD_REQUEST)

    if User.objects.filter(email=email).exists():
        return Response({'detail': 'An account with this email already exists.'}, status=status.HTTP_400_BAD_REQUEST)

    otp_obj = OTPVerification.generate_otp(email=email, purpose='registration')
    try:
        send_otp_email(email, otp_obj.otp, purpose='registration')
    except Exception as e:
        return Response({'detail': f'Failed to send email: {str(e)}'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    return Response({'detail': 'OTP sent to your email. It expires in 10 minutes.'}, status=status.HTTP_200_OK)


# ─────────────────────────────────────────────────────────
# STEP 2 — VERIFY OTP + REGISTER USER
# ─────────────────────────────────────────────────────────

@api_view(['POST'])
@permission_classes([AllowAny])
@throttle_classes([RegisterRateThrottle, OTPRateThrottle])
def register_view(request):
    email = request.data.get('email', '').strip()
    otp_code = request.data.get('otp', '').strip()

    if not otp_code:
        return Response({'detail': 'OTP is required.'}, status=status.HTTP_400_BAD_REQUEST)

    otp_obj = OTPVerification.objects.filter(
        email=email, purpose='registration', is_used=False
    ).order_by('-created_at').first()

    if not otp_obj:
        return Response({'detail': 'No OTP found for this email. Please request a new one.'}, status=status.HTTP_400_BAD_REQUEST)
    if otp_obj.is_expired():
        return Response({'detail': 'OTP has expired. Please request a new one.'}, status=status.HTTP_400_BAD_REQUEST)
    if otp_obj.otp != otp_code:
        return Response({'detail': 'Incorrect OTP. Please try again.'}, status=status.HTTP_400_BAD_REQUEST)

    serializer = RegisterSerializer(data=request.data)
    if not serializer.is_valid():
        # Return first field error as a readable detail message
        errors = serializer.errors
        first_key = next(iter(errors))
        first_msg = errors[first_key][0] if isinstance(errors[first_key], list) else str(errors[first_key])
        return Response({'detail': f'{first_key}: {first_msg}'}, status=status.HTTP_400_BAD_REQUEST)

    user = serializer.save()
    user.is_verified = True
    user.save()

    otp_obj.is_used = True
    otp_obj.save()

    send_welcome_email_task.delay(user.pk)

    refresh = RefreshToken.for_user(user)
    response = Response({
        "user": UserSerializer(user).data,
        "access": str(refresh.access_token),
    }, status=status.HTTP_201_CREATED)
    return set_refresh_cookie(response, str(refresh))


# ─────────────────────────────────────────────────────────
# VERIFY EMAIL (SIGNED LINK FLOW)
# ─────────────────────────────────────────────────────────

@api_view(['POST'])
@permission_classes([IsAuthenticated])
@throttle_classes([OTPRateThrottle])
def send_verification_email_view(request):
    user = request.user
    if user.is_verified:
        return Response({'detail': 'Email address is already verified.'}, status=status.HTTP_400_BAD_REQUEST)
    if not user.email:
        return Response({'detail': 'No email address associated with this account.'}, status=status.HTTP_400_BAD_REQUEST)

    send_verify_email(user, request=request, fail_silently=True)
    return Response({'detail': 'Verification email sent.'}, status=status.HTTP_200_OK)


@api_view(['GET', 'POST'])
@permission_classes([AllowAny])
@throttle_classes([OTPRateThrottle])
def verify_email_view(request):
    token = request.query_params.get('token') if request.method == 'GET' else request.data.get('token')
    if not token:
        return Response({'detail': 'Verification token is required.'}, status=status.HTTP_400_BAD_REQUEST)

    try:
        user_id, email = verify_email_token(token)
    except SignatureExpired:
        return Response({'detail': 'Verification link has expired.'}, status=status.HTTP_400_BAD_REQUEST)
    except (BadSignature, ValueError):
        return Response({'detail': 'Invalid verification token.'}, status=status.HTTP_400_BAD_REQUEST)

    user = User.objects.filter(pk=user_id, email=email).first()
    if not user:
        return Response({'detail': 'User account not found.'}, status=status.HTTP_404_NOT_FOUND)

    if not user.is_verified:
        user.is_verified = True
        user.save(update_fields=['is_verified'])
        send_welcome_email_task.delay(user.pk)

    return Response({'detail': 'Email verified successfully.'}, status=status.HTTP_200_OK)


# ─────────────────────────────────────────────────────────
# LOGIN
# ─────────────────────────────────────────────────────────

@api_view(['POST'])
@permission_classes([AllowAny])
@throttle_classes([LoginRateThrottle])
def login_view(request):
    username = request.data.get('username', '').strip()
    password = request.data.get('password', '')
    client_ip = get_client_ip(request)

    if not username or not password:
        return Response({'detail': 'Username and password are required'}, status=status.HTTP_400_BAD_REQUEST)

    # Check for active temporary lockout
    locked, remaining = is_account_locked(username, client_ip)
    if locked:
        mins = max(1, remaining // 60)
        return Response(
            {'detail': f'Account temporarily locked due to too many failed login attempts. Please try again in {mins} minute(s).'},
            status=status.HTTP_429_TOO_MANY_REQUESTS
        )

    user = authenticate(username=username, password=password)
    if user is None:
        # Check if account exists and is banned
        existing_user = User.objects.filter(username=username).first()
        if existing_user and getattr(existing_user, 'is_banned', False):
            if existing_user.check_password(password):
                reason_msg = f" Reason: {existing_user.ban_reason}" if existing_user.ban_reason else ""
                return Response(
                    {'detail': f'Your account has been suspended by an administrator.{reason_msg}'},
                    status=status.HTTP_403_FORBIDDEN
                )

        locked, attempts, remaining = record_failed_attempt(username, client_ip)
        if locked:
            mins = max(1, remaining // 60)
            return Response(
                {'detail': f'Too many failed login attempts. Your account has been temporarily locked for {mins} minutes.'},
                status=status.HTTP_429_TOO_MANY_REQUESTS
            )
        remaining_attempts = max(0, LOCKOUT_THRESHOLD - attempts)
        return Response(
            {'detail': f'Invalid credentials. {remaining_attempts} attempt(s) remaining before temporary lockout.'},
            status=status.HTTP_401_UNAUTHORIZED
        )

    if getattr(user, 'is_banned', False):
        reason_msg = f" Reason: {user.ban_reason}" if user.ban_reason else ""
        return Response(
            {'detail': f'Your account has been suspended by an administrator.{reason_msg}'},
            status=status.HTTP_403_FORBIDDEN
        )

    # Clear failed attempt counters on successful login
    clear_failed_attempts(username, client_ip)

    refresh = RefreshToken.for_user(user)
    response = Response({
        "user": UserSerializer(user).data,
        "access": str(refresh.access_token),
    })
    return set_refresh_cookie(response, str(refresh))


# ─────────────────────────────────────────────────────────
# REFRESH ACCESS TOKEN (FROM HTTPONLY COOKIE)
# ─────────────────────────────────────────────────────────

@api_view(['POST'])
@permission_classes([AllowAny])
def cookie_token_refresh_view(request):
    """Refreshes the short-lived access token using the httpOnly refresh cookie."""
    refresh_token = get_refresh_token_from_request(request)
    if not refresh_token or not isinstance(refresh_token, str):
        response = Response(
            {"detail": "Refresh token missing."},
            status=status.HTTP_401_UNAUTHORIZED,
        )
        return clear_refresh_cookie(response)

    serializer = TokenRefreshSerializer(data={"refresh": refresh_token})
    try:
        serializer.is_valid(raise_exception=True)
    except (TokenError, InvalidToken):
        response = Response(
            {"detail": "Invalid or expired refresh token."},
            status=status.HTTP_401_UNAUTHORIZED,
        )
        return clear_refresh_cookie(response)

    data = serializer.validated_data
    response = Response({"access": data["access"]}, status=status.HTTP_200_OK)
    if "refresh" in data:
        set_refresh_cookie(response, data["refresh"])
    return response


# ─────────────────────────────────────────────────────────
# LOGOUT
# ─────────────────────────────────────────────────────────

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def logout_view(request):
    refresh_token = get_refresh_token_from_request(request)
    if not refresh_token or not isinstance(refresh_token, str):
        response = Response(
            {"detail": "A valid refresh token is required."},
            status=status.HTTP_400_BAD_REQUEST,
        )
        return clear_refresh_cookie(response)
    try:
        token = RefreshToken(refresh_token)
        token.blacklist()
        response = Response({"detail": "Logged out successfully"}, status=status.HTTP_205_RESET_CONTENT)
        return clear_refresh_cookie(response)
    except TokenError:
        response = Response({"detail": "Invalid or expired token."}, status=status.HTTP_400_BAD_REQUEST)
        return clear_refresh_cookie(response)


# ─────────────────────────────────────────────────────────
# ME
# ─────────────────────────────────────────────────────────

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def me_view(request):
    return Response(UserSerializer(request.user).data)


# ─────────────────────────────────────────────────────────
# FORGOT PASSWORD — STEP 1: SEND OTP
# ─────────────────────────────────────────────────────────

@api_view(['POST'])
@permission_classes([AllowAny])
@throttle_classes([PasswordResetRateThrottle])
def password_reset_request_view(request):
    email = request.data.get('email', '').strip()
    if not email:
        return Response({'detail': 'Email is required.'}, status=status.HTTP_400_BAD_REQUEST)

    # Always return success even if no account to prevent user enumeration
    user = User.objects.filter(email=email).first()
    if user:
        otp_obj = OTPVerification.generate_otp(email=email, purpose='password_reset')
        uid = urlsafe_base64_encode(force_bytes(user.pk))
        token = default_token_generator.make_token(user)
        frontend_url = getattr(django_settings, 'FRONTEND_URL', 'http://localhost:5173').rstrip('/')
        reset_url = f"{frontend_url}/reset-password?uid={uid}&token={token}"
        try:
            send_otp_email(email, otp_obj.otp, purpose='password_reset', reset_url=reset_url)
        except Exception as e:
            return Response({'detail': f'Failed to send email: {str(e)}'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    return Response({'detail': 'If an account with that email exists, a reset code and link have been sent.'}, status=status.HTTP_200_OK)


# ─────────────────────────────────────────────────────────
# FORGOT PASSWORD — STEP 2: VERIFY OTP
# ─────────────────────────────────────────────────────────

@api_view(['POST'])
@permission_classes([AllowAny])
@throttle_classes([OTPRateThrottle, PasswordResetRateThrottle])
def password_reset_verify_otp_view(request):
    email = request.data.get('email', '').strip()
    otp_code = request.data.get('otp', '').strip()

    if not email or not otp_code:
        return Response({'detail': 'Email and OTP are required.'}, status=status.HTTP_400_BAD_REQUEST)

    otp_obj = OTPVerification.objects.filter(
        email=email, purpose='password_reset', is_used=False
    ).order_by('-created_at').first()

    if not otp_obj:
        return Response({'detail': 'No OTP found. Please request a new one.'}, status=status.HTTP_400_BAD_REQUEST)
    if otp_obj.is_expired():
        return Response({'detail': 'OTP has expired. Please request a new one.'}, status=status.HTTP_400_BAD_REQUEST)
    if otp_obj.otp != otp_code:
        return Response({'detail': 'Incorrect OTP. Please try again.'}, status=status.HTTP_400_BAD_REQUEST)

    return Response({'detail': 'OTP verified. You may now reset your password.'}, status=status.HTTP_200_OK)


def _resolve_uid_token_user(uid, token):
    """Validates uidb64 + Django password-reset token and returns the matching User or None."""
    if not uid or not token:
        return None
    try:
        user_id = force_str(urlsafe_base64_decode(uid))
        user = User.objects.filter(pk=user_id).first()
    except (TypeError, ValueError, OverflowError):
        return None
    if user and default_token_generator.check_token(user, token):
        return user
    return None


@api_view(['GET'])
@permission_classes([AllowAny])
@throttle_classes([OTPRateThrottle])
def password_reset_validate_token_view(request):
    """Validates a uid/token pair from a password reset email link."""
    uid = request.query_params.get('uid', '').strip()
    token = request.query_params.get('token', '').strip()
    user = _resolve_uid_token_user(uid, token)
    if not user:
        return Response({'valid': False, 'detail': 'Invalid or expired password reset link.'}, status=status.HTTP_400_BAD_REQUEST)
    return Response({'valid': True, 'username': user.username}, status=status.HTTP_200_OK)


# ─────────────────────────────────────────────────────────
# FORGOT PASSWORD — STEP 3: SET NEW PASSWORD (UID/TOKEN OR OTP)
# ─────────────────────────────────────────────────────────

@api_view(['POST'])
@permission_classes([AllowAny])
@throttle_classes([PasswordResetRateThrottle])
def password_reset_confirm_view(request):
    uid = request.data.get('uid', '').strip()
    token = request.data.get('token', '').strip()
    email = request.data.get('email', '').strip()
    otp_code = request.data.get('otp', '').strip()
    new_password = request.data.get('new_password', '')
    confirm_password = request.data.get('confirm_password', '')

    if not new_password or not confirm_password:
        return Response({'detail': 'New password and confirmation are required.'}, status=status.HTTP_400_BAD_REQUEST)

    if new_password != confirm_password:
        return Response({'detail': 'Passwords do not match.'}, status=status.HTTP_400_BAD_REQUEST)

    # Path A: Email link with uid + token
    if uid or token:
        user = _resolve_uid_token_user(uid, token)
        if not user:
            return Response({'detail': 'Invalid or expired password reset link.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            validate_password(new_password, user=user)
        except DjangoValidationError as e:
            return Response({'detail': ' '.join(e.messages)}, status=status.HTTP_400_BAD_REQUEST)

        user.set_password(new_password)
        user.save()
        return Response({'detail': 'Password reset successfully. You can now log in.'}, status=status.HTTP_200_OK)

    # Path B: 6-digit OTP verification flow
    if not all([email, otp_code]):
        return Response({'detail': 'Either uid/token or email/otp are required.'}, status=status.HTTP_400_BAD_REQUEST)

    otp_obj = OTPVerification.objects.filter(
        email=email, purpose='password_reset', is_used=False
    ).order_by('-created_at').first()

    if not otp_obj:
        return Response({'detail': 'Invalid or expired OTP. Please restart the process.'}, status=status.HTTP_400_BAD_REQUEST)
    if otp_obj.is_expired():
        return Response({'detail': 'OTP has expired. Please request a new one.'}, status=status.HTTP_400_BAD_REQUEST)
    if otp_obj.otp != otp_code:
        return Response({'detail': 'Incorrect OTP.'}, status=status.HTTP_400_BAD_REQUEST)

    user = User.objects.filter(email=email).first()
    if not user:
        return Response({'detail': 'No account found with this email.'}, status=status.HTTP_404_NOT_FOUND)

    try:
        validate_password(new_password, user=user)
    except DjangoValidationError as e:
        return Response({'detail': ' '.join(e.messages)}, status=status.HTTP_400_BAD_REQUEST)

    user.set_password(new_password)
    user.save()

    otp_obj.is_used = True
    otp_obj.save()

    return Response({'detail': 'Password reset successfully. You can now log in.'}, status=status.HTTP_200_OK)


# ─────────────────────────────────────────────────────────
# JOB SEEKER PROFILE & SECURE CANDIDATE ACCESS
# ─────────────────────────────────────────────────────────

@api_view(['GET', 'PUT', 'PATCH'])
@permission_classes([IsAuthenticated, IsJobSeeker])
def jobseeker_profile_view(request):
    profile = get_object_or_404(JobSeekerProfile, user=request.user)
    if request.method == 'GET':
        return Response(JobSeekerProfileSerializer(profile, context={'request': request}).data)
    partial = request.method == 'PATCH'
    serializer = JobSeekerProfileSerializer(profile, data=request.data, partial=partial, context={'request': request})
    serializer.is_valid(raise_exception=True)
    serializer.save()
    return Response(serializer.data)


@api_view(['POST'])
@permission_classes([IsAuthenticated, IsJobSeeker])
@parser_classes([MultiPartParser, FormParser])
def jobseeker_resume_upload_view(request):
    profile = get_object_or_404(JobSeekerProfile, user=request.user)
    resume_file = request.FILES.get('resume')
    if not resume_file:
        return Response({'detail': 'No resume file provided.'}, status=status.HTTP_400_BAD_REQUEST)

    try:
        validate_resume_file(resume_file)
    except DjangoValidationError as exc:
        message = exc.messages[0] if hasattr(exc, 'messages') and exc.messages else str(exc)
        return Response({'detail': message}, status=status.HTTP_400_BAD_REQUEST)

    # Safely clean up previous resume file if replacing to avoid orphaned files in cloud/local storage
    if profile.resume:
        try:
            profile.resume.delete(save=False)
        except Exception:
            pass

    profile.resume = resume_file
    profile.save()
    async_res = parse_resume_skills_task.delay(profile.pk)
    profile.refresh_from_db()
    payload = JobSeekerProfileSerializer(profile, context={'request': request}).data
    parsed_result = getattr(async_res, 'result', None)
    if isinstance(parsed_result, dict):
        payload['parsed_profile_updates'] = parsed_result
    return Response(payload)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def public_jobseeker_profile_view(request, identifier):
    """
    Candidate Profile Access Endpoint.
    Enforces object-level authorization via IsCandidateProfileViewer.
    """
    profile = get_object_by_uuid_or_id(
        JobSeekerProfile.objects.select_related('user').prefetch_related('skills__skill', 'education', 'experience'),
        identifier,
    )
    perm = IsCandidateProfileViewer()
    if not perm.has_object_permission(request, None, profile):
        return Response({'detail': perm.message}, status=status.HTTP_403_FORBIDDEN)

    return Response(JobSeekerProfileSerializer(profile, context={'request': request}).data)


@xframe_options_sameorigin
@api_view(['GET'])
@permission_classes([AllowAny])
def resume_download_view(request):
    """
    Serves candidate resumes through signed, expiring tokens.
    Protects against unauthorized direct access, enumeration, and path traversal.
    Uses default_storage abstraction for seamless operation across local disk,
    S3, Supabase Storage, and other cloud providers.
    """
    token = request.query_params.get('token')
    if not token:
        return Response({'detail': 'Signed token is required.'}, status=status.HTTP_400_BAD_REQUEST)

    try:
        relative_path = verify_signed_resume_token(token)
    except SignatureExpired:
        return Response({'detail': 'This resume download link has expired.'}, status=status.HTTP_403_FORBIDDEN)
    except BadSignature:
        return Response({'detail': 'Invalid or tampered resume link.'}, status=status.HTTP_403_FORBIDDEN)

    # Path traversal protection
    normalized_rel = os.path.normpath(relative_path).replace('\\', '/').lstrip('/')
    if '..' in normalized_rel.split('/'):
        return Response({'detail': 'Invalid file path.'}, status=status.HTTP_400_BAD_REQUEST)

    if not default_storage.exists(normalized_rel):
        return Response({'detail': 'Resume file not found.'}, status=status.HTTP_404_NOT_FOUND)

    content_type, _ = mimetypes.guess_type(normalized_rel)
    if not content_type:
        content_type = 'application/pdf'

    filename = os.path.basename(normalized_rel)
    file_obj = default_storage.open(normalized_rel, 'rb')
    response = FileResponse(file_obj, content_type=content_type)
    response['Content-Disposition'] = f'inline; filename="{filename}"'
    return response


# ─────────────────────────────────────────────────────────
# EDUCATION
# ─────────────────────────────────────────────────────────

@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated, IsJobSeeker])
def education_list_create_view(request):
    profile = get_object_or_404(JobSeekerProfile, user=request.user)
    if request.method == 'GET':
        return Response(EducationSerializer(Education.objects.filter(jobseeker=profile), many=True).data)
    serializer = EducationSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    serializer.save(jobseeker=profile)
    return Response(serializer.data, status=status.HTTP_201_CREATED)


@api_view(['GET', 'PUT', 'PATCH', 'DELETE'])
@permission_classes([IsAuthenticated, IsJobSeeker])
def education_detail_view(request, pk):
    education = get_object_by_uuid_or_id(Education.objects.filter(jobseeker__user=request.user), pk)
    if request.method == 'GET':
        return Response(EducationSerializer(education).data)
    if request.method == 'DELETE':
        education.delete()
        return Response({"message": "Education deleted"}, status=status.HTTP_204_NO_CONTENT)
    partial = request.method == 'PATCH'
    serializer = EducationSerializer(education, data=request.data, partial=partial)
    serializer.is_valid(raise_exception=True)
    serializer.save()
    return Response(serializer.data)


# ─────────────────────────────────────────────────────────
# EXPERIENCE
# ─────────────────────────────────────────────────────────

@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated, IsJobSeeker])
def experience_list_create_view(request):
    profile = get_object_or_404(JobSeekerProfile, user=request.user)
    if request.method == 'GET':
        return Response(ExperienceSerializer(Experience.objects.filter(jobseeker=profile), many=True).data)
    serializer = ExperienceSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    serializer.save(jobseeker=profile)
    return Response(serializer.data, status=status.HTTP_201_CREATED)


@api_view(['GET', 'PUT', 'PATCH', 'DELETE'])
@permission_classes([IsAuthenticated, IsJobSeeker])
def experience_detail_view(request, pk):
    experience = get_object_by_uuid_or_id(Experience.objects.filter(jobseeker__user=request.user), pk)
    if request.method == 'GET':
        return Response(ExperienceSerializer(experience).data)
    if request.method == 'DELETE':
        experience.delete()
        return Response({"message": "Deleted successfully"}, status=status.HTTP_204_NO_CONTENT)
    partial = request.method == 'PATCH'
    serializer = ExperienceSerializer(experience, data=request.data, partial=partial)
    serializer.is_valid(raise_exception=True)
    serializer.save()
    return Response(serializer.data)


# ─────────────────────────────────────────────────────────
# SKILLS
# ─────────────────────────────────────────────────────────

@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated, IsJobSeeker])
def skill_list_create_view(request):
    profile = get_object_or_404(JobSeekerProfile, user=request.user)
    if request.method == 'GET':
        return Response(
            JobSeekerSkillSerializer(
                JobSeekerSkill.objects.filter(jobseeker=profile).select_related('skill'),
                many=True,
            ).data
        )
    serializer = JobSeekerSkillSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    serializer.save(jobseeker=profile)
    return Response(serializer.data, status=status.HTTP_201_CREATED)


@api_view(['DELETE'])
@permission_classes([IsAuthenticated, IsJobSeeker])
def skill_delete_view(request, pk):
    skill = get_object_by_uuid_or_id(JobSeekerSkill.objects.filter(jobseeker__user=request.user), pk)
    skill.delete()
    return Response(status=status.HTTP_204_NO_CONTENT)


@api_view(['GET'])
@permission_classes([AllowAny])
def all_skills_list_view(request):
    return Response(SkillSerializer(Skill.objects.all(), many=True).data)


# ─────────────────────────────────────────────────────────
# COVER LETTER TEMPLATES
# ─────────────────────────────────────────────────────────

STARTER_COVER_LETTER_TEMPLATES = [
    {
        'key': 'engineering_impact',
        'title': 'Engineering & Technical Impact',
        'category': 'engineering',
        'content': (
            "Dear Hiring Team at {{company_name}},\n\n"
            "I am excited to apply for the {{job_title}} position. With hands-on expertise in {{skills}}, "
            "I have designed, scaled, and shipped production systems focused on reliability, performance, "
            "and developer velocity.\n\n"
            "I would welcome the opportunity to bring this engineering rigor to {{company_name}} and discuss how "
            "my background aligns with your roadmap.\n\n"
            "Best regards,\n{{full_name}}"
        ),
    },
    {
        'key': 'product_leadership',
        'title': 'Product & Cross-Functional Ownership',
        'category': 'product',
        'content': (
            "Dear {{company_name}} Recruiting Team,\n\n"
            "I am writing to express strong interest in the {{job_title}} role at {{company_name}}. "
            "Throughout my career, I have partnered closely with engineering, design, and business stakeholders "
            "to turn ambiguous user problems into measurable product outcomes.\n\n"
            "My core strengths in {{skills}} equip me to hit the ground running and contribute immediately.\n\n"
            "Sincerely,\n{{full_name}}"
        ),
    },
    {
        'key': 'concise_pitch',
        'title': 'Concise Executive Pitch',
        'category': 'general',
        'content': (
            "Hi {{company_name}} Hiring Team,\n\n"
            "I am applying for {{job_title}}. My background spans {{skills}}, with a strong track record of "
            "delivering high-impact results in fast-moving teams. Please find my attached resume for details—I "
            "look forward to connecting.\n\n"
            "Warm regards,\n{{full_name}}"
        ),
    },
]


@api_view(['GET'])
@permission_classes([AllowAny])
def starter_cover_letter_templates_view(request):
    """Returns curated reusable starter cover letter templates."""
    return Response(STARTER_COVER_LETTER_TEMPLATES)


@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated, IsJobSeeker])
def cover_letter_templates_list_create_view(request):
    """Job seeker: list personal saved cover letter templates or create a new template."""
    profile = get_object_or_404(JobSeekerProfile, user=request.user)
    if request.method == 'GET':
        templates = CoverLetterTemplate.objects.filter(jobseeker=profile)
        return Response(CoverLetterTemplateSerializer(templates, many=True).data)

    serializer = CoverLetterTemplateSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    if serializer.validated_data.get('is_default'):
        CoverLetterTemplate.objects.filter(jobseeker=profile, is_default=True).update(is_default=False)
    template = serializer.save(jobseeker=profile)
    return Response(CoverLetterTemplateSerializer(template).data, status=status.HTTP_201_CREATED)


@api_view(['GET', 'PUT', 'PATCH', 'DELETE'])
@permission_classes([IsAuthenticated, IsJobSeeker])
def cover_letter_template_detail_view(request, pk):
    """Job seeker: retrieve, edit, or delete one of their saved cover letter templates."""
    profile = get_object_or_404(JobSeekerProfile, user=request.user)
    template = get_object_by_uuid_or_id(
        CoverLetterTemplate.objects.filter(jobseeker=profile),
        pk,
    )
    if request.method == 'GET':
        return Response(CoverLetterTemplateSerializer(template).data)
    if request.method == 'DELETE':
        template.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)

    partial = request.method == 'PATCH'
    serializer = CoverLetterTemplateSerializer(template, data=request.data, partial=partial)
    serializer.is_valid(raise_exception=True)
    if serializer.validated_data.get('is_default'):
        CoverLetterTemplate.objects.filter(jobseeker=profile, is_default=True).exclude(pk=template.pk).update(is_default=False)
    serializer.save()
    return Response(serializer.data)


# ─────────────────────────────────────────────────────────
# LOAD BALANCER HEALTH CHECK
# ─────────────────────────────────────────────────────────

@api_view(['GET'])
@permission_classes([AllowAny])
@throttle_classes([])  # Explicitly unthrottled for load balancer liveness & readiness probes
def health_check_view(request):
    """
    Health check endpoint for Load Balancers (Render, Nginx, AWS ALB, Kubernetes).
    Validates database connectivity and returns HTTP 200 OK or 503 if degraded.
    """
    from django.db import connection
    db_ok = True
    try:
        connection.ensure_connection()
    except Exception:
        db_ok = False

    data = {
        "status": "healthy" if db_ok else "degraded",
        "database": "connected" if db_ok else "disconnected",
        "service": "jobcrest-api",
    }
    return Response(data, status=status.HTTP_200_OK if db_ok else status.HTTP_503_SERVICE_UNAVAILABLE)


# ─────────────────────────────────────────────────────────
# ADMIN USER MODERATION (BAN / UNBAN / LIST)
# ─────────────────────────────────────────────────────────

@api_view(['GET'])
@permission_classes([IsAuthenticated, IsPlatformAdmin])
def admin_users_list_view(request):
    """Admin-only: list all platform users with search and moderation filter."""
    from rest_framework.settings import api_settings

    queryset = User.objects.all().order_by('-date_joined')
    search = request.query_params.get('search')
    if search:
        queryset = queryset.filter(Q(username__icontains=search) | Q(email__icontains=search))

    is_banned = request.query_params.get('is_banned')
    if is_banned is not None:
        if is_banned.lower() in ('true', '1'):
            queryset = queryset.filter(is_banned=True)
        elif is_banned.lower() in ('false', '0'):
            queryset = queryset.filter(is_banned=False)

    user_type = request.query_params.get('user_type')
    if user_type:
        queryset = queryset.filter(user_type=user_type)

    paginator_class = api_settings.DEFAULT_PAGINATION_CLASS
    if paginator_class is not None:
        paginator = paginator_class()
        page = paginator.paginate_queryset(queryset, request)
        if page is not None:
            return paginator.get_paginated_response(UserSerializer(page, many=True).data)

    return Response(UserSerializer(queryset, many=True).data)


@api_view(['POST'])
@permission_classes([IsAuthenticated, IsPlatformAdmin])
def admin_ban_user_view(request, pk):
    """Admin-only: ban a user, revoke active access, and record audit reason."""
    target_user = get_object_by_uuid_or_id(User, pk)
    if target_user.is_superuser or target_user == request.user:
        return Response({"detail": "Cannot ban a platform superuser or yourself."}, status=status.HTTP_400_BAD_REQUEST)

    reason = request.data.get('reason', '').strip()
    target_user.ban(admin_user=request.user, reason=reason)
    return Response(UserSerializer(target_user).data, status=status.HTTP_200_OK)


@api_view(['POST'])
@permission_classes([IsAuthenticated, IsPlatformAdmin])
def admin_unban_user_view(request, pk):
    """Admin-only: unban a user and restore account access."""
    target_user = get_object_by_uuid_or_id(User, pk)
    target_user.unban()
    return Response(UserSerializer(target_user).data, status=status.HTTP_200_OK)


