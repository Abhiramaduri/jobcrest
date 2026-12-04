import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
  Briefcase,
  PlusCircle,
  Users,
  Trash2,
  AlertCircle,
  Sparkles,
} from 'lucide-react';
import {
  useCloseJobMutation,
  useMyPostingsQuery,
  useUpdateJobStatusMutation,
} from '../hooks/useJobs';
import {
  applicationKeys,
  useJobApplicationsQuery,
} from '../hooks/useApplications';
import Button from '../components/common/Button';
import Badge, { StatusBadge } from '../components/common/Badge';
import Modal from '../components/common/Modal';
import ApplicantDetailModal from '../components/applications/ApplicantDetailModal';
import InterviewScheduleModal from '../components/applications/InterviewScheduleModal';
import { ListRowSkeleton, ModalListSkeleton } from '../components/common/Skeleton';
import { formatSalaryWithCurrency } from '../utils/currencies';

export const EmployerJobs = () => {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState('all'); // 'all' | 'published' | 'draft' | 'closed'

  // Selected job applicants review state
  const [selectedJob, setSelectedJob] = useState(null);
  const [isApplicantsModalOpen, setIsApplicantsModalOpen] = useState(false);
  const [applicantSortBy, setApplicantSortBy] = useState('match'); // 'match' | 'newest'

  // Individual applicant review modal
  const [reviewApplicantId, setReviewApplicantId] = useState(null);
  const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);

  // Schedule interview modal
  const [interviewApp, setInterviewApp] = useState(null);
  const [isScheduleModalOpen, setIsScheduleModalOpen] = useState(false);

  const { data: postingsData, isLoading, isError, refetch } = useMyPostingsQuery(true);
  const updateJobStatusMutation = useUpdateJobStatusMutation();
  const closeJobMutation = useCloseJobMutation();

  const {
    data: applicantsData,
    isLoading: isLoadingApplicants,
  } = useJobApplicationsQuery(selectedJob?.id, isApplicantsModalOpen);

  const postings = useMemo(
    () => (Array.isArray(postingsData) ? postingsData : postingsData?.results || []),
    [postingsData]
  );

  const jobApplicants = useMemo(() => {
    const list = Array.isArray(applicantsData) ? applicantsData : applicantsData?.results || [];
    if (applicantSortBy === 'match') {
      return [...list].sort((a, b) => (b.match_score ?? -1) - (a.match_score ?? -1));
    }
    return list;
  }, [applicantsData, applicantSortBy]);

  const handleStatusChange = (slug, newStatus) => {
    updateJobStatusMutation.mutate({ slug, status: newStatus });
  };

  const handleDeleteJob = (slug) => {
    if (!window.confirm('Are you sure you want to close this job posting? Existing applications and history will be preserved.')) return;
    closeJobMutation.mutate(slug);
  };

  const handleViewApplicants = (job) => {
    setSelectedJob(job);
    setIsApplicantsModalOpen(true);
  };

  const filteredPostings = postings.filter((j) => {
    if (activeTab === 'all') return true;
    return j.status === activeTab;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-sand-border">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-wine-deep">
            Requisition Portfolio
          </h1>
          <p className="text-xs sm:text-sm text-ink-muted mt-1">
            Manage your company's published openings, review candidate pipelines, and adjust status
          </p>
        </div>

        <Link to="/employer/jobs/new">
          <Button variant="primary" size="md" icon={PlusCircle}>
            Create New Requisition
          </Button>
        </Link>
      </div>

      {/* Tabs Filter */}
      <div className="flex items-center gap-2 border-b border-sand-border pb-3">
        {[
          { id: 'all', label: `All Requisitions (${postings.length})` },
          { id: 'published', label: `Active (${postings.filter((j) => j.status === 'published').length})` },
          { id: 'draft', label: `Drafts (${postings.filter((j) => j.status === 'draft').length})` },
          { id: 'closed', label: `Closed (${postings.filter((j) => j.status === 'closed').length})` },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`text-xs font-bold px-4 py-2 rounded-xl transition-all ${
              activeTab === tab.id
                ? 'bg-wine-deep text-white shadow-wine-sm'
                : 'text-ink-muted hover:text-wine-deep hover:bg-wine-tint'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Jobs List */}
      {isLoading ? (
        <ListRowSkeleton count={3} height="h-32" />
      ) : isError ? (
        <div className="bg-white rounded-3xl border border-rose-200 p-10 text-center space-y-3">
          <AlertCircle className="w-10 h-10 text-rose-500 mx-auto" />
          <h3 className="font-display text-lg font-bold text-ink-charcoal">
            Failed to load job postings
          </h3>
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            Retry
          </Button>
        </div>
      ) : filteredPostings.length === 0 ? (
        <div className="bg-white rounded-3xl border border-sand-border p-12 text-center space-y-4 shadow-wine-sm">
          <Briefcase className="w-12 h-12 text-wine-burgundy/40 mx-auto" />
          <h3 className="font-display text-xl font-bold text-ink-charcoal">
            No Requisitions Found in this Category
          </h3>
          <p className="text-xs text-ink-muted max-w-sm mx-auto">
            Get started by authoring a new position requisition or change the active tab.
          </p>
          <Link to="/employer/jobs/new">
            <Button variant="primary" size="sm">
              Author Job Post
            </Button>
          </Link>
        </div>
      ) : (
        <div className="bg-white rounded-3xl border border-sand-border shadow-wine-sm overflow-hidden divide-y divide-sand-border">
          {filteredPostings.map((job) => (
            <div
              key={job.id || job.slug}
              className="p-6 flex flex-col md:flex-row md:items-center justify-between gap-6 hover:bg-sand-canvas/30 transition-colors"
            >
              <div className="space-y-2">
                <div className="flex items-center gap-2.5">
                  <StatusBadge status={job.status} />
                  <span className="text-xs font-semibold text-ink-muted capitalize">
                    {job.job_type}
                  </span>
                  {job.is_remote && (
                    <Badge variant="success" size="sm">
                      Remote
                    </Badge>
                  )}
                </div>

                <Link
                  to={`/jobs/${job.slug}`}
                  className="font-display text-xl font-bold text-wine-deep hover:text-wine-burgundy transition-colors block"
                >
                  {job.title}
                </Link>

                <div className="flex flex-wrap items-center gap-3 text-xs text-ink-muted">
                  <span>{job.location || 'Location Not Specified'}</span>
                  {(job.salary_min || job.salary_max) && (
                    <>
                      <span>•</span>
                      <span className="font-semibold text-wine-deep">
                        {formatSalaryWithCurrency(job.salary_min, job.salary_max, job.salary_currency)}
                      </span>
                    </>
                  )}
                  <span>•</span>
                  <span>
                    Created: {new Date(job.created_at).toLocaleDateString()}
                  </span>
                </div>
              </div>

              {/* Status Selector & Actions */}
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-1.5 bg-sand-canvas p-1.5 rounded-xl border border-sand-border">
                  <span className="text-[11px] font-semibold text-ink-muted px-2">
                    Status:
                  </span>
                  <select
                    value={job.status}
                    onChange={(e) => handleStatusChange(job.slug, e.target.value)}
                    className="bg-white border border-sand-border rounded-lg text-xs font-semibold text-wine-deep px-2.5 py-1 focus:outline-none"
                  >
                    <option value="draft">Draft</option>
                    <option value="published">Published</option>
                    <option value="closed">Closed</option>
                  </select>
                </div>

                <Button
                  variant="primary"
                  size="sm"
                  icon={Users}
                  onClick={() => handleViewApplicants(job)}
                >
                  Review Pipeline
                </Button>

                {job.status !== 'closed' && (
                  <button
                    onClick={() => handleDeleteJob(job.slug)}
                    className="p-2 text-ink-subtle hover:text-status-error hover:bg-rose-50 rounded-xl transition-colors"
                    title="Close Posting"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Candidate Pipeline Modal per Job */}
      <Modal
        isOpen={isApplicantsModalOpen}
        onClose={() => setIsApplicantsModalOpen(false)}
        title={selectedJob ? `Candidate Pipeline: ${selectedJob.title}` : 'Pipeline'}
        subtitle="Manage applicants, evaluate qualifications, and schedule interviews"
        maxWidth="max-w-3xl"
      >
        {isLoadingApplicants ? (
          <ModalListSkeleton count={3} />
        ) : jobApplicants.length === 0 ? (
          <div className="py-10 text-center space-y-2">
            <Users className="w-10 h-10 text-wine-burgundy/40 mx-auto" />
            <p className="text-sm font-bold text-ink-charcoal">
              No applications submitted yet for this position
            </p>
            <p className="text-xs text-ink-muted">
              As soon as candidates submit their profile and resume, they will appear here for evaluation.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs pb-2 border-b border-sand-border">
              <span className="text-ink-muted font-medium">
                {jobApplicants.length} applicant{jobApplicants.length === 1 ? '' : 's'} ranked by fit
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setApplicantSortBy('match')}
                  className={`px-2.5 py-1 rounded-lg font-semibold transition-colors ${
                    applicantSortBy === 'match'
                      ? 'bg-wine-deep text-white'
                      : 'bg-sand-canvas text-ink-muted hover:text-wine-deep'
                  }`}
                >
                  Best AI Match
                </button>
                <button
                  type="button"
                  onClick={() => setApplicantSortBy('newest')}
                  className={`px-2.5 py-1 rounded-lg font-semibold transition-colors ${
                    applicantSortBy === 'newest'
                      ? 'bg-wine-deep text-white'
                      : 'bg-sand-canvas text-ink-muted hover:text-wine-deep'
                  }`}
                >
                  Newest
                </button>
              </div>
            </div>

            <div className="divide-y divide-sand-border">
              {jobApplicants.map((app) => (
                <div
                  key={app.id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-sm text-ink-charcoal">
                        {app.applicant_name}
                      </span>
                      <StatusBadge status={app.status} />
                      {typeof app.match_score === 'number' && (
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                            app.match_score >= 75
                              ? 'bg-emerald-50 text-status-success border-emerald-200'
                              : app.match_score >= 50
                              ? 'bg-wine-tint text-wine-deep border-wine-burgundy/25'
                              : 'bg-sand-surface text-ink-muted border-sand-border'
                          }`}
                        >
                          <Sparkles className="w-3 h-3" />
                          {app.match_score}% {app.match_label || 'Match'}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-ink-muted mt-0.5">
                      Submitted: {new Date(app.applied_at).toLocaleString()}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setReviewApplicantId(app.id);
                        setIsReviewModalOpen(true);
                      }}
                    >
                      View Portfolio & Update
                    </Button>

                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setInterviewApp(app);
                        setIsScheduleModalOpen(true);
                      }}
                    >
                      Schedule Interview
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </Modal>

      {/* Applicant Detail & Status History Modal */}
      {reviewApplicantId && (
        <ApplicantDetailModal
          isOpen={isReviewModalOpen}
          onClose={() => setIsReviewModalOpen(false)}
          applicationId={reviewApplicantId}
          jobId={selectedJob?.id}
          onStatusUpdated={() => {
            if (selectedJob) {
              queryClient.invalidateQueries({ queryKey: applicationKeys.byJob(selectedJob.id) });
            }
          }}
          onOpenScheduleInterview={(app) => {
            setInterviewApp(app);
            setIsScheduleModalOpen(true);
          }}
        />
      )}

      {/* Interview Scheduler Modal */}
      {interviewApp && (
        <InterviewScheduleModal
          isOpen={isScheduleModalOpen}
          onClose={() => setIsScheduleModalOpen(false)}
          application={interviewApp}
          onSuccess={() => {
            if (selectedJob) {
              queryClient.invalidateQueries({ queryKey: applicationKeys.byJob(selectedJob.id) });
            }
          }}
        />
      )}
    </div>
  );
};

export default EmployerJobs;
