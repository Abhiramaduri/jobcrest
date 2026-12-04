from django.urls import path
from . import views

urlpatterns = [
    path('jobs/categories/', views.job_category_list_view, name='job-categories'),
    path('jobs/skills/', views.job_skills_list_view, name='job-skills'),
    path('jobs/my-postings/', views.my_postings_view, name='my-postings'),
    path('jobs/recommended/', views.recommended_jobs_view, name='recommended-jobs'),
    path('jobs/saved/', views.saved_jobs_list_view, name='saved-jobs'),
    path('jobs/alerts/', views.job_alert_list_create_view, name='job-alerts-list-create'),
    path('jobs/alerts/<str:pk>/', views.job_alert_detail_view, name='job-alerts-detail'),
    path('jobs/ai/generate-description/', views.ai_generate_job_description_view, name='ai-generate-jd'),
    path('jobs/ai/check-quality/', views.check_job_quality_view, name='ai-check-job-quality'),
    path('jobs/', views.job_list_create_view, name='job-list-create'),
    path('jobs/<slug:slug>/save/', views.save_job_view, name='save-jobs'),
    path('jobs/<slug:slug>/unsave/', views.unsave_job_view, name='unsave-job'),
    path('jobs/<slug:slug>/status/', views.job_status_update_view, name='job-status-update'),
    path('jobs/<slug:slug>/', views.job_detail_view, name='job-detail'),

    # Moderation & Reporting
    path('reports/', views.create_report_view, name='report-create'),
    path('admin/reports/', views.admin_reports_list_view, name='admin-reports-list'),
    path('admin/reports/<str:pk>/', views.admin_report_detail_view, name='admin-report-detail'),
]
