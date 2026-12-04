import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate, Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Save,
  Send,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import {
  useCategoriesQuery,
  useCheckJobQualityMutation,
  useCreateJobMutation,
  useGenerateJobDescriptionMutation,
} from '../hooks/useJobs';
import { useAllSkillsRepoQuery } from '../hooks/useProfile';
import { useEmployerProfileQuery } from '../hooks/useCompanies';
import Button from '../components/common/Button';
import JobBasicInfoSection from '../components/jobs/wizard/JobBasicInfoSection';
import JobCompensationSection from '../components/jobs/wizard/JobCompensationSection';
import JobDetailsSection from '../components/jobs/wizard/JobDetailsSection';
import toast from 'react-hot-toast';

export const JobPostWizard = () => {
  const navigate = useNavigate();
  const [selectedSkills, setSelectedSkills] = useState([]);
  const [qualityReport, setQualityReport] = useState(null);
  const [allowDuplicate, setAllowDuplicate] = useState(false);

  const { data: categories = [] } = useCategoriesQuery();
  const { data: allSkills = [] } = useAllSkillsRepoQuery();
  const { data: empProfile } = useEmployerProfileQuery();
  const createJobMutation = useCreateJobMutation();
  const generateJDMutation = useGenerateJobDescriptionMutation();
  const checkQualityMutation = useCheckJobQualityMutation();

  const isCompanyVerified =
    empProfile && typeof empProfile.company_is_verified === 'boolean'
      ? empProfile.company_is_verified
      : true;

  const {
    register,
    handleSubmit,
    watch,
    getValues,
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

  const handleGenerateWithAI = async (notes) => {
    const vals = getValues();
    if (!vals.title?.trim()) {
      toast.error('Please enter a Job Title first so AI can tailor the description.');
      return;
    }
    try {
      const result = await generateJDMutation.mutateAsync({
        title: vals.title,
        category: vals.category || null,
        job_type: vals.job_type,
        location: vals.location,
        is_remote: Boolean(vals.is_remote),
        experience_min: Number(vals.experience_min) || 0,
        experience_max: vals.experience_max ? Number(vals.experience_max) : null,
        skills_required: selectedSkills,
        notes,
      });
      if (result?.description) {
        setValue('description', result.description, { shouldValidate: true, shouldDirty: true });
      }
      if (result?.responsibilities) {
        setValue('responsibilities', result.responsibilities, { shouldValidate: true, shouldDirty: true });
      }
      if (result?.requirements) {
        setValue('requirements', result.requirements, { shouldValidate: true, shouldDirty: true });
      }
      const modeLabel = result?.ai_meta?.used_llm
        ? `Generated via ${result.ai_meta.provider} (${result.ai_meta.model})`
        : 'Generated smart draft';
      toast.success(modeLabel);
    } catch {
      // handled by mutation
    }
  };

  const handleRunQualityCheck = async () => {
    const vals = getValues();
    if (!vals.title?.trim()) {
      toast.error('Enter a Job Title first to run duplicate & spam detection.');
      return;
    }
    try {
      const report = await checkQualityMutation.mutateAsync({
        title: vals.title,
        description: vals.description,
        responsibilities: vals.responsibilities,
        requirements: vals.requirements,
      });
      setQualityReport(report);
      if (report.warnings?.length === 0) {
        toast.success('Quality check passed: no duplicate or spam signals detected.');
      } else {
        toast('Quality scan flagged warnings — please review before publishing.', { icon: '⚠️' });
      }
    } catch {
      // handled by mutation
    }
  };

  const onSubmit = async (data, customStatus) => {
    const payload = {
      title: data.title,
      category: data.category || null,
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
      allow_duplicate: allowDuplicate,
    };

    try {
      await createJobMutation.mutateAsync(payload);
      navigate('/employer/jobs');
    } catch (err) {
      const qr = err?.response?.data?.quality_report;
      if (qr) {
        setQualityReport(qr);
      }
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
            Author a high-impact role description with AI assistance and automated duplicate/spam protection.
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
            onGenerateAI={handleGenerateWithAI}
            isGeneratingAI={generateJDMutation.isPending}
          />

          {/* Duplicate & Spam Quality Check Banner */}
          {qualityReport && (
            <div
              className={`rounded-2xl border p-4 space-y-2 text-xs ${
                qualityReport.is_spam
                  ? 'border-rose-300 bg-rose-50 text-rose-900'
                  : qualityReport.is_duplicate
                  ? 'border-amber-300 bg-amber-50 text-amber-900'
                  : 'border-emerald-200 bg-emerald-50/70 text-emerald-900'
              }`}
            >
              <div className="flex items-center gap-2 font-bold">
                {qualityReport.warnings?.length > 0 ? (
                  <>
                    <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                    <span>
                      Quality & Trust Scan ({qualityReport.risk_level?.toUpperCase()} Risk)
                    </span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-status-success flex-shrink-0" />
                    <span>Quality Check Passed — Clean & Original Posting</span>
                  </>
                )}
              </div>
              {qualityReport.warnings?.length > 0 && (
                <ul className="list-disc pl-5 space-y-0.5">
                  {qualityReport.warnings.map((w, idx) => (
                    <li key={idx}>{w}</li>
                  ))}
                </ul>
              )}
              {qualityReport.is_duplicate && !qualityReport.is_spam && (
                <label className="flex items-center gap-2 pt-1 font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowDuplicate}
                    onChange={(e) => setAllowDuplicate(e.target.checked)}
                    className="rounded accent-wine-deep"
                  />
                  <span>I confirm this is a distinct opening (allow similar requisition)</span>
                </label>
              )}
            </div>
          )}

          {!isCompanyVerified && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 flex items-start gap-2.5 text-xs text-amber-900">
              <ShieldAlert className="w-4 h-4 text-amber-700 flex-shrink-0 mt-0.5" />
              <span>
                Your company is currently pending admin verification. You can save this job as a{' '}
                <strong>Draft</strong> now, and publish it live once verified.
              </span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-6 border-t border-sand-border">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              icon={ShieldCheck}
              isLoading={checkQualityMutation.isPending}
              onClick={handleRunQualityCheck}
            >
              Scan for Spam & Duplicates
            </Button>

            <div className="flex items-center gap-3">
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
          </div>
        </form>
      </div>
    </div>
  );
};

export default JobPostWizard;
