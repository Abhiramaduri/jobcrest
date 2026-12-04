import React, { useState, useEffect } from 'react';
import {
  FileText,
  Download,
  History,
  Video,
  Eye,
  Sparkles,
} from 'lucide-react';
import Modal from '../common/Modal';
import Button from '../common/Button';
import ResumePreviewModal from '../common/ResumePreviewModal';
import { StatusBadge } from '../common/Badge';
import {
  useApplicationDetailQuery,
  useApplicationHistoryQuery,
  useEvaluateApplicationAIMatchMutation,
  useUpdateApplicationStatusMutation,
} from '../../hooks/useApplications';
import toast from 'react-hot-toast';

export const ApplicantDetailModal = ({
  isOpen,
  onClose,
  applicationId,
  jobId,
  onStatusUpdated,
  onOpenScheduleInterview,
}) => {
  const [newStatus, setNewStatus] = useState('');
  const [notes, setNotes] = useState('');
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [aiEvaluation, setAiEvaluation] = useState(null);

  const evaluateAIMatchMutation = useEvaluateApplicationAIMatchMutation();

  const { data: application, isLoading } = useApplicationDetailQuery(
    applicationId,
    Boolean(isOpen && applicationId)
  );
  const { data: history = [] } = useApplicationHistoryQuery(
    applicationId,
    Boolean(isOpen && applicationId)
  );

  const updateStatusMutation = useUpdateApplicationStatusMutation({
    applicationId,
    jobId,
  });

  useEffect(() => {
    if (application?.status) {
      setNewStatus(application.status);
    }
  }, [application?.status]);

  useEffect(() => {
    setAiEvaluation(null);
  }, [applicationId]);

  const handleRunAIEval = async () => {
    if (!applicationId) return;
    try {
      const res = await evaluateAIMatchMutation.mutateAsync(applicationId);
      setAiEvaluation(res);
    } catch {
      // handled by mutation
    }
  };

  const handleStatusChange = async (e) => {
    e.preventDefault();
    if (!newStatus || newStatus === application?.status) {
      toast.error('Select a different status to update');
      return;
    }

    try {
      await updateStatusMutation.mutateAsync({
        appId: applicationId,
        status: newStatus,
        notes,
      });
      setNotes('');
      if (onStatusUpdated) onStatusUpdated();
    } catch {
      // Handled with rollback & toast in mutation hook
    }
  };

  if (!isOpen) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={application ? `Candidate: ${application.applicant_name}` : 'Application Details'}
      subtitle={application?.job?.title}
      maxWidth="max-w-2xl"
    >
      {isLoading ? (
        <div className="space-y-4 py-2">
          <div className="h-16 rounded-xl bg-sand-canvas/60 skeleton" />
          <div className="h-14 rounded-xl bg-sand-canvas/60 skeleton" />
          <div className="h-28 rounded-xl bg-sand-canvas/60 skeleton" />
        </div>
      ) : application ? (
        <div className="space-y-6">
          {/* Top Status & Quick Schedule Banner */}
          <div className="p-4 bg-sand-canvas/50 border border-sand-border rounded-xl flex items-center justify-between gap-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                Current Pipeline Status
              </p>
              <div className="mt-1">
                <StatusBadge status={application.status} />
              </div>
            </div>

            <Button
              variant="primary"
              size="sm"
              icon={Video}
              onClick={() => {
                onClose();
                if (onOpenScheduleInterview) onOpenScheduleInterview(application);
              }}
            >
              Schedule Interview
            </Button>
          </div>

          {/* AI Match Score Breakdown */}
          {(aiEvaluation || application.match_analysis) && (() => {
            const match = aiEvaluation || application.match_analysis;
            return (
              <div className="p-4 rounded-2xl border border-wine-burgundy/25 bg-wine-tint/25 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-wine-burgundy" />
                    <span className="text-xs font-bold uppercase tracking-wider text-wine-deep">
                      Candidate Fit Score: {match.score}% ({match.label})
                    </span>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    icon={Sparkles}
                    isLoading={evaluateAIMatchMutation.isPending}
                    onClick={handleRunAIEval}
                  >
                    {aiEvaluation ? 'Refresh AI Summary' : 'Analyze Fit with AI'}
                  </Button>
                </div>

                {match.breakdown && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                    <div className="p-2 rounded-lg bg-white border border-sand-border">
                      <span className="text-ink-subtle block">Skills (50)</span>
                      <span className="font-bold text-wine-deep">{match.breakdown.skills}</span>
                    </div>
                    <div className="p-2 rounded-lg bg-white border border-sand-border">
                      <span className="text-ink-subtle block">Location (20)</span>
                      <span className="font-bold text-wine-deep">{match.breakdown.location}</span>
                    </div>
                    <div className="p-2 rounded-lg bg-white border border-sand-border">
                      <span className="text-ink-subtle block">Salary (20)</span>
                      <span className="font-bold text-wine-deep">{match.breakdown.salary}</span>
                    </div>
                    <div className="p-2 rounded-lg bg-white border border-sand-border">
                      <span className="text-ink-subtle block">Experience (10)</span>
                      <span className="font-bold text-wine-deep">{match.breakdown.experience}</span>
                    </div>
                  </div>
                )}

                {match.matched_skills?.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 text-[11px]">
                    {match.matched_skills.map((s) => (
                      <span key={s} className="px-2 py-0.5 rounded-full bg-emerald-50 text-status-success border border-emerald-200 font-medium">
                        ✓ {s}
                      </span>
                    ))}
                    {match.missing_skills?.map((s) => (
                      <span key={s} className="px-2 py-0.5 rounded-full bg-white text-ink-subtle border border-sand-border">
                        Missing: {s}
                      </span>
                    ))}
                  </div>
                )}

                {aiEvaluation?.summary && (
                  <div className="p-3 rounded-xl bg-white border border-sand-border text-xs text-ink-charcoal space-y-1.5">
                    <p>{aiEvaluation.summary}</p>
                    {aiEvaluation.strengths?.length > 0 && (
                      <p className="text-[11px] text-status-success">
                        <strong>Strengths:</strong> {aiEvaluation.strengths.join(' · ')}
                      </p>
                    )}
                    {aiEvaluation.gaps?.length > 0 && (
                      <p className="text-[11px] text-amber-700">
                        <strong>Gaps:</strong> {aiEvaluation.gaps.join(' · ')}
                      </p>
                    )}
                  </div>
                )}
              </div>
            );
          })()}

          {/* Attached Resume */}
          <div className="space-y-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-ink-muted">
              Submitted Resume
            </h4>
            {application.resume ? (
              <div className="flex flex-wrap items-center justify-between gap-2 p-3.5 bg-white border border-sand-border rounded-xl">
                <div className="flex items-center gap-2.5">
                  <FileText className="w-5 h-5 text-wine-deep" />
                  <span className="text-xs font-semibold text-ink-charcoal">
                    Candidate Resume (PDF)
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsPreviewOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-wine-deep text-white text-xs font-semibold hover:bg-wine-burgundy transition-colors"
                  >
                    <Eye className="w-3.5 h-3.5" /> Preview
                  </button>
                  <a
                    href={application.resume}
                    target="_blank"
                    rel="noopener noreferrer"
                    download
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-sand-border text-xs font-semibold text-wine-deep hover:bg-wine-tint transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" /> Download
                  </a>
                </div>
              </div>
            ) : (
              <p className="text-xs text-ink-subtle italic">No separate resume PDF uploaded.</p>
            )}
          </div>

          {/* Cover Letter */}
          {application.cover_letter && (
            <div className="space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-ink-muted">
                Cover Note
              </h4>
              <div className="p-3.5 bg-white border border-sand-border rounded-xl text-xs text-ink-charcoal leading-relaxed whitespace-pre-line">
                {application.cover_letter}
              </div>
            </div>
          )}

          {/* Status Update Form */}
          {['rejected', 'hired', 'withdrawn'].includes(application.status) ? (
            <div className="p-4 bg-sand-canvas/60 border border-sand-border rounded-xl text-xs text-ink-muted">
              This application is in a terminal stage (<span className="font-semibold capitalize">{application.status}</span>) and cannot transition further.
            </div>
          ) : (
            <form onSubmit={handleStatusChange} className="p-4 bg-wine-tint/30 border border-wine-burgundy/20 rounded-xl space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-wine-deep">
                Update Candidate Status
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-semibold text-ink-muted block mb-1">
                    Change Pipeline Stage
                  </label>
                  <select
                    value={newStatus}
                    onChange={(e) => setNewStatus(e.target.value)}
                    className="w-full bg-white border border-sand-border rounded-xl px-3 py-2 text-xs text-ink-charcoal focus:outline-none focus:border-wine-deep"
                  >
                    {(() => {
                      const allowedMap = {
                        applied: ['under_review', 'shortlisted', 'interview_scheduled', 'hired', 'rejected'],
                        under_review: ['shortlisted', 'interview_scheduled', 'hired', 'rejected'],
                        shortlisted: ['interview_scheduled', 'hired', 'rejected'],
                        shortlised: ['interview_scheduled', 'hired', 'rejected'],
                        interview_scheduled: ['hired', 'rejected'],
                      };
                      const labels = {
                        applied: 'Applied',
                        under_review: 'Under Review',
                        shortlisted: 'Shortlisted',
                        interview_scheduled: 'Interview Scheduled',
                        hired: 'Hired / Offer Extended',
                        rejected: 'Rejected',
                      };
                      const allowed = allowedMap[application.status] || [];
                      return (
                        <>
                          <option value={application.status}>
                            {labels[application.status] || application.status} (Current)
                          </option>
                          {allowed.map((st) => (
                            <option key={st} value={st}>
                              {labels[st] || st}
                            </option>
                          ))}
                        </>
                      );
                    })()}
                  </select>
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-ink-muted block mb-1">
                    Evaluation Note (Internal / Candidate Log)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Cleared technical screening..."
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="w-full bg-white border border-sand-border rounded-xl px-3 py-2 text-xs text-ink-charcoal focus:outline-none focus:border-wine-deep"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-1">
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  isLoading={updateStatusMutation.isPending}
                  disabled={newStatus === application.status}
                >
                  Update Status
                </Button>
              </div>
            </form>
          )}

          {/* Status Timeline History */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-ink-muted flex items-center gap-1.5">
              <History className="w-3.5 h-3.5 text-wine-burgundy" />
              Application Audit Timeline
            </h4>
            {history.length === 0 ? (
              <p className="text-xs text-ink-subtle">No stage changes recorded yet.</p>
            ) : (
              <div className="space-y-2 border-l-2 border-sand-border ml-2 pl-3">
                {history.map((item) => (
                  <div key={item.id} className="relative text-xs">
                    <div className="absolute -left-[19px] top-1 w-2.5 h-2.5 rounded-full bg-wine-deep" />
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-wine-deep capitalize">
                        {item.new_status?.replace('_', ' ')}
                      </span>
                      <span className="text-[11px] text-ink-subtle">
                        by {item.changed_by_username || 'System'} • {new Date(item.changed_at).toLocaleString()}
                      </span>
                    </div>
                    {item.notes && (
                      <p className="text-ink-muted text-[11px] mt-0.5">{item.notes}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : null}

      <ResumePreviewModal
        isOpen={isPreviewOpen}
        onClose={() => setIsPreviewOpen(false)}
        resumeUrl={application?.resume}
        candidateName={application?.candidate_name || 'Candidate'}
      />
    </Modal>
  );
};

export default ApplicantDetailModal;
