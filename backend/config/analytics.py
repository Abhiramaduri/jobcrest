"""
Platform analytics and moderation intelligence service for JobCrest.

Aggregates real-time metrics across users, companies, jobs, applications,
interviews, and content moderation reports.
"""
from datetime import timedelta
from django.db.models import Count, Sum, Q
from django.utils import timezone
from django.shortcuts import render
from django.contrib.admin.views.decorators import staff_member_required
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from accounts.permissions import IsPlatformAdmin


def get_platform_analytics():
    """Calculates comprehensive real-time KPIs across all JobCrest platform models."""
    from accounts.models import User
    from companies.models import Company
    from jobs.models import Job, ContentReport
    from applications.models import Application, Interview

    now = timezone.now()
    seven_days_ago = now - timedelta(days=7)
    thirty_days_ago = now - timedelta(days=30)

    # 1. User Metrics
    users_qs = User.objects.all()
    total_users = users_qs.count()
    jobseekers_count = users_qs.filter(user_type='jobseeker').count()
    employers_count = users_qs.filter(user_type='employer').count()
    verified_users_count = users_qs.filter(is_verified=True).count()
    banned_users_count = users_qs.filter(is_banned=True).count()
    new_users_7d = users_qs.filter(date_joined__gte=seven_days_ago).count()
    new_users_30d = users_qs.filter(date_joined__gte=thirty_days_ago).count()

    # 2. Company Metrics
    companies_qs = Company.objects.all()
    total_companies = companies_qs.count()
    verified_companies = companies_qs.filter(is_verified=True).count()
    pending_companies = companies_qs.filter(verification_status='pending').count()
    rejected_companies = companies_qs.filter(verification_status='rejected').count()

    # 3. Job Metrics
    jobs_qs = Job.objects.all()
    total_jobs = jobs_qs.count()
    published_jobs = jobs_qs.filter(status='published').count()
    draft_jobs = jobs_qs.filter(status='draft').count()
    closed_jobs = jobs_qs.filter(status='closed').count()
    expired_jobs = jobs_qs.filter(status='expired').count()
    total_job_views = jobs_qs.aggregate(total_views=Sum('views_count'))['total_views'] or 0
    new_jobs_7d = jobs_qs.filter(created_at__gte=seven_days_ago).count()
    new_jobs_30d = jobs_qs.filter(created_at__gte=thirty_days_ago).count()

    # 4. Application Metrics
    apps_qs = Application.objects.all()
    total_applications = apps_qs.count()
    new_apps_7d = apps_qs.filter(applied_at__gte=seven_days_ago).count()
    new_apps_30d = apps_qs.filter(applied_at__gte=thirty_days_ago).count()

    app_status_counts = dict(
        apps_qs.values_list('status').annotate(total=Count('id'))
    )

    # 5. Interview Metrics
    interviews_qs = Interview.objects.all()
    total_interviews = interviews_qs.count()
    upcoming_interviews = interviews_qs.filter(scheduled_at__gte=now).count()

    # 6. Content Moderation Reports
    reports_qs = ContentReport.objects.all()
    total_reports = reports_qs.count()
    pending_reports = reports_qs.filter(status='pending').count()
    reviewed_reports = reports_qs.filter(status='reviewed').count()
    action_taken_reports = reports_qs.filter(status='action_taken').count()
    dismissed_reports = reports_qs.filter(status='dismissed').count()

    reports_by_reason = list(
        reports_qs.values('reason').annotate(count=Count('id')).order_by('-count')
    )
    reports_by_type = dict(
        reports_qs.values_list('report_type').annotate(count=Count('id'))
    )

    return {
        "users": {
            "total": total_users,
            "jobseekers": jobseekers_count,
            "employers": employers_count,
            "verified": verified_users_count,
            "banned": banned_users_count,
            "new_last_7_days": new_users_7d,
            "new_last_30_days": new_users_30d,
        },
        "companies": {
            "total": total_companies,
            "verified": verified_companies,
            "pending": pending_companies,
            "rejected": rejected_companies,
            "verification_rate_percent": round((verified_companies / total_companies * 100), 1) if total_companies else 0,
        },
        "jobs": {
            "total": total_jobs,
            "published": published_jobs,
            "draft": draft_jobs,
            "closed": closed_jobs,
            "expired": expired_jobs,
            "total_views": total_job_views,
            "new_last_7_days": new_jobs_7d,
            "new_last_30_days": new_jobs_30d,
        },
        "applications": {
            "total": total_applications,
            "by_status": app_status_counts,
            "new_last_7_days": new_apps_7d,
            "new_last_30_days": new_apps_30d,
            "interviews_scheduled": total_interviews,
            "upcoming_interviews": upcoming_interviews,
        },
        "moderation": {
            "total_reports": total_reports,
            "pending": pending_reports,
            "reviewed": reviewed_reports,
            "action_taken": action_taken_reports,
            "dismissed": dismissed_reports,
            "by_reason": reports_by_reason,
            "by_type": reports_by_type,
        },
        "generated_at": now.isoformat(),
    }


@staff_member_required
def admin_analytics_view(request):
    """Renders the HTML analytics dashboard directly inside the Django admin theme."""
    data = get_platform_analytics()
    context = {
        **data,
        "title": "Platform Analytics & Moderation Dashboard",
        "site_header": "JobCrest Administration",
    }
    return render(request, "admin/analytics.html", context)


@api_view(['GET'])
@permission_classes([IsAuthenticated, IsPlatformAdmin])
def api_admin_analytics_view(request):
    """REST API endpoint returning platform KPIs for frontend / external dashboards."""
    return Response(get_platform_analytics())
