from django.urls import path
from . import views

urlpatterns = [
    # Health check
    path('health/', views.health_check_view, name='health-check-accounts'),

    # Auth
    path('auth/register/send-otp/', views.send_registration_otp_view, name='send-registration-otp'),
    path('auth/register/', views.register_view, name='register'),
    path('auth/verify-email/send/', views.send_verification_email_view, name='send-verification-email'),
    path('auth/verify-email/', views.verify_email_view, name='verify-email'),
    path('auth/login/', views.login_view, name='login'),
    path('auth/logout/', views.logout_view, name='logout'),
    path('auth/me', views.me_view, name='me'),

    # Forgot Password (3-step OTP flow & uid/token link flow)
    path('auth/password-reset/', views.password_reset_request_view, name='password-reset'),
    path('auth/password-reset/verify-otp/', views.password_reset_verify_otp_view, name='password-reset-verify-otp'),
    path('auth/password-reset/validate/', views.password_reset_validate_token_view, name='password-reset-validate'),
    path('auth/password-reset-confirm/', views.password_reset_confirm_view, name='password-reset-confirm'),

    # JobSeeker profile
    path('jobseeker/profile/', views.jobseeker_profile_view, name='jobseeker-profile'),
    path('jobseeker/profile/resume/', views.jobseeker_resume_upload_view, name='jobseeker-resume-upload'),
    path('jobseeker/resume/download/', views.resume_download_view, name='resume-download'),
    path('jobseeker/profile/<str:identifier>/', views.public_jobseeker_profile_view, name='jobseeker-public-profile'),
    path('jobseeker/profile/<str:identifier>', views.public_jobseeker_profile_view, name='jobseeker-public-profile-noslash'),

    # Education
    path('jobseeker/education/', views.education_list_create_view, name='education-list-create'),
    path('jobseeker/education/<str:pk>/', views.education_detail_view, name='education-detail'),

    # Experience
    path('jobseeker/experience/', views.experience_list_create_view, name='experience-list-create'),
    path('jobseeker/experience/<str:pk>/', views.experience_detail_view, name='experience-detail'),

    # Skills
    path('jobseeker/skills/', views.skill_list_create_view, name='skills-list-create'),
    path('jobseeker/skills/<str:pk>/', views.skill_delete_view, name='skill-delete'),
    path('skills/', views.all_skills_list_view, name='all-skills'),

    # Cover Letter Templates
    path('jobseeker/cover-letters/starter/', views.starter_cover_letter_templates_view, name='cover-letter-starter'),
    path('jobseeker/cover-letters/', views.cover_letter_templates_list_create_view, name='cover-letter-list-create'),
    path('jobseeker/cover-letters/<str:pk>/', views.cover_letter_template_detail_view, name='cover-letter-detail'),

    # Admin User Moderation
    path('admin/users/', views.admin_users_list_view, name='admin-users-list'),
    path('admin/users/<str:pk>/ban/', views.admin_ban_user_view, name='admin-ban-user'),
    path('admin/users/<str:pk>/unban/', views.admin_unban_user_view, name='admin-unban-user'),
]

