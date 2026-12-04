import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import profileApi from '../api/profileApi';
import toast from 'react-hot-toast';

export const profileKeys = {
  all: ['profile'],
  detail: () => [...profileKeys.all, 'detail'],
  education: () => [...profileKeys.all, 'education'],
  experience: () => [...profileKeys.all, 'experience'],
  skills: () => [...profileKeys.all, 'skills'],
  coverLetters: () => [...profileKeys.all, 'cover-letters'],
  starterCoverLetters: () => ['starter-cover-letters'],
  allSkillsRepo: () => ['skills-repo'],
};

export function useProfileQuery(enabled = true) {
  return useQuery({
    queryKey: profileKeys.detail(),
    queryFn: profileApi.getProfile,
    enabled,
  });
}

export function useEducationQuery() {
  return useQuery({
    queryKey: profileKeys.education(),
    queryFn: profileApi.getEducation,
  });
}

export function useExperienceQuery() {
  return useQuery({
    queryKey: profileKeys.experience(),
    queryFn: profileApi.getExperience,
  });
}

export function useProfileSkillsQuery() {
  return useQuery({
    queryKey: profileKeys.skills(),
    queryFn: profileApi.getSkills,
  });
}

export function useAllSkillsRepoQuery() {
  return useQuery({
    queryKey: profileKeys.allSkillsRepo(),
    queryFn: profileApi.getAllSkillsRepo,
    staleTime: 10 * 60 * 1000,
  });
}

export function useStarterCoverLetterTemplatesQuery() {
  return useQuery({
    queryKey: profileKeys.starterCoverLetters(),
    queryFn: profileApi.getCoverLetterStarterTemplates,
    staleTime: 30 * 60 * 1000,
  });
}

export function useCoverLetterTemplatesQuery(enabled = true) {
  return useQuery({
    queryKey: profileKeys.coverLetters(),
    queryFn: profileApi.getCoverLetterTemplates,
    enabled,
  });
}

export function useCreateCoverLetterTemplateMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) => profileApi.createCoverLetterTemplate(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: profileKeys.coverLetters() });
      toast.success('Cover letter template saved!');
    },
    onError: (err) => {
      toast.error(err?.response?.data?.detail || 'Failed to save cover letter template');
    },
  });
}

export function useDeleteCoverLetterTemplateMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id) => profileApi.deleteCoverLetterTemplate(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: profileKeys.coverLetters() });
      toast.success('Cover letter template removed');
    },
    onError: () => {
      toast.error('Failed to delete template');
    },
  });
}

export function useUpdateProfileMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data) => profileApi.updateProfile(data),
    onSuccess: (updated) => {
      queryClient.setQueryData(profileKeys.detail(), updated);
      toast.success('Profile details updated successfully');
    },
    onError: (err) => {
      toast.error(err?.response?.data?.detail || 'Failed to update profile');
    },
  });
}

export function useAddEducationMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) => profileApi.addEducation(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: profileKeys.education() });
      queryClient.invalidateQueries({ queryKey: profileKeys.detail() });
      toast.success('Education added');
    },
    onError: () => {
      toast.error('Failed to add education');
    },
  });
}

export function useAddExperienceMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) => profileApi.addExperience(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: profileKeys.experience() });
      queryClient.invalidateQueries({ queryKey: profileKeys.detail() });
      toast.success('Experience added');
    },
    onError: () => {
      toast.error('Failed to add experience');
    },
  });
}
