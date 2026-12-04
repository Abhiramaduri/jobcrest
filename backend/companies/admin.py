from django.contrib import admin
from django.utils import timezone
from .models import Company, CompanyReview, EmployerProfile


@admin.action(description='Approve selected companies for publishing jobs')
def approve_selected_companies(modeladmin, request, queryset):
    queryset.update(
        is_verified=True,
        verification_status='approved',
        verified_at=timezone.now(),
        verified_by=request.user,
    )


@admin.action(description='Reject selected companies')
def reject_selected_companies(modeladmin, request, queryset):
    queryset.update(
        is_verified=False,
        verification_status='rejected',
        verified_at=timezone.now(),
        verified_by=request.user,
    )


@admin.register(Company)
class CompanyAdmin(admin.ModelAdmin):
    list_display = ('name', 'slug', 'industry', 'verification_status', 'is_verified', 'created_by', 'created_at')
    list_filter = ('verification_status', 'is_verified', 'industry', 'company_size')
    search_fields = ('name', 'slug', 'website', 'created_by__username', 'created_by__email')
    readonly_fields = ('uuid', 'slug', 'verified_at', 'verified_by', 'created_at')
    actions = [approve_selected_companies, reject_selected_companies]


@admin.register(CompanyReview)
class CompanyReviewAdmin(admin.ModelAdmin):
    list_display = ('company', 'reviewer', 'rating', 'employment_status', 'is_recommended', 'helpful_count', 'created_at')
    list_filter = ('rating', 'employment_status', 'is_recommended')
    search_fields = ('company__name', 'reviewer__username', 'title', 'role_title')
    readonly_fields = ('uuid', 'created_at', 'updated_at')


admin.site.register(EmployerProfile)
