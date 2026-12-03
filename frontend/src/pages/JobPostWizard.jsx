import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate, Link } from 'react-router-dom';
import { ArrowLeft, Save, Send, ShieldAlert } from 'lucide-react';
import { useCategoriesQuery, useCreateJobMutation } from '../hooks/useJobs';
import { useAllSkillsRepoQuery } from '../hooks/useProfile';
import { useEmployerProfileQuery } from '../hooks/useCompanies';
import Button from '../components/common/Button';
import JobBasicInfoSection from '../components/jobs/wizard/JobBasicInfoSection';
import JobCompensationSection from '../components/jobs/wizard/JobCompensationSection';
import JobDetailsSection from '../components/jobs/wizard/JobDetailsSection';

export const JobPostWizard = () => {
  const navigate = useNavigate();
  const [selectedSkills, setSelectedSkills] = useState([]);

  const { data: categories = [] } = useCategoriesQuery();
  const { data: allSkills = [] } = useAllSkillsRepoQuery();
  const { data: empProfile } = useEmployerProfileQuery();
  const createJobMutation = useCreateJobMutation();

  const isCompanyVerified =
    empProfile && typeof empProfile.company_is_verified === 'boolean'
      ? empProfile.company_is_verified
      : true;

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm({
    defaultValues: {
      title: '',
      category: '',
      job_type: 'full-time',
      experience_min: 2,
      experience_max: 6,
      salary_min: '',
      salary_max: '',
      salary_currency: 'INR',
      location: '',
      is_remote: false,
      vacancies: 1,
      application_deadline: '',
      description: '',
      responsibilities: '',
      requirements: '',
      status: 'published',
    },
  });

  const handleToggleSkill = (skillId) => {
    setSelectedSkills((prev) =>
      prev.includes(skillId) ? prev.filter((id) => id !== skillId) : [...prev, skillId]
    );
  };

  const onSubmit = async (data, customStatus) => {
    const payload = {
      title: data.title,
      category: data.category ? Number(data.category) : null,
      job_type: data.job_type,
      experience_min: Number(data.experience_min) || 0,
      experience_max: data.experience_max ? Number(data.experience_max) : null,
      salary_min: data.salary_min ? Number(data.salary_min) : null,
      salary_max: data.salary_max ? Number(data.salary_max) : null,
      salary_currency: data.salary_currency || 'INR',
      location: data.location || '',
      is_remote: Boolean(data.is_remote),
      vacancies: Number(data.vacancies) || 1,
      skills_required: selectedSkills,
      application_deadline: data.application_deadline || null,
      description: data.description,
      responsibilities: data.responsibilities,
      requirements: data.requirements || '',
      status: customStatus || data.status || 'published',
    };

    try {
      await createJobMutation.mutateAsync(payload);
      navigate('/employer/jobs');
    } catch {
      // Handled by mutation hook
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex items-center justify-between">
        <Link
          to="/employer/jobs"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-muted hover:text-wine-deep transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Requisitions
        </Link>
      </div>

      <div className="bg-white rounded-3xl border border-sand-border p-6 sm:p-10 shadow-wine-md space-y-8">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-wine-burgundy">
            Position Publishing Wizard
          </span>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-wine-deep mt-1">
            Create Job Requisition
          </h1>
          <p className="text-xs sm:text-sm text-ink-muted mt-1">
            Author a high-impact role description to attract elite talent.
          </p>
        </div>

        <form className="space-y-6">
          <JobBasicInfoSection
            register={register}
            errors={errors}
            categories={categories}
          />

          <JobCompensationSection
            register={register}
            watch={watch}
            setValue={setValue}
          />

          <JobDetailsSection
            register={register}
            errors={errors}
            allSkills={allSkills}
            selectedSkills={selectedSkills}
            onToggleSkill={handleToggleSkill}
          />

          {!isCompanyVerified && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 flex items-start gap-2.5 text-xs text-amber-900">
              <ShieldAlert className="w-4 h-4 text-amber-700 flex-shrink-0 mt-0.5" />
              <span>
                Your company is currently pending admin verification. You can save this job as a{' '}
                <strong>Draft</strong> now, and publish it live once verified.
              </span>
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-6 border-t border-sand-border">
            <Button
              type="button"
              variant="outline"
              size="md"
              icon={Save}
              isLoading={createJobMutation.isPending}
              onClick={handleSubmit((data) => onSubmit(data, 'draft'))}
            >
              Save as Draft
            </Button>
            <Button
              type="button"
              variant="primary"
              size="md"
              icon={Send}
              disabled={!isCompanyVerified}
              isLoading={createJobMutation.isPending}
              onClick={handleSubmit((data) => onSubmit(data, 'published'))}
            >
              Publish Job Live
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default JobPostWizard;
