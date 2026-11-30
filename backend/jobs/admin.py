from django.contrib import admin
from django.utils import timezone
from .models import JobCategory, Job, SavedJob, ContentReport


@admin.action(description="Mark selected reports as Reviewed")
def mark_reports_reviewed(modeladmin, request, queryset):
    queryset.update(status='reviewed', reviewed_by=request.user, reviewed_at=timezone.now())


@admin.action(description="Mark selected reports as Action Taken")
def mark_reports_action_taken(modeladmin, request, queryset):
    queryset.update(status='action_taken', reviewed_by=request.user, reviewed_at=timezone.now())


@admin.action(description="Dismiss selected reports")
def dismiss_reports(modeladmin, request, queryset):
    queryset.update(status='dismissed', reviewed_by=request.user, reviewed_at=timezone.now())


@admin.action(description="Close jobs associated with selected reports")
def close_reported_jobs(modeladmin, request, queryset):
    job_ids = queryset.filter(job__isnull=False).values_list('job_id', flat=True)
    count = Job.objects.filter(id__in=job_ids).update(status='closed')
    queryset.filter(job__isnull=False).update(
        status='action_taken',
        reviewed_by=request.user,
        reviewed_at=timezone.now(),
        admin_notes='Job closed via bulk report moderation action.'
    )
    modeladmin.message_user(request, f"Closed {count} reported job(s).")


@admin.register(ContentReport)
class ContentReportAdmin(admin.ModelAdmin):
    list_display = (
        'id', 'report_type', 'job', 'company', 'reason', 'status',
        'reporter', 'created_at'
    )
    list_filter = ('status', 'report_type', 'reason', 'created_at')
    search_fields = ('job__title', 'company__name', 'reporter__username', 'reporter_email', 'details', 'admin_notes')
    readonly_fields = ('uuid', 'created_at', 'updated_at', 'reviewed_at', 'reviewed_by')
    actions = [mark_reports_reviewed, mark_reports_action_taken, dismiss_reports, close_reported_jobs]


@admin.action(description="Publish selected jobs")
def publish_selected_jobs(modeladmin, request, queryset):
    # Only publish if company is verified
    published_count = 0
    blocked_count = 0
    for job in queryset:
        if job.company.is_verified:
            job.status = 'published'
            job.save(update_fields=['status'])
            published_count += 1
        else:
            blocked_count += 1
    msg = f"Published {published_count} job(s)."
    if blocked_count:
        msg += f" {blocked_count} job(s) skipped because their companies are not verified."
    modeladmin.message_user(request, msg)


@admin.action(description="Close selected jobs")
def close_selected_jobs(modeladmin, request, queryset):
    count = queryset.update(status='closed')
    modeladmin.message_user(request, f"Closed {count} job(s).")


@admin.register(Job)
class JobAdmin(admin.ModelAdmin):
    list_display = ('title', 'company', 'status', 'job_type', 'location', 'views_count', 'created_at')
    list_filter = ('status', 'job_type', 'is_remote', 'created_at')
    search_fields = ('title', 'company__name', 'description')
    readonly_fields = ('uuid', 'slug', 'views_count', 'created_at', 'updated_at')
    actions = [publish_selected_jobs, close_selected_jobs]


admin.site.register(JobCategory)
admin.site.register(SavedJob)

