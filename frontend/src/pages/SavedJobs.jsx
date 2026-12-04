import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Bookmark,
  Briefcase,
  AlertCircle,
  Bell,
  BellOff,
  Trash2,
  ExternalLink,
} from 'lucide-react';
import {
  useDeleteJobAlertMutation,
  useJobAlertsQuery,
  useSavedJobsQuery,
  useToggleSaveJobMutation,
  useUpdateJobAlertMutation,
} from '../hooks/useJobs';
import JobCard from '../components/jobs/JobCard';
import Button from '../components/common/Button';

const buildAlertSearchUrl = (alert) => {
  const params = new URLSearchParams();
  if (alert.search) params.set('search', alert.search);
  if (alert.location) params.set('location', alert.location);
  if (alert.category) params.set('category', String(alert.category));
  if (alert.job_type) params.set('job_type', alert.job_type);
  if (alert.is_remote === true) params.set('is_remote', 'true');
  if (alert.salary_min) params.set('salary_min', String(alert.salary_min));
  if (alert.skills) params.set('skills', alert.skills);
  const qs = params.toString();
  return qs ? `/jobs?${qs}` : '/jobs';
};

export const SavedJobs = () => {
  const { data, isLoading, isError, refetch } = useSavedJobsQuery(true);
  const { data: alertsData, isLoading: isLoadingAlerts } = useJobAlertsQuery(true);
  const toggleSaveMutation = useToggleSaveJobMutation();
  const updateAlertMutation = useUpdateJobAlertMutation();
  const deleteAlertMutation = useDeleteJobAlertMutation();

  const savedJobs = useMemo(
    () => (Array.isArray(data) ? data : data?.results || []),
    [data]
  );

  const jobAlerts = useMemo(
    () => (Array.isArray(alertsData) ? alertsData : alertsData?.results || []),
    [alertsData]
  );

  const handleUnsave = (job) => {
    toggleSaveMutation.mutate({ job, isSaved: true });
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-sand-border">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-wine-deep">
            Saved Opportunities & Alerts
          </h1>
          <p className="text-xs sm:text-sm text-ink-muted mt-1">
            Revisit bookmarked roles and manage saved searches emailed to you daily
          </p>
        </div>

        <Link to="/jobs">
          <Button variant="outline" size="sm" icon={Briefcase}>
            Browse More Roles
          </Button>
        </Link>
      </div>

      {/* Saved Search Job Alerts Section */}
      <section className="bg-white rounded-3xl border border-sand-border p-6 shadow-wine-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold text-wine-deep flex items-center gap-2">
              <Bell className="w-5 h-5 text-wine-burgundy" />
              Saved Search Job Alerts
            </h2>
            <p className="text-xs text-ink-muted mt-0.5">
              Subscribe to filters on the Explore Jobs page to receive daily email digests of matching openings.
            </p>
          </div>
          <Link to="/jobs">
            <Button variant="secondary" size="sm" icon={Bell}>
              New Search Alert
            </Button>
          </Link>
        </div>

        {isLoadingAlerts ? (
          <div className="h-20 rounded-2xl border border-sand-border skeleton" />
        ) : jobAlerts.length === 0 ? (
          <div className="p-6 rounded-2xl bg-sand-canvas/50 border border-dashed border-sand-border text-center space-y-2">
            <p className="text-xs text-ink-muted">
              No saved search alerts yet. Filter opportunities and click{' '}
              <strong className="text-wine-deep">Create Job Alert</strong> to receive daily matches.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {jobAlerts.map((alert) => (
              <div
                key={alert.id}
                className="p-4 rounded-2xl border border-sand-border bg-sand-canvas/30 flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-bold text-sm text-wine-deep">{alert.name}</h3>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                        alert.is_active
                          ? 'bg-emerald-50 text-status-success border-emerald-200'
                          : 'bg-sand-surface text-ink-subtle border-sand-border'
                      }`}
                    >
                      {alert.is_active ? `Active · ${alert.frequency}` : 'Paused'}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5 text-[11px] text-ink-muted">
                    {alert.search && (
                      <span className="px-2 py-0.5 rounded bg-white border border-sand-border">
                        "{alert.search}"
                      </span>
                    )}
                    {alert.category_name && (
                      <span className="px-2 py-0.5 rounded bg-white border border-sand-border">
                        {alert.category_name}
                      </span>
                    )}
                    {alert.location && (
                      <span className="px-2 py-0.5 rounded bg-white border border-sand-border">
                        {alert.location}
                      </span>
                    )}
                    {alert.job_type && (
                      <span className="px-2 py-0.5 rounded bg-white border border-sand-border capitalize">
                        {alert.job_type}
                      </span>
                    )}
                    {alert.is_remote && (
                      <span className="px-2 py-0.5 rounded bg-white border border-sand-border">
                        Remote
                      </span>
                    )}
                    {alert.salary_min && (
                      <span className="px-2 py-0.5 rounded bg-white border border-sand-border">
                        Min ₹{Number(alert.salary_min).toLocaleString()}
                      </span>
                    )}
                    {alert.skills && (
                      <span className="px-2 py-0.5 rounded bg-white border border-sand-border">
                        Skills: {alert.skills}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={alert.frequency}
                    onChange={(e) =>
                      updateAlertMutation.mutate({
                        id: alert.id,
                        data: { frequency: e.target.value },
                      })
                    }
                    className="px-2.5 py-1.5 rounded-lg border border-sand-border bg-white text-xs font-medium text-ink-charcoal"
                    aria-label="Alert frequency"
                  >
                    <option value="daily">Daily</option>
                    <option value="weekly">Weekly</option>
                  </select>

                  <button
                    type="button"
                    onClick={() =>
                      updateAlertMutation.mutate({
                        id: alert.id,
                        data: { is_active: !alert.is_active },
                      })
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-sand-border bg-white text-xs font-semibold text-ink-charcoal hover:border-wine-burgundy"
                    title={alert.is_active ? 'Pause alert' : 'Resume alert'}
                  >
                    {alert.is_active ? (
                      <>
                        <BellOff className="w-3.5 h-3.5" /> Pause
                      </>
                    ) : (
                      <>
                        <Bell className="w-3.5 h-3.5 text-wine-deep" /> Resume
                      </>
                    )}
                  </button>

                  <Link
                    to={buildAlertSearchUrl(alert)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-wine-tint text-wine-deep text-xs font-semibold hover:bg-wine-deep hover:text-white transition-colors"
                  >
                    View Matches <ExternalLink className="w-3 h-3" />
                  </Link>

                  <button
                    type="button"
                    onClick={() => deleteAlertMutation.mutate(alert.id)}
                    className="p-1.5 rounded-lg border border-sand-border text-ink-subtle hover:text-rose-600 hover:bg-rose-50 transition-colors"
                    title="Delete alert"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Bookmarked Jobs */}
      <section className="space-y-4">
        <h2 className="font-display text-xl font-bold text-wine-deep">
          Bookmarked Roles ({savedJobs.length})
        </h2>

        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-56 bg-white rounded-2xl border border-sand-border skeleton" />
            ))}
          </div>
        ) : isError ? (
          <div className="bg-white rounded-3xl border border-rose-200 p-10 text-center space-y-3">
            <AlertCircle className="w-10 h-10 text-rose-500 mx-auto" />
            <h3 className="font-display text-lg font-bold text-ink-charcoal">
              Failed to load saved jobs
            </h3>
            <Button variant="outline" size="sm" onClick={() => refetch()}>
              Retry
            </Button>
          </div>
        ) : savedJobs.length === 0 ? (
          <div className="bg-white rounded-3xl border border-sand-border p-12 text-center space-y-4 shadow-wine-sm">
            <Bookmark className="w-12 h-12 text-wine-burgundy/40 mx-auto" />
            <h3 className="font-display text-xl font-bold text-ink-charcoal">
              Your saved list is empty
            </h3>
            <p className="text-xs text-ink-muted max-w-sm mx-auto">
              Click the bookmark icon on any job card to save opportunities you're interested in for later.
            </p>
            <Link to="/jobs">
              <Button variant="primary" size="sm">
                Discover Jobs
              </Button>
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {savedJobs.map((item) => (
              <JobCard
                key={item.id}
                job={item.job}
                isSaved={true}
                onToggleSave={handleUnsave}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

export default SavedJobs;
