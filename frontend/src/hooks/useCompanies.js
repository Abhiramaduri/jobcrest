import { useQuery } from '@tanstack/react-query';
import companyApi from '../api/companyApi';

export const companyKeys = {
  all: ['companies'],
  list: () => [...companyKeys.all, 'list'],
  detail: (slug) => [...companyKeys.all, 'detail', slug],
  employerProfile: () => ['employer', 'profile'],
};

export function useCompaniesQuery() {
  return useQuery({
    queryKey: companyKeys.list(),
    queryFn: companyApi.getCompanies,
  });
}

export function useEmployerProfileQuery(enabled = true) {
  return useQuery({
    queryKey: companyKeys.employerProfile(),
    queryFn: companyApi.getEmployerProfile,
    enabled,
  });
}
