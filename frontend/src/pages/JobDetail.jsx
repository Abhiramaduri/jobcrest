import React, { useState, useMemo } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Briefcase } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import {
  useJobDetailQuery,
  useJobsQuery,
  useSavedJobsQuery,
  useToggleSaveJobMutation,
} from '../hooks/useJobs';
import { useProfileQuery } from '../hooks/useProfile';
import { applicationKeys, useMyApplicationsQuery } from '../hooks/useApplications';
import { useAuth } from '../context/AuthContext';
import applicationsApi from '../api/applicationsApi';
import Button from '../components/common/Button';
import ApplyModal from '../components/jobs/ApplyModal';
import ReportModal from '../components/common/ReportModal';
import JobHeroCard from '../components/jobs/detail/JobHeroCard';
import JobDescriptionSections from '../components/jobs/detail/JobDescriptionSections';
import JobSidebar from '../components/jobs/detail/JobSidebar';
import { getCurrency, formatSalaryWithCurrency } from '../utils/currencies';
import toast from 'react-hot-toast';

export const JobDetail = () => {
  const { slug } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { isAuthenticated, isJobSeeker } = useAuth();

  const [isApplyModalOpen, setIsApplyModalOpen] = useState(false);
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [isOneClickApplying, setIsOneClickApplying] = useState(false);

  const { data: job, isLoading } = useJobDetailQuery(slug);
  const { data: categorySimilarData } = useJobsQuery(
    job?.category?.id ? { category: job.category.id, page_size: 8 } : { page_size: 8 }
  );
  const { data: fallbackJobsData } = useJobsQuery({ page_size: 12 });
  const { data: savedData } = useSavedJobsQuery(
    Boolean(isAuthenticated && isJobSeeker)
  );
  const { data: seekerProfile } = useProfileQuery(
    Boolean(isAuthenticated && isJobSeeker)
  );
  const { data: myApplicationsData } = useMyApplicationsQuery(
    Boolean(isAuthenticated && isJobSeeker)
  );
  const toggleSaveMutation = useToggleSaveJobMutation();

  const recommendedJobs = useMemo(() => {
    if (!job) return [];
    const primaryList = Array.isArray(categorySimilarData)
      ? categorySimilarData
      : categorySimilarData?.results || [];
    const fallbackList = Array.isArray(fallbackJobsData)
      ? fallbackJobsData
      : fallbackJobsData?.results || [];

    const bySlug = new Map();
    [...primaryList, ...fallbackList].forEach((candidate) => {
      if (!candidate?.slug || candidate.slug === slug || bySlug.has(candidate.slug)) {
        return;
      }
      let score = 0;
      if (job.category?.name && candidate.category_name === job.category.name) {
        score += 4;
      }
      if (job.job_type && candidate.job_type === job.job_type) {
        score += 2;
      }
      if (job.is_remote !== undefined && candidate.is_remote === job.is_remote) {
        score += 1;
      }
      if (
        job.location &&
        candidate.location &&
        candidate.location.toLowerCase().includes(job.location.toLowerCase())
      ) {
        score += 2;
      }
      bySlug.set(candidate.slug, { item: candidate, score });
    });

    return Array.from(bySlug.values())
      .sort((a, b) => b.score - a.score)
      .slice(0, 4)
      .map((entry) => entry.item);
  }, [job, categorySimilarData, fallbackJobsData, slug]);

  const isSaved = useMemo(() => {
    if (!job?.slug || !savedData) return false;
    const list = Array.isArray(savedData) ? savedData : savedData.results || [];
    return list.some((item) => item.job?.slug === job.slug);
  }, [savedData, job?.slug]);

  const hasApplied = useMemo(() => {
    if (!job || !myApplicationsData) return false;
    const list = Array.isArray(myApplicationsData)
      ? myApplicationsData
      : myApplicationsData.results || [];
    return list.some(
      (app) => app.job_slug === job.slug || String(app.job) === String(job.id)
    );
  }, [myApplicationsData, job]);

  const canOneClickApply = Boolean(
    isAuthenticated && isJobSeeker && seekerProfile?.resume && !hasApplied
  );

  const handleOneClickApply = async () => {
    if (!job?.id) return;
    setIsOneClickApplying(true);
    try {
      await applicationsApi.applyToJob({
        job: job.id,
        use_profile_resume: true,
      });
      await queryClient.invalidateQueries({ queryKey: applicationKeys.myList() });
      toast.success(`1-Click Application submitted for ${job.title}!`);
    } catch (err) {
      const detail =
        err?.response?.data?.non_field_errors?.[0] ||
        err?.response?.data?.detail ||
        err?.response?.data?.resume?.[0] ||
        'Unable to submit 1-click application.';
      toast.error(detail);
    } finally {
      setIsOneClickApplying(false);
    }
  };

  const handleToggleSave = () => {
    if (!isAuthenticated) {
      toast.error('Please sign in to save opportunities');
      return;
    }
    if (!isJobSeeker) {
      toast.error('Only job seekers can bookmark opportunities');
      return;
    }
    if (!job) return;
    toggleSaveMutation.mutate({ job, isSaved });
  };

  const handleApplyClick = () => {
    if (!isAuthenticated) {
      navigate(`/login?redirect=/jobs/${slug}`);
      return;
    }
    if (!isJobSeeker) {
      toast.error('Employers cannot apply for jobs. Please use a Job Seeker account.');
      return;
    }
    setIsApplyModalOpen(true);
  };

  const handleShare = () => {
    navigator.clipboard.writeText(window.location.href);
    toast.success('Link copied to clipboard!');
  };

  if (isLoading) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-16">
        <div className="h-64 bg-white rounded-2xl border border-sand-border skeleton mb-8" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 h-96 bg-white rounded-2xl border border-sand-border skeleton" />
          <div className="h-96 bg-white rounded-2xl border border-sand-border skeleton" />
        </div>
      </div>
    );
  }

  if (!job) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-20 text-center space-y-4">
        <Briefcase className="w-12 h-12 text-wine-burgundy/40 mx-auto" />
        <h2 className="font-display text-2xl font-bold text-wine-deep">Job Posting Not Found</h2>
        <p className="text-xs text-ink-muted">
          The vacancy you are searching for might have expired or been removed.
        </p>
        <Button variant="primary" size="sm" onClick={() => navigate('/jobs')}>
          Back to All Jobs
        </Button>
      </div>
    );
  }

  const company = job.company || {};
  const currencyInfo = getCurrency(job.salary_currency);
  const formattedSalary = formatSalaryWithCurrency(
    job.salary_min,
    job.salary_max,
    job.salary_currency
  );

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <Link
        to="/jobs"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-muted hover:text-wine-deep transition-colors"
      >
        <ArrowLeft className="w-4 h-4" /> Back to Opportunities
      </Link>

      <JobHeroCard
        job={job}
        company={company}
        isSaved={isSaved}
        hasApplied={hasApplied}
        canOneClickApply={canOneClickApply}
        isOneClickApplying={isOneClickApplying}
        onShare={handleShare}
        onToggleSave={handleToggleSave}
        onReport={() => setIsReportModalOpen(true)}
        onOneClickApply={handleOneClickApply}
        onApply={handleApplyClick}
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <JobDescriptionSections job={job} />
        <JobSidebar
          job={job}
          company={company}
          formattedSalary={formattedSalary}
          currencyInfo={currencyInfo}
          recommendedJobs={recommendedJobs}
          onApply={handleApplyClick}
        />
      </div>

      <ApplyModal
        isOpen={isApplyModalOpen}
        onClose={() => setIsApplyModalOpen(false)}
        job={job}
        onApplicationSuccess={() => navigate('/applications')}
      />

      <ReportModal
        isOpen={isReportModalOpen}
        onClose={() => setIsReportModalOpen(false)}
        reportType="job"
        targetTitle={job.title}
        targetIdentifier={job.slug}
      />
    </div>
  );
};

export default JobDetail;
