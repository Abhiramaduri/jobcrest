import { useState, useMemo } from 'react';
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import jobsApi from '../api/jobsApi';
import toast from 'react-hot-toast';

export const jobKeys = {
  all: ['jobs'],
  lists: () => [...jobKeys.all, 'list'],
  list: (filters) => [...jobKeys.lists(), filters],
  detail: (slug) => [...jobKeys.all, 'detail', slug],
  saved: () => [...jobKeys.all, 'saved'],
  alerts: () => [...jobKeys.all, 'alerts'],
  recommended: () => [...jobKeys.all, 'recommended'],
  myPostings: () => [...jobKeys.all, 'my-postings'],
  categories: () => [...jobKeys.all, 'categories'],
};

const normalizeSavedArray = (data) =>
  Array.isArray(data) ? data : data?.results || [];

export function useJobsQuery(filters = {}) {
  return useQuery({
    queryKey: jobKeys.list(filters),
    queryFn: () => jobsApi.getJobs(filters),
    placeholderData: keepPreviousData,
  });
}

export function useJobDetailQuery(slug) {
  return useQuery({
    queryKey: jobKeys.detail(slug),
    queryFn: () => jobsApi.getJobDetail(slug),
    enabled: Boolean(slug),
  });
}

export function useSavedJobsQuery(enabled = true) {
  return useQuery({
    queryKey: jobKeys.saved(),
    queryFn: jobsApi.getSavedJobs,
    enabled,
  });
}

export function useToggleSaveJobMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ job, isSaved }) => {
      if (isSaved) {
        await jobsApi.unsaveJob(job.slug);
        return { action: 'unsaved', slug: job.slug };
      }
      const data = await jobsApi.saveJob(job.slug);
      return { action: 'saved', slug: job.slug, data };
    },
    onMutate: async ({ job, isSaved }) => {
      await queryClient.cancelQueries({ queryKey: jobKeys.saved() });
      const previousSaved = queryClient.getQueryData(jobKeys.saved());

      queryClient.setQueryData(jobKeys.saved(), (old) => {
        const current = normalizeSavedArray(old);
        if (isSaved) {
          const next = current.filter((item) => item.job?.slug !== job.slug);
          return Array.isArray(old) ? next : { ...(old || {}), results: next };
        }
        if (current.some((item) => item.job?.slug === job.slug)) {
          return old;
        }
        const optimisticItem = {
          id: `optimistic-${job.slug}`,
          job,
          saved_at: new Date().toISOString(),
        };
        const next = [optimisticItem, ...current];
        return Array.isArray(old) || !old ? next : { ...old, results: next };
      });

      return { previousSaved };
    },
    onError: (err, _vars, context) => {
      if (context?.previousSaved !== undefined) {
        queryClient.setQueryData(jobKeys.saved(), context.previousSaved);
      }
      toast.error(err?.response?.data?.detail || 'Failed to update saved job');
    },
    onSuccess: ({ action }) => {
      toast.success(
        action === 'unsaved' ? 'Removed from saved list' : 'Job saved successfully'
      );
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: jobKeys.saved() });
    },
  });
}

export function useCategoriesQuery() {
  return useQuery({
    queryKey: jobKeys.categories(),
    queryFn: jobsApi.getCategories,
    staleTime: 10 * 60 * 1000,
  });
}

export function useCreateJobMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload) => jobsApi.createJob(payload),
    onSuccess: (_data, payload) => {
      toast.success(
        payload.status === 'draft'
          ? 'Draft requisition saved successfully!'
          : 'Opportunity published live on JobCrest!'
      );
      queryClient.invalidateQueries({ queryKey: jobKeys.myPostings() });
      queryClient.invalidateQueries({ queryKey: jobKeys.lists() });
    },
    onError: (err) => {
      toast.error(
        err?.response?.data?.detail ||
          err?.response?.data?.title?.[0] ||
          'Failed to save job posting. Please check your inputs.'
      );
    },
  });
}

export function useMyPostingsQuery(enabled = true) {
  return useQuery({
    queryKey: jobKeys.myPostings(),
    queryFn: jobsApi.getMyPostings,
    enabled,
  });
}

export function useUpdateJobStatusMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ slug, status }) => jobsApi.updateJobStatus(slug, status),
    onMutate: async ({ slug, status }) => {
      await queryClient.cancelQueries({ queryKey: jobKeys.myPostings() });
      const previousPostings = queryClient.getQueryData(jobKeys.myPostings());

      queryClient.setQueryData(jobKeys.myPostings(), (old) => {
        const list = Array.isArray(old) ? old : old?.results || [];
        const updated = list.map((j) => (j.slug === slug ? { ...j, status } : j));
        return Array.isArray(old) ? updated : { ...(old || {}), results: updated };
      });

      return { previousPostings };
    },
    onError: (err, _vars, context) => {
      if (context?.previousPostings !== undefined) {
        queryClient.setQueryData(jobKeys.myPostings(), context.previousPostings);
      }
      toast.error(err?.response?.data?.detail || 'Failed to update status');
    },
    onSuccess: (_data, { status }) => {
      toast.success(`Job status changed to ${status}`);
    },
    onSettled: (_data, _err, { slug }) => {
      queryClient.invalidateQueries({ queryKey: jobKeys.myPostings() });
      queryClient.invalidateQueries({ queryKey: jobKeys.lists() });
      queryClient.invalidateQueries({ queryKey: jobKeys.detail(slug) });
    },
  });
}

export function useCloseJobMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (slug) => jobsApi.deleteJob(slug),
    onMutate: async (slug) => {
      await queryClient.cancelQueries({ queryKey: jobKeys.myPostings() });
      const previousPostings = queryClient.getQueryData(jobKeys.myPostings());

      queryClient.setQueryData(jobKeys.myPostings(), (old) => {
        const list = Array.isArray(old) ? old : old?.results || [];
        const updated = list.map((j) =>
          j.slug === slug ? { ...j, status: 'closed' } : j
        );
        return Array.isArray(old) ? updated : { ...(old || {}), results: updated };
      });

      return { previousPostings };
    },
    onError: (err, _slug, context) => {
      if (context?.previousPostings !== undefined) {
        queryClient.setQueryData(jobKeys.myPostings(), context.previousPostings);
      }
      toast.error(err?.response?.data?.detail || 'Failed to close job posting');
    },
    onSuccess: () => {
      toast.success('Job posting closed');
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: jobKeys.myPostings() });
      queryClient.invalidateQueries({ queryKey: jobKeys.lists() });
    },
  });
}

export function useJobAlertsQuery(enabled = true) {
  return useQuery({
    queryKey: jobKeys.alerts(),
    queryFn: jobsApi.getJobAlerts,
    enabled,
  });
}

export function useCreateJobAlertMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) => jobsApi.createJobAlert(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: jobKeys.alerts() });
      toast.success('Job alert saved! Daily matching roles will be emailed to you.');
    },
    onError: (err) => {
      toast.error(err?.response?.data?.detail || 'Failed to save job alert');
    },
  });
}

export function useUpdateJobAlertMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }) => jobsApi.updateJobAlert(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: jobKeys.alerts() });
      toast.success('Job alert updated');
    },
    onError: (err) => {
      toast.error(err?.response?.data?.detail || 'Failed to update job alert');
    },
  });
}

export function useDeleteJobAlertMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id) => jobsApi.deleteJobAlert(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: jobKeys.alerts() });
      toast.success('Job alert deleted');
    },
    onError: (err) => {
      toast.error(err?.response?.data?.detail || 'Failed to delete job alert');
    },
  });
}

export function useRecommendedJobsQuery(enabled = true) {
  return useQuery({
    queryKey: jobKeys.recommended(),
    queryFn: jobsApi.getRecommendedJobs,
    enabled,
  });
}

export function useGenerateJobDescriptionMutation() {
  return useMutation({
    mutationFn: (payload) => jobsApi.generateJobDescription(payload),
    onError: (err) => {
      toast.error(err?.response?.data?.detail || 'Failed to generate job description');
    },
  });
}

export function useCheckJobQualityMutation() {
  return useMutation({
    mutationFn: (payload) => jobsApi.checkJobQuality(payload),
    onError: (err) => {
      toast.error(err?.response?.data?.detail || 'Failed to run quality check');
    },
  });
}

export function useJobs(initialFilters = {}) {
  const [filters, setFilters] = useState(initialFilters);
  const { data, isLoading, error, refetch } = useJobsQuery(filters);
  const { data: savedData } = useSavedJobsQuery(false);
  const toggleMutation = useToggleSaveJobMutation();

  const jobs = useMemo(
    () => (Array.isArray(data) ? data : data?.results || []),
    [data]
  );

  const savedJobIds = useMemo(() => {
    const list = normalizeSavedArray(savedData);
    return new Set(list.map((item) => item.job?.slug || item.job?.id).filter(Boolean));
  }, [savedData]);

  const updateFilters = (newFilters) => {
    setFilters((prev) => ({ ...prev, ...newFilters }));
  };

  const resetFilters = () => {
    setFilters({});
  };

  const toggleSaveJob = (job) => {
    const isSaved = savedJobIds.has(job.slug || job.id);
    return toggleMutation.mutateAsync({ job, isSaved });
  };

  return {
    jobs,
    isLoading,
    error: error?.response?.data?.detail || (error ? 'Failed to load jobs.' : null),
    filters,
    updateFilters,
    resetFilters,
    refetch,
    savedJobIds,
    toggleSaveJob,
  };
}

export default useJobs;
