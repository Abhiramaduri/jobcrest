import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import profileApi from '../api/profileApi';
import toast from 'react-hot-toast';

export const profileKeys = {
  all: ['profile'],
  detail: () => [...profileKeys.all, 'detail'],
  education: () => [...profileKeys.all, 'education'],
  experience: () => [...profileKeys.all, 'experience'],
  skills: () => [...profileKeys.all, 'skills'],
  allSkillsRepo: () => ['skills-repo'],
};

export function useProfileQuery() {
  return useQuery({
    queryKey: profileKeys.detail(),
    queryFn: profileApi.getProfile,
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
      toast.success('Experience added');
    },
    onError: () => {
      toast.error('Failed to add experience');
    },
  });
}
