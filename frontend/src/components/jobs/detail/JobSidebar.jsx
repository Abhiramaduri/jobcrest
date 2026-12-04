import React from 'react';
import { Link } from 'react-router-dom';
import { Globe, Users, Sparkles, Star } from 'lucide-react';
import Button from '../../common/Button';
import CompanyVerificationBadge from '../../common/CompanyVerificationBadge';
import { formatSalaryWithCurrency } from '../../../utils/currencies';

export const JobSidebar = ({
  job,
  company,
  formattedSalary,
  currencyInfo,
  recommendedJobs,
  onApply,
}) => {
  return (
    <div className="space-y-6">
      {/* Quick Facts Card */}
      <div className="bg-white rounded-2xl border border-sand-border p-6 shadow-wine-sm space-y-4">
        <h4 className="text-xs font-bold uppercase tracking-wider text-wine-deep">
          Opportunity Breakdown
        </h4>

        <div className="space-y-3.5 text-xs divide-y divide-sand-border/60">
          <div className="pt-2 flex items-center justify-between">
            <span className="text-ink-muted">Compensation</span>
            <div className="flex items-center gap-1.5 font-bold text-wine-deep">
              <span>{formattedSalary}</span>
              {job.salary_currency && (
                <span className="text-[10px] font-semibold text-wine-burgundy bg-wine-tint px-1.5 py-0.5 rounded border border-wine-burgundy/15">
                  {currencyInfo.code}
                </span>
              )}
            </div>
          </div>
          <div className="pt-3.5 flex items-center justify-between">
            <span className="text-ink-muted">Employment Type</span>
            <span className="font-semibold text-ink-charcoal capitalize">{job.job_type}</span>
          </div>
          <div className="pt-3.5 flex items-center justify-between">
            <span className="text-ink-muted">Experience Required</span>
            <span className="font-semibold text-ink-charcoal">
              {job.experience_min} {job.experience_max ? `- ${job.experience_max} yrs` : '+ yrs'}
            </span>
          </div>
          <div className="pt-3.5 flex items-center justify-between">
            <span className="text-ink-muted">Open Vacancies</span>
            <span className="font-semibold text-ink-charcoal">{job.vacancies || 1}</span>
          </div>
          {job.application_deadline && (
            <div className="pt-3.5 flex items-center justify-between">
              <span className="text-ink-muted">Application Deadline</span>
              <span className="font-semibold text-wine-burgundy">{job.application_deadline}</span>
            </div>
          )}
        </div>

        <Button variant="primary" size="md" onClick={onApply} className="w-full mt-2">
          Apply to Opportunity
        </Button>
      </div>

      {/* Company Profile Card */}
      {company && (
        <div className="bg-white rounded-2xl border border-sand-border p-6 shadow-wine-sm space-y-4">
          <h4 className="text-xs font-bold uppercase tracking-wider text-wine-deep">
            About the Organization
          </h4>

          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-sand-canvas border border-sand-border flex items-center justify-center font-display font-bold text-wine-deep text-lg">
              {(company.name || 'C')[0]}
            </div>
            <div className="space-y-0.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <h5 className="font-bold text-sm text-ink-charcoal">{company.name}</h5>
                <CompanyVerificationBadge
                  isVerified={company.is_verified}
                  status={company.verification_status}
                  variant="compact"
                />
              </div>
              {company.industry && (
                <p className="text-xs text-ink-muted">{company.industry}</p>
              )}
              {company.reviews_count > 0 && (
                <p className="text-[11px] font-semibold text-amber-700 flex items-center gap-1">
                  <Star className="w-3 h-3 fill-amber-400 text-amber-500" />
                  {company.average_rating} ({company.reviews_count} review{company.reviews_count === 1 ? '' : 's'})
                </p>
              )}
            </div>
          </div>

          {company.description && (
            <p className="text-xs text-ink-muted leading-relaxed line-clamp-4">
              {company.description}
            </p>
          )}

          <div className="space-y-2 text-xs text-ink-muted pt-2 border-t border-sand-border">
            {company.company_size && (
              <div className="flex items-center gap-2">
                <Users className="w-3.5 h-3.5 text-wine-burgundy" />
                <span>{company.company_size} employees</span>
              </div>
            )}
            {company.website && (
              <div className="flex items-center gap-2">
                <Globe className="w-3.5 h-3.5 text-wine-burgundy" />
                <a
                  href={company.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-wine-deep hover:underline truncate"
                >
                  {company.website}
                </a>
              </div>
            )}
            {company.slug && (
              <Link
                to={`/companies/${company.slug}`}
                className="inline-block pt-1 text-xs font-bold text-wine-deep hover:text-wine-burgundy hover:underline"
              >
                View Company Profile & Reviews &rarr;
              </Link>
            )}
          </div>
        </div>
      )}

      {/* Similar Recommended Jobs */}
      {recommendedJobs.length > 0 && (
        <div className="bg-white rounded-2xl border border-sand-border p-6 shadow-wine-sm space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-wine-deep flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-wine-burgundy" />
              Similar Openings
            </h4>
            <Link
              to={job.category?.id ? `/jobs?category=${job.category.id}` : '/jobs'}
              className="text-[11px] font-semibold text-wine-burgundy hover:underline"
            >
              View all
            </Link>
          </div>
          <div className="space-y-3">
            {recommendedJobs.map((recJob) => {
              const recSalary = formatSalaryWithCurrency(
                recJob.salary_min,
                recJob.salary_max,
                recJob.salary_currency
              );
              return (
                <Link
                  key={recJob.id || recJob.slug}
                  to={`/jobs/${recJob.slug}`}
                  className="block p-3.5 rounded-xl border border-sand-border hover:border-wine-burgundy hover:bg-wine-tint/30 transition-all space-y-1.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <h6 className="font-bold text-xs text-wine-deep hover:text-wine-burgundy line-clamp-1">
                      {recJob.title}
                    </h6>
                    {recJob.is_remote && (
                      <span className="shrink-0 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-50 text-status-success border border-emerald-200/80">
                        Remote
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-ink-muted line-clamp-1">
                    {recJob.company?.name} • {recJob.location || 'Remote'}
                  </p>
                  <div className="flex items-center justify-between text-[10px] pt-0.5">
                    <span className="capitalize font-medium text-ink-subtle">
                      {recJob.job_type?.replace('_', ' ') || 'Full time'}
                    </span>
                    {recSalary && (
                      <span className="font-bold text-wine-deep">{recSalary}</span>
                    )}
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export default JobSidebar;
