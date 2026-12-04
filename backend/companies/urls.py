from django.urls import path
from . import views

urlpatterns = [
    path('companies/', views.company_list_create_view, name='company-list-create'),
    path('companies/pending/', views.pending_companies_view, name='company-pending-list'),
    path('companies/<slug:slug>/', views.company_detail_view, name='company-detail'),
    path('companies/<slug:slug>/verify/', views.company_verify_view, name='company-verify'),
    path('companies/<slug:slug>/recruiters/', views.company_recruiters_view, name='company-recruiters'),
    path('companies/<slug:slug>/reviews/', views.company_review_list_create_view, name='company-reviews'),
    path('companies/<slug:slug>/reviews/<str:pk>/', views.company_review_detail_view, name='company-review-detail'),
    path('companies/<slug:slug>/reviews/<str:pk>/helpful/', views.company_review_helpful_view, name='company-review-helpful'),
    path('employers/profile/', views.employer_profile_view, name='employer-profile'),
    path('employer/profile/', views.employer_profile_view, name='employer-profile-singular'),
]
