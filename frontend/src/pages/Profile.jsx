import React, { useState, useEffect, useMemo } from 'react';
import { Plus } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import {
  profileKeys,
  useAddEducationMutation,
  useAddExperienceMutation,
  useEducationQuery,
  useExperienceQuery,
  useProfileQuery,
  useProfileSkillsQuery,
  useUpdateProfileMutation,
} from '../hooks/useProfile';
import Button from '../components/common/Button';
import ResumeUploader from '../components/profile/ResumeUploader';
import EducationCard from '../components/profile/EducationCard';
import ExperienceCard from '../components/profile/ExperienceCard';
import SkillsEditor from '../components/profile/SkillsEditor';
import ProfileHeaderCard from '../components/profile/ProfileHeaderCard';
import BasicProfileForm from '../components/profile/BasicProfileForm';
import AddEducationModal from '../components/profile/AddEducationModal';
import AddExperienceModal from '../components/profile/AddExperienceModal';
import CoverLetterTemplatesCard from '../components/profile/CoverLetterTemplatesCard';

export const Profile = () => {
  const queryClient = useQueryClient();
  const { data: serverProfile, isLoading } = useProfileQuery();
  const { data: educations = [] } = useEducationQuery();
  const { data: experiences = [] } = useExperienceQuery();
  const { data: skills = [] } = useProfileSkillsQuery();

  const updateProfileMutation = useUpdateProfileMutation();
  const addEducationMutation = useAddEducationMutation();
  const addExperienceMutation = useAddExperienceMutation();

  const [draftProfile, setDraftProfile] = useState(null);
  const [isAddEduOpen, setIsAddEduOpen] = useState(false);
  const [isAddExpOpen, setIsAddExpOpen] = useState(false);

  useEffect(() => {
    if (serverProfile) {
      setDraftProfile(serverProfile);
    }
  }, [serverProfile]);

  const profile = draftProfile || serverProfile;

  const completenessItems = useMemo(() => {
    return [
      {
        key: 'full_name',
        label: 'Full Name',
        points: 15,
        completed: Boolean(profile?.full_name?.trim()),
        sectionId: 'profile-basic',
      },
      {
        key: 'headline',
        label: 'Headline',
        points: 15,
        completed: Boolean(profile?.headline?.trim()),
        sectionId: 'profile-basic',
      },
      {
        key: 'bio',
        label: 'Executive Bio',
        points: 15,
        completed: Boolean(profile?.bio?.trim()),
        sectionId: 'profile-basic',
      },
      {
        key: 'location',
        label: 'Location',
        points: 5,
        completed: Boolean(profile?.location?.trim()),
        sectionId: 'profile-basic',
      },
      {
        key: 'resume',
        label: 'Resume Upload',
        points: 20,
        completed: Boolean(profile?.resume),
        sectionId: 'profile-resume',
      },
      {
        key: 'skills',
        label: 'Core Skills',
        points: 10,
        completed: skills.length > 0,
        sectionId: 'profile-skills',
      },
      {
        key: 'experience',
        label: 'Experience',
        points: 10,
        completed: experiences.length > 0,
        sectionId: 'profile-experience',
      },
      {
        key: 'education',
        label: 'Education',
        points: 10,
        completed: educations.length > 0,
        sectionId: 'profile-education',
      },
    ];
  }, [profile, educations.length, experiences.length, skills.length]);

  const completeness = useMemo(() => {
    const score = completenessItems.reduce(
      (sum, item) => (item.completed ? sum + item.points : sum),
      0
    );
    return Math.min(score, 100);
  }, [completenessItems]);

  const handleJumpToSection = (sectionId) => {
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const refreshProfileAll = () => {
    queryClient.invalidateQueries({ queryKey: profileKeys.all });
  };

  const handleFieldChange = (patch) => {
    setDraftProfile((prev) => ({ ...(prev || {}), ...patch }));
  };

  const handleUpdateBasicProfile = (e) => {
    e.preventDefault();
    if (!profile) return;
    updateProfileMutation.mutate({
      full_name: profile.full_name,
      headline: profile.headline,
      bio: profile.bio,
      location: profile.location,
      experience_years: profile.experience_years || 0,
      current_ctc: profile.current_ctc || null,
      expected_ctc: profile.expected_ctc || null,
      linkedin_url: profile.linkedin_url,
      github_url: profile.github_url,
      is_open_to_work: profile.is_open_to_work,
    });
  };

  const handleAddEducation = async (payload) => {
    try {
      await addEducationMutation.mutateAsync(payload);
      return true;
    } catch {
      return false;
    }
  };

  const handleAddExperience = async (payload) => {
    try {
      await addExperienceMutation.mutateAsync(payload);
      return true;
    } catch {
      return false;
    }
  };

  if (isLoading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-16 space-y-6">
        <div className="h-32 bg-white rounded-2xl border border-sand-border skeleton" />
        <div className="h-96 bg-white rounded-2xl border border-sand-border skeleton" />
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <ProfileHeaderCard
        profile={profile}
        completeness={completeness}
        completenessItems={completenessItems}
        onJumpToSection={handleJumpToSection}
        onToggleOpenToWork={(checked) => handleFieldChange({ is_open_to_work: checked })}
      />

      <BasicProfileForm
        profile={profile}
        onChange={handleFieldChange}
        onSubmit={handleUpdateBasicProfile}
        isSaving={updateProfileMutation.isPending}
      />

      {/* Resume Management */}
      <section
        id="profile-resume"
        className="scroll-mt-24 bg-white rounded-3xl border border-sand-border p-6 sm:p-8 shadow-wine-sm space-y-4"
      >
        <div>
          <h3 className="font-display text-xl font-bold text-wine-deep">
            Resume & Portfolio Document
          </h3>
          <p className="text-xs text-ink-muted mt-0.5">
            Attach your verified PDF resume for instant 1-click job submissions
          </p>
        </div>
        <ResumeUploader
          resumeUrl={profile?.resume}
          onUploadSuccess={refreshProfileAll}
        />
      </section>

      {/* Skills Tag Cloud Section */}
      <section
        id="profile-skills"
        className="scroll-mt-24 bg-white rounded-3xl border border-sand-border p-6 sm:p-8 shadow-wine-sm space-y-4"
      >
        <div>
          <h3 className="font-display text-xl font-bold text-wine-deep">
            Core Skills & Domain Expertise
          </h3>
          <p className="text-xs text-ink-muted mt-0.5">
            Add skills to receive personalized AI job recommendations matching your profile
          </p>
        </div>
        <SkillsEditor skills={skills} onRefresh={refreshProfileAll} />
      </section>

      {/* Work Experience Section */}
      <section
        id="profile-experience"
        className="scroll-mt-24 bg-white rounded-3xl border border-sand-border p-6 sm:p-8 shadow-wine-sm space-y-4"
      >
        <div className="flex items-center justify-between pb-2 border-b border-sand-border">
          <div>
            <h3 className="font-display text-xl font-bold text-wine-deep">
              Work Experience Timeline
            </h3>
            <p className="text-xs text-ink-muted mt-0.5">
              Highlight professional roles, contributions, and leadership
            </p>
          </div>
          <Button variant="outline" size="sm" icon={Plus} onClick={() => setIsAddExpOpen(true)}>
            Add Experience
          </Button>
        </div>
        <div className="space-y-3">
          {experiences.length === 0 ? (
            <p className="text-xs text-ink-subtle italic py-2">
              No work experience added yet. Click 'Add Experience' to showcase your career timeline.
            </p>
          ) : (
            experiences.map((exp) => (
              <ExperienceCard key={exp.id} experience={exp} onRefresh={refreshProfileAll} />
            ))
          )}
        </div>
      </section>

      {/* Education Section */}
      <section
        id="profile-education"
        className="scroll-mt-24 bg-white rounded-3xl border border-sand-border p-6 sm:p-8 shadow-wine-sm space-y-4"
      >
        <div className="flex items-center justify-between pb-2 border-b border-sand-border">
          <div>
            <h3 className="font-display text-xl font-bold text-wine-deep">
              Education & Academics
            </h3>
            <p className="text-xs text-ink-muted mt-0.5">
              Degrees, universities, fields of study, and honors
            </p>
          </div>
          <Button variant="outline" size="sm" icon={Plus} onClick={() => setIsAddEduOpen(true)}>
            Add Education
          </Button>
        </div>
        <div className="space-y-3">
          {educations.length === 0 ? (
            <p className="text-xs text-ink-subtle italic py-2">
              No academic records recorded. Click 'Add Education' to include your degrees.
            </p>
          ) : (
            educations.map((edu) => (
              <EducationCard key={edu.id} education={edu} onRefresh={refreshProfileAll} />
            ))
          )}
        </div>
      </section>

      <CoverLetterTemplatesCard />

      <AddEducationModal
        isOpen={isAddEduOpen}
        onClose={() => setIsAddEduOpen(false)}
        onAdd={handleAddEducation}
        isSubmitting={addEducationMutation.isPending}
      />
      <AddExperienceModal
        isOpen={isAddExpOpen}
        onClose={() => setIsAddExpOpen(false)}
        onAdd={handleAddExperience}
        isSubmitting={addExperienceMutation.isPending}
      />
    </div>
  );
};

export default Profile;
