import React from 'react';
import {
  Calendar,
  CalendarPlus,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  History,
  Video,
  XCircle,
} from 'lucide-react';
import Modal from '../common/Modal';
import { StatusBadge } from '../common/Badge';
import { ModalListSkeleton } from '../common/Skeleton';
import {
  useApplicationDetailQuery,
  useApplicationHistoryQuery,
} from '../../hooks/useApplications';
import {
  downloadInterviewIcsFile,
  getGoogleCalendarUrl,
  getOutlookCalendarUrl,
} from '../../utils/calendarSync';

const PIPELINE_STAGES = [
  { key: 'applied', label: 'Applied' },
  { key: 'under_review', label: 'Under Review' },
  { key: 'shortlisted', label: 'Shortlisted' },
  { key: 'interview_scheduled', label: 'Interview' },
  { key: 'hired', label: 'Offer / Hired' },
];

const normalizeStageKey = (status) =>
  status === 'shortlised' ? 'shortlisted' : status;

export const ApplicationTimelineModal = ({
  isOpen,
  onClose,
  applicationId,
}) => {
  const { data: detail, isLoading: isLoadingDetail } = useApplicationDetailQuery(
    applicationId,
    Boolean(isOpen && applicationId)
  );
  const { data: history = [], isLoading: isLoadingHistory } = useApplicationHistoryQuery(
    applicationId,
    Boolean(isOpen && applicationId)
  );

  if (!isOpen) return null;

  const isLoading = isLoadingDetail || isLoadingHistory;
  const currentStatus = normalizeStageKey(detail?.status || '');
  const isTerminalNegative =
    currentStatus === 'rejected' || currentStatus === 'withdrawn';
  const activeStageIndex = PIPELINE_STAGES.findIndex(
    (s) => s.key === currentStatus
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={detail?.job?.title || 'Application Timeline'}
      subtitle={detail?.job?.company?.name ? `at ${detail.job.company.name}` : undefined}
      maxWidth="max-w-2xl"
    >
      {isLoading ? (
        <ModalListSkeleton count={4} />
      ) : (
        <div className="space-y-6">
          {/* Current Status Banner + Pipeline Stepper */}
          <div className="p-4 bg-sand-canvas/50 border border-sand-border rounded-2xl space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-ink-muted">
                Current Stage
              </span>
              {detail?.status && <StatusBadge status={detail.status} />}
            </div>

            {isTerminalNegative ? (
              <div className="flex items-center gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
                <XCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
                <span>
                  This application was marked as{' '}
                  <strong className="capitalize">{currentStatus}</strong>. All stage history remains archived below.
                </span>
              </div>
            ) : (
              <div className="grid grid-cols-5 gap-1.5 pt-1">
                {PIPELINE_STAGES.map((stage, idx) => {
                  const completed = activeStageIndex >= idx;
                  const isCurrent = activeStageIndex === idx;
                  return (
                    <div key={stage.key} className="space-y-1.5 text-center">
                      <div
                        className={`h-2 rounded-full transition-colors ${
                          completed ? 'bg-wine-deep' : 'bg-sand-border'
                        }`}
                      />
                      <span
                        className={`block text-[10px] leading-tight ${
                          isCurrent
                            ? 'font-bold text-wine-deep'
                            : completed
                            ? 'font-semibold text-ink-charcoal'
                            : 'text-ink-subtle'
                        }`}
                      >
                        {stage.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Scheduled Interviews Preview */}
          {detail?.interviews && detail.interviews.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-ink-muted flex items-center gap-1.5">
                <Video className="w-3.5 h-3.5 text-wine-burgundy" />
                Scheduled Interviews
              </h4>
              <div className="space-y-2">
                {detail.interviews.map((iv) => (
                  <div
                    key={iv.id}
                    className="p-3 bg-white border border-sand-border rounded-xl flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="space-y-0.5">
                      <p className="font-bold text-wine-deep capitalize">
                        {iv.mode?.replace('_', ' ') || 'Virtual'} Interview
                      </p>
                      <p className="text-ink-muted flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5" />
                        {new Date(iv.scheduled_at).toLocaleString()}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <a
                        href={getGoogleCalendarUrl(iv, {
                          jobTitle: detail?.job?.title,
                          companyName: detail?.job?.company?.name,
                        })}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-sand-border bg-white text-[11px] font-semibold text-ink-charcoal hover:border-wine-burgundy"
                      >
                        <CalendarPlus className="w-3 h-3 text-wine-burgundy" /> Google
                      </a>
                      <a
                        href={getOutlookCalendarUrl(iv, {
                          jobTitle: detail?.job?.title,
                          companyName: detail?.job?.company?.name,
                        })}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-sand-border bg-white text-[11px] font-semibold text-ink-charcoal hover:border-wine-burgundy"
                      >
                        <CalendarPlus className="w-3 h-3 text-wine-burgundy" /> Outlook
                      </a>
                      <button
                        type="button"
                        onClick={() => downloadInterviewIcsFile(iv)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-sand-border bg-white text-[11px] font-semibold text-ink-charcoal hover:border-wine-burgundy"
                      >
                        <Download className="w-3 h-3 text-wine-burgundy" /> .ICS
                      </button>
                      {iv.meeting_link && (
                        <a
                          href={
                            iv.meeting_link.startsWith('http')
                              ? iv.meeting_link
                              : `https://${iv.meeting_link}`
                          }
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-wine-tint text-wine-deep font-semibold hover:bg-wine-deep hover:text-white transition-colors"
                        >
                          Join <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Chronological Audit Timeline */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-ink-muted flex items-center gap-1.5">
              <History className="w-3.5 h-3.5 text-wine-burgundy" />
              Status History Timeline
            </h4>

            {history.length === 0 ? (
              <p className="text-xs text-ink-subtle italic">
                No status transitions logged yet.
              </p>
            ) : (
              <div className="space-y-4 border-l-2 border-sand-border ml-2.5 pl-4">
                {history.map((item, idx) => (
                  <div key={item.id || idx} className="relative text-xs">
                    <div
                      className={`absolute -left-[23px] top-0.5 w-3.5 h-3.5 rounded-full flex items-center justify-center ${
                        idx === 0
                          ? 'bg-wine-deep text-white'
                          : 'bg-wine-tint text-wine-deep border border-wine-burgundy/30'
                      }`}
                    >
                      {idx === 0 ? (
                        <CheckCircle2 className="w-2.5 h-2.5" />
                      ) : (
                        <Clock className="w-2 h-2" />
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-wine-deep capitalize">
                        {item.new_status?.replace('_', ' ')}
                      </span>
                      {item.old_status && (
                        <span className="text-[11px] text-ink-subtle">
                          from {item.old_status.replace('_', ' ')}
                        </span>
                      )}
                      <span className="text-[11px] text-ink-subtle ml-auto">
                        {new Date(item.changed_at).toLocaleString()}
                      </span>
                    </div>

                    {item.notes && (
                      <p className="mt-1 p-2 rounded-lg bg-sand-canvas/50 border border-sand-border/70 text-[11px] text-ink-muted">
                        {item.notes}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
};

export default ApplicationTimelineModal;
