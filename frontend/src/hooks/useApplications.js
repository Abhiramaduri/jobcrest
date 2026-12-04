import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import applicationsApi from '../api/applicationsApi';
import toast from 'react-hot-toast';

export const applicationKeys = {
  all: ['applications'],
  myList: () => [...applicationKeys.all, 'my'],
  byJob: (jobId) => [...applicationKeys.all, 'by-job', String(jobId)],
  detail: (appId) => [...applicationKeys.all, 'detail', String(appId)],
  history: (appId) => [...applicationKeys.all, 'history', String(appId)],
  myInterviews: () => ['interviews', 'my'],
  employerInterviews: () => ['interviews', 'employer'],
};

export function useMyApplicationsQuery(enabled = true) {
  return useQuery({
    queryKey: applicationKeys.myList(),
    queryFn: applicationsApi.getMyApplications,
    enabled,
  });
}

export function useWithdrawApplicationMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (appId) => applicationsApi.withdrawApplication(appId),
    onMutate: async (appId) => {
      await queryClient.cancelQueries({ queryKey: applicationKeys.myList() });
      const previousApps = queryClient.getQueryData(applicationKeys.myList());

      queryClient.setQueryData(applicationKeys.myList(), (old) => {
        const list = Array.isArray(old) ? old : old?.results || [];
        const updated = list.map((app) =>
          app.id === appId ? { ...app, status: 'withdrawn' } : app
        );
        return Array.isArray(old) ? updated : { ...(old || {}), results: updated };
      });

      return { previousApps };
    },
    onError: (err, _appId, context) => {
      if (context?.previousApps !== undefined) {
        queryClient.setQueryData(applicationKeys.myList(), context.previousApps);
      }
      toast.error(err?.response?.data?.detail || 'Failed to withdraw application');
    },
    onSuccess: () => {
      toast.success('Application withdrawn successfully');
    },
    onSettled: (_data, _err, appId) => {
      queryClient.invalidateQueries({ queryKey: applicationKeys.myList() });
      queryClient.invalidateQueries({ queryKey: applicationKeys.detail(appId) });
    },
  });
}

export function useJobApplicationsQuery(jobId, enabled = true) {
  return useQuery({
    queryKey: applicationKeys.byJob(jobId),
    queryFn: () => applicationsApi.getApplicationsByJob(jobId),
    enabled: Boolean(jobId) && enabled,
  });
}

export function useApplicationDetailQuery(appId, enabled = true) {
  return useQuery({
    queryKey: applicationKeys.detail(appId),
    queryFn: () => applicationsApi.getApplicationDetail(appId),
    enabled: Boolean(appId) && enabled,
  });
}

export function useApplicationHistoryQuery(appId, enabled = true) {
  return useQuery({
    queryKey: applicationKeys.history(appId),
    queryFn: () => applicationsApi.getApplicationHistory(appId),
    enabled: Boolean(appId) && enabled,
  });
}

export function useUpdateApplicationStatusMutation({ applicationId, jobId } = {}) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ appId, status, notes }) =>
      applicationsApi.updateApplicationStatus(appId || applicationId, status, notes),
    onMutate: async ({ appId, status }) => {
      const targetId = appId || applicationId;
      await queryClient.cancelQueries({ queryKey: applicationKeys.detail(targetId) });
      if (jobId) {
        await queryClient.cancelQueries({ queryKey: applicationKeys.byJob(jobId) });
      }

      const previousDetail = queryClient.getQueryData(applicationKeys.detail(targetId));
      const previousByJob = jobId
        ? queryClient.getQueryData(applicationKeys.byJob(jobId))
        : undefined;

      queryClient.setQueryData(applicationKeys.detail(targetId), (old) =>
        old ? { ...old, status } : old
      );

      if (jobId) {
        queryClient.setQueryData(applicationKeys.byJob(jobId), (old) => {
          const list = Array.isArray(old) ? old : old?.results || [];
          const updated = list.map((app) =>
            app.id === targetId ? { ...app, status } : app
          );
          return Array.isArray(old) ? updated : { ...(old || {}), results: updated };
        });
      }

      return { previousDetail, previousByJob, targetId };
    },
    onError: (err, _vars, context) => {
      if (context?.previousDetail !== undefined) {
        queryClient.setQueryData(
          applicationKeys.detail(context.targetId),
          context.previousDetail
        );
      }
      if (jobId && context?.previousByJob !== undefined) {
        queryClient.setQueryData(
          applicationKeys.byJob(jobId),
          context.previousByJob
        );
      }
      const msg =
        err?.response?.data?.error?.details?.status?.[0] ||
        err?.response?.data?.status?.[0] ||
        err?.response?.data?.detail ||
        'Failed to update status';
      toast.error(msg);
    },
    onSuccess: (updated, { status }) => {
      if (updated) {
        queryClient.setQueryData(applicationKeys.detail(updated.id), updated);
      }
      toast.success(`Candidate status updated to ${status}`);
    },
    onSettled: (_data, _err, { appId }) => {
      const targetId = appId || applicationId;
      queryClient.invalidateQueries({ queryKey: applicationKeys.detail(targetId) });
      queryClient.invalidateQueries({ queryKey: applicationKeys.history(targetId) });
      if (jobId) {
        queryClient.invalidateQueries({ queryKey: applicationKeys.byJob(jobId) });
      }
      queryClient.invalidateQueries({ queryKey: applicationKeys.all });
    },
  });
}

export function useEmployerInterviewsQuery(enabled = true) {
  return useQuery({
    queryKey: applicationKeys.employerInterviews(),
    queryFn: applicationsApi.getEmployerInterviews,
    enabled,
  });
}

export function useMyInterviewsQuery(enabled = true) {
  return useQuery({
    queryKey: applicationKeys.myInterviews(),
    queryFn: applicationsApi.getMyInterviews,
    enabled,
  });
}

export function useEvaluateApplicationAIMatchMutation() {
  return useMutation({
    mutationFn: (appId) => applicationsApi.evaluateApplicationAIMatch(appId),
    onError: (err) => {
      toast.error(err?.response?.data?.detail || 'Failed to run AI candidate evaluation');
    },
  });
}
