import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import companyApi from '../api/companyApi';
import toast from 'react-hot-toast';

export const companyKeys = {
  all: ['companies'],
  list: () => [...companyKeys.all, 'list'],
  detail: (slug) => [...companyKeys.all, 'detail', slug],
  reviews: (slug) => [...companyKeys.all, 'reviews', slug],
  employerProfile: () => ['employer', 'profile'],
};

export function useCompaniesQuery() {
  return useQuery({
    queryKey: companyKeys.list(),
    queryFn: companyApi.getCompanies,
  });
}

export function useCompanyDetailQuery(slug) {
  return useQuery({
    queryKey: companyKeys.detail(slug),
    queryFn: () => companyApi.getCompany(slug),
    enabled: Boolean(slug),
  });
}

export function useCompanyReviewsQuery(slug) {
  return useQuery({
    queryKey: companyKeys.reviews(slug),
    queryFn: () => companyApi.getCompanyReviews(slug),
    enabled: Boolean(slug),
  });
}

export function useCreateCompanyReviewMutation(slug) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) => companyApi.createCompanyReview(slug, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: companyKeys.reviews(slug) });
      queryClient.invalidateQueries({ queryKey: companyKeys.detail(slug) });
      queryClient.invalidateQueries({ queryKey: companyKeys.list() });
      toast.success('Review published! Thank you for sharing your experience.');
    },
    onError: (err) => {
      toast.error(err?.response?.data?.detail || 'Unable to submit review');
    },
  });
}

export function useUpdateCompanyReviewMutation(slug) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ reviewId, payload }) =>
      companyApi.updateCompanyReview(slug, reviewId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: companyKeys.reviews(slug) });
      queryClient.invalidateQueries({ queryKey: companyKeys.detail(slug) });
      queryClient.invalidateQueries({ queryKey: companyKeys.list() });
      toast.success('Review updated');
    },
    onError: (err) => {
      toast.error(err?.response?.data?.detail || 'Unable to update review');
    },
  });
}

export function useDeleteCompanyReviewMutation(slug) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (reviewId) => companyApi.deleteCompanyReview(slug, reviewId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: companyKeys.reviews(slug) });
      queryClient.invalidateQueries({ queryKey: companyKeys.detail(slug) });
      queryClient.invalidateQueries({ queryKey: companyKeys.list() });
      toast.success('Review deleted');
    },
    onError: (err) => {
      toast.error(err?.response?.data?.detail || 'Unable to delete review');
    },
  });
}

export function useMarkReviewHelpfulMutation(slug) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (reviewId) => companyApi.markReviewHelpful(slug, reviewId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: companyKeys.reviews(slug) });
    },
  });
}

export function useEmployerProfileQuery(enabled = true) {
  return useQuery({
    queryKey: companyKeys.employerProfile(),
    queryFn: companyApi.getEmployerProfile,
    enabled,
  });
}
