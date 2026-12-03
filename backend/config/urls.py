"""
Root URL configuration for JobCrest.

Exposes versioned REST API endpoints under `/api/v1/` (with `/api/` maintained
as a backward-compatible alias), OpenAPI/Swagger documentation at `/api/docs/`,
and Django Admin + Analytics at `/admin/`.
"""
from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.http import HttpResponseForbidden
from django.urls import include, path
from drf_spectacular.views import (
    SpectacularAPIView,
    SpectacularRedocView,
    SpectacularSwaggerView,
)
from accounts.views import cookie_token_refresh_view, health_check_view
from config.analytics import admin_analytics_view, api_admin_analytics_view


def protected_resume_media_view(request, path):
    return HttpResponseForbidden("Direct access to resume media is prohibited. Use signed expiring links.")


api_v1_patterns = [
    path('admin/analytics/', api_admin_analytics_view, name='api-admin-analytics'),
    path('', include('accounts.urls')),
    path('', include('companies.urls')),
    path('', include('jobs.urls')),
    path('', include('applications.urls')),
    path('', include('notifications.urls')),
    path('auth/refresh/', cookie_token_refresh_view, name='token-refresh'),
]

schema_patterns = [
    path('api/v1/', include((api_v1_patterns, 'v1'))),
]

urlpatterns = [
    path('admin/analytics/', admin_analytics_view, name='admin-analytics'),
    path('admin/', admin.site.urls),
    path('healthz', health_check_view, name='healthz'),
    path('media/resume/<path:path>', protected_resume_media_view),
    path('media/application_resumes/<path:path>', protected_resume_media_view),

    # OpenAPI 3 Schema & Interactive Swagger / Redoc Docs
    path('api/schema/', SpectacularAPIView.as_view(patterns=schema_patterns), name='schema'),
    path('api/docs/', SpectacularSwaggerView.as_view(url_name='schema'), name='swagger-ui'),
    path('api/redoc/', SpectacularRedocView.as_view(url_name='schema'), name='redoc'),

    # Versioned API (canonical) & unversioned compatibility alias
    path('api/v1/', include((api_v1_patterns, 'v1'))),
    path('api/', include(api_v1_patterns)),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
