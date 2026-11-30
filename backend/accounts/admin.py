from django.contrib import admin
from django.utils import timezone
from .models import User, JobSeekerProfile, Skill, JobSeekerSkill, Education, Experience


@admin.action(description="Ban selected users (revoke active access)")
def ban_selected_users(modeladmin, request, queryset):
    count = 0
    for u in queryset:
        if not u.is_superuser:
            u.ban(admin_user=request.user, reason="Banned via Django Admin batch action")
            count += 1
    modeladmin.message_user(request, f"{count} user(s) banned successfully.")


@admin.action(description="Unban selected users (restore account access)")
def unban_selected_users(modeladmin, request, queryset):
    for u in queryset:
        u.unban()
    modeladmin.message_user(request, f"{queryset.count()} user(s) unbanned successfully.")


@admin.register(User)
class UserAdmin(admin.ModelAdmin):
    list_display = (
        'username', 'email', 'user_type', 'is_verified', 'is_banned', 'is_active', 'date_joined'
    )
    list_filter = ('user_type', 'is_banned', 'is_verified', 'is_active')
    search_fields = ('username', 'email', 'phone_number')
    readonly_fields = ('banned_at', 'banned_by', 'date_joined', 'last_login')
    actions = [ban_selected_users, unban_selected_users]


admin.site.register(JobSeekerProfile)
admin.site.register(Skill)
admin.site.register(Education)
admin.site.register(Experience)


