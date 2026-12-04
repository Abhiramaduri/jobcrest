import uuid
import django_filters
from .models import Job


class JobFilter(django_filters.FilterSet):
    category = django_filters.CharFilter(method='filter_category')
    location = django_filters.CharFilter(field_name='location', lookup_expr='icontains')
    salary_min = django_filters.NumberFilter(field_name='salary_min', lookup_expr='gte')
    salary_max = django_filters.NumberFilter(field_name='salary_max', lookup_expr='lte')
    experience_min = django_filters.NumberFilter(field_name='experience_min', lookup_expr='gte')
    skills = django_filters.CharFilter(method='filter_skills')

    class Meta:
        model = Job
        fields = ['category', 'job_type', 'is_remote', 'location', 'salary_min', 'salary_max', 'experience_min']

    def filter_category(self, queryset, name, value):
        raw = (value or '').strip()
        if not raw:
            return queryset
        try:
            parsed_uuid = uuid.UUID(raw)
            return queryset.filter(category__uuid=parsed_uuid)
        except ValueError:
            pass
        if raw.isdigit():
            return queryset.filter(category_id=int(raw))
        return queryset.filter(category__slug=raw)

    def filter_skills(self, queryset, name, value):
        skill_names = [s.strip() for s in value.split(',') if s.strip()]
        if not skill_names:
            return queryset
        return queryset.filter(skill_required__name__in=skill_names).distinct()
