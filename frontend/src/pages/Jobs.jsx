import React, { useState, useMemo, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Briefcase,
  SlidersHorizontal,
  ArrowUpDown,
  RotateCcw,
  AlertCircle,
  Share2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  useJobsQuery,
  useSavedJobsQuery,
  useToggleSaveJobMutation,
} from '../hooks/useJobs';
import JobCard from '../components/jobs/JobCard';
import JobFilterSidebar from '../components/jobs/JobFilterSidebar';
import JobsPagination from '../components/jobs/JobsPagination';
import Button from '../components/common/Button';
import toast from 'react-hot-toast';

export const Jobs = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { isAuthenticated, isJobSeeker } = useAuth();
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);

  const pageSize = 20;
  const currentPage = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);

  const filters = useMemo(
    () => ({
      search: searchParams.get('search') || '',
      location: searchParams.get('location') || '',
      category: searchParams.get('category') || '',
      job_type: searchParams.get('job_type') || '',
      skills: searchParams.get('skills') || '',
      salary_min: searchParams.get('salary_min') || '',
      is_remote: searchParams.get('is_remote') || '',
      ordering: searchParams.get('ordering') || '-created_at',
      page: currentPage,
    }),
    [searchParams, currentPage]
  );

  const {
    data: jobsData,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useJobsQuery(filters);

  const { data: savedData } = useSavedJobsQuery(Boolean(isAuthenticated && isJobSeeker));
  const toggleSaveMutation = useToggleSaveJobMutation();

  const { jobs, totalCount, hasNext, hasPrev } = useMemo(() => {
    if (!jobsData) {
      return { jobs: [], totalCount: 0, hasNext: false, hasPrev: false };
    }
    if (Array.isArray(jobsData)) {
      return {
        jobs: jobsData,
        totalCount: jobsData.length,
        hasNext: false,
        hasPrev: false,
      };
    }
    const results = jobsData.results || [];
    return {
      jobs: results,
      totalCount: typeof jobsData.count === 'number' ? jobsData.count : results.length,
      hasNext: Boolean(jobsData.next),
      hasPrev: Boolean(jobsData.previous),
    };
  }, [jobsData]);

  const savedSlugs = useMemo(() => {
    const list = Array.isArray(savedData) ? savedData : savedData?.results || [];
    return new Set(list.map((item) => item.job?.slug).filter(Boolean));
  }, [savedData]);

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  const updateFilters = useCallback(
    (newFilters) => {
      const next = new URLSearchParams(searchParams);
      Object.entries(newFilters).forEach(([key, val]) => {
        if (val === '' || val === null || val === undefined) {
          next.delete(key);
        } else {
          next.set(key, val);
        }
      });
      if (!Object.prototype.hasOwnProperty.call(newFilters, 'page')) {
        next.delete('page');
      }
      setSearchParams(next);
    },
    [searchParams, setSearchParams]
  );

  const handlePageChange = (targetPage) => {
    if (targetPage < 1 || targetPage > totalPages || targetPage === currentPage) return;
    const next = new URLSearchParams(searchParams);
    if (targetPage === 1) {
      next.delete('page');
    } else {
      next.set('page', String(targetPage));
    }
    setSearchParams(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleResetFilters = () => {
    setSearchParams(new URLSearchParams());
  };

  const handleShareSearch = () => {
    navigator.clipboard.writeText(window.location.href);
    toast.success('Search URL copied to clipboard!');
  };

  const handleToggleSave = (job) => {
    if (!isAuthenticated) {
      toast.error('Please sign in as a job seeker to bookmark jobs.');
      return;
    }
    if (!isJobSeeker) {
      toast.error('Only job seekers can bookmark opportunities.');
      return;
    }
    toggleSaveMutation.mutate({ job, isSaved: savedSlugs.has(job.slug) });
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Page Title & Sort Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-sand-border">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-wine-deep">
            Explore Opportunities
          </h1>
          <p className="text-xs sm:text-sm text-ink-muted mt-1">
            Browse through {totalCount} curated, high-impact career openings.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <Button
            variant="outline"
            size="sm"
            icon={SlidersHorizontal}
            onClick={() => setMobileFilterOpen(!mobileFilterOpen)}
            className="lg:hidden"
          >
            Filters
          </Button>

          <button
            type="button"
            onClick={handleShareSearch}
            className="flex items-center gap-1.5 bg-white border border-sand-border rounded-xl px-3 py-2 text-xs font-semibold text-ink-charcoal hover:text-wine-deep hover:border-wine-burgundy transition-colors shadow-xs"
            title="Copy shareable link with active filters & page"
          >
            <Share2 className="w-3.5 h-3.5 text-wine-burgundy" />
            <span className="hidden sm:inline">Share Search</span>
          </button>

          <div className="flex items-center gap-2 bg-white border border-sand-border rounded-xl px-3 py-2 text-xs text-ink-charcoal shadow-xs">
            <ArrowUpDown className="w-3.5 h-3.5 text-wine-burgundy" />
            <span className="text-ink-subtle hidden sm:inline">Sort by:</span>
            <select
              value={filters.ordering}
              onChange={(e) => updateFilters({ ordering: e.target.value })}
              className="bg-transparent font-semibold text-wine-deep focus:outline-none cursor-pointer"
            >
              <option value="-created_at">Newest First</option>
              <option value="-salary_min">Highest Compensation</option>
              <option value="-views_count">Most Popular</option>
            </select>
          </div>
        </div>
      </div>

      {/* Main Grid: Filters Sidebar + Job Listings */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        <aside className={`lg:block ${mobileFilterOpen ? 'block' : 'hidden'}`}>
          <div className="sticky top-28">
            <JobFilterSidebar
              filters={filters}
              onFilterChange={updateFilters}
              onResetFilters={handleResetFilters}
            />
          </div>
        </aside>

        <div className="lg:col-span-3 space-y-5">
          {isLoading ? (
            <div className="space-y-4">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="h-44 bg-white rounded-2xl border border-sand-border p-6 skeleton"
                />
              ))}
            </div>
          ) : isError ? (
            <div className="bg-white rounded-2xl border border-rose-200 p-10 text-center space-y-3">
              <AlertCircle className="w-10 h-10 text-rose-500 mx-auto" />
              <h3 className="font-display text-lg font-bold text-ink-charcoal">
                Unable to load opportunities
              </h3>
              <p className="text-xs text-ink-muted">
                {error?.response?.data?.detail || 'A network error occurred while fetching jobs.'}
              </p>
              <Button variant="outline" size="sm" onClick={() => refetch()}>
                Try Again
              </Button>
            </div>
          ) : jobs.length === 0 ? (
            <div className="bg-white rounded-2xl border border-sand-border p-12 text-center space-y-4">
              <Briefcase className="w-12 h-12 text-wine-burgundy/40 mx-auto" />
              <h3 className="font-display text-xl font-bold text-ink-charcoal">
                No matching opportunities found
              </h3>
              <p className="text-xs text-ink-muted max-w-md mx-auto">
                Try loosening your filters, adjusting the location or salary requirements, or clearing your search term.
              </p>
              <Button
                variant="outline"
                size="sm"
                icon={RotateCcw}
                onClick={handleResetFilters}
              >
                Clear All Filters
              </Button>
            </div>
          ) : (
            <div className={`space-y-4 transition-opacity ${isFetching ? 'opacity-80' : 'opacity-100'}`}>
              {jobs.map((job) => (
                <JobCard
                  key={job.id || job.slug}
                  job={job}
                  isSaved={savedSlugs.has(job.slug)}
                  onToggleSave={handleToggleSave}
                />
              ))}

              <JobsPagination
                currentPage={currentPage}
                totalPages={totalPages}
                totalCount={totalCount}
                pageSize={pageSize}
                hasPrev={hasPrev}
                hasNext={hasNext}
                onPageChange={handlePageChange}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Jobs;
