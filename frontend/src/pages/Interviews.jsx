import React, { useMemo } from 'react';
import {
  Calendar,
  CalendarPlus,
  Clock,
  Download,
  Video,
  MapPin,
  Phone,
  ExternalLink,
  AlertCircle,
} from 'lucide-react';
import { useMyInterviewsQuery } from '../hooks/useApplications';
import Button from '../components/common/Button';
import Badge from '../components/common/Badge';
import { ListRowSkeleton } from '../components/common/Skeleton';
import {
  downloadInterviewIcsFile,
  getGoogleCalendarUrl,
  getOutlookCalendarUrl,
} from '../utils/calendarSync';

export const Interviews = () => {
  const { data, isLoading, isError, refetch } = useMyInterviewsQuery(true);

  const interviews = useMemo(
    () => (Array.isArray(data) ? data : data?.results || []),
    [data]
  );

  const getModeIcon = (mode) => {
    switch (mode) {
      case 'virtual':
        return Video;
      case 'phone':
        return Phone;
      default:
        return MapPin;
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="pb-6 border-b border-sand-border">
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-wine-deep">
          Interview Schedule
        </h1>
        <p className="text-xs sm:text-sm text-ink-muted mt-1">
          Upcoming virtual meets, panel discussions, and one-click calendar sync
        </p>
      </div>

      {isLoading ? (
        <ListRowSkeleton count={3} height="h-32" />
      ) : isError ? (
        <div className="bg-white rounded-3xl border border-rose-200 p-10 text-center space-y-3">
          <AlertCircle className="w-10 h-10 text-rose-500 mx-auto" />
          <h3 className="font-display text-lg font-bold text-ink-charcoal">
            Failed to load interview schedule
          </h3>
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            Retry
          </Button>
        </div>
      ) : interviews.length === 0 ? (
        <div className="bg-white rounded-3xl border border-sand-border p-12 text-center space-y-4 shadow-wine-sm">
          <Calendar className="w-12 h-12 text-wine-burgundy/40 mx-auto" />
          <h3 className="font-display text-xl font-bold text-ink-charcoal">
            No interviews scheduled currently
          </h3>
          <p className="text-xs text-ink-muted max-w-sm mx-auto">
            When recruiters review your applications and advance you to the interview stage, your confirmed meetings will appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {interviews.map((iv) => {
            const Icon = getModeIcon(iv.mode);
            const dateObj = new Date(iv.scheduled_at);
            const isPast = dateObj < new Date();
            const googleUrl = getGoogleCalendarUrl(iv);
            const outlookUrl = getOutlookCalendarUrl(iv);

            return (
              <div
                key={iv.id}
                className="bg-white border border-sand-border rounded-2xl p-6 shadow-wine-sm flex flex-col lg:flex-row lg:items-center justify-between gap-6 hover:border-wine-burgundy/50 transition-all"
              >
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 rounded-xl bg-wine-tint text-wine-deep flex items-center justify-center flex-shrink-0">
                    <Icon className="w-6 h-6" />
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2">
                      <Badge variant="default" size="sm">
                        <span className="capitalize">{(iv.mode || 'Virtual').replace('_', ' ')} Session</span>
                      </Badge>
                      {isPast ? (
                        <Badge variant="sand" size="sm">Completed</Badge>
                      ) : (
                        <Badge variant="success" size="sm">Confirmed</Badge>
                      )}
                    </div>

                    <h3 className="font-display text-lg font-bold text-ink-charcoal">
                      {iv.job_title || `Application #${iv.application} Interview`}
                    </h3>
                    {iv.company_name && (
                      <p className="text-xs font-semibold text-wine-burgundy">
                        {iv.company_name}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-4 text-xs text-ink-muted">
                      <span className="flex items-center gap-1 font-semibold text-wine-deep">
                        <Calendar className="w-3.5 h-3.5" />
                        {dateObj.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}
                      </span>
                      <span className="flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" />
                        {dateObj.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>

                    {iv.interview_notes && (
                      <p className="text-xs text-ink-muted bg-sand-canvas/60 p-2.5 rounded-lg border border-sand-border/80 mt-2 max-w-lg">
                        <span className="font-bold text-ink-charcoal">Notes: </span>
                        {iv.interview_notes}
                      </p>
                    )}
                  </div>
                </div>

                {/* Meeting Link + Calendar Sync Actions */}
                <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-2.5 flex-shrink-0">
                  {iv.meeting_link ? (
                    <a
                      href={iv.meeting_link.startsWith('http') ? iv.meeting_link : `https://${iv.meeting_link}`}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <Button variant="primary" size="sm" icon={ExternalLink} className="w-full sm:w-auto">
                        Join Meeting
                      </Button>
                    </a>
                  ) : (
                    <span className="text-xs text-ink-subtle italic">No link attached</span>
                  )}

                  <div className="flex flex-wrap items-center gap-1.5">
                    <a
                      href={googleUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-sand-border bg-white text-[11px] font-semibold text-ink-charcoal hover:border-wine-burgundy hover:text-wine-deep transition-colors"
                      title="Add to Google Calendar"
                    >
                      <CalendarPlus className="w-3.5 h-3.5 text-wine-burgundy" /> Google
                    </a>
                    <a
                      href={outlookUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-sand-border bg-white text-[11px] font-semibold text-ink-charcoal hover:border-wine-burgundy hover:text-wine-deep transition-colors"
                      title="Add to Outlook Calendar"
                    >
                      <CalendarPlus className="w-3.5 h-3.5 text-wine-burgundy" /> Outlook
                    </a>
                    <button
                      type="button"
                      onClick={() => downloadInterviewIcsFile(iv)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-sand-border bg-white text-[11px] font-semibold text-ink-charcoal hover:border-wine-burgundy hover:text-wine-deep transition-colors"
                      title="Download .ics calendar file"
                    >
                      <Download className="w-3.5 h-3.5 text-wine-burgundy" /> .ICS
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default Interviews;
