import React from 'react';
import {
  Bookmark,
  Briefcase,
  CheckCircle2,
  Eye,
  Flag,
  MapPin,
  Share2,
  Sparkles,
  Zap,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import Badge from '../../common/Badge';
import Button from '../../common/Button';
import CompanyVerificationBadge from '../../common/CompanyVerificationBadge';

export const JobHeroCard = ({
  job,
  company,
  isSaved,
  hasApplied = false,
  canOneClickApply = false,
  isOneClickApplying = false,
  onShare,
  onToggleSave,
  onReport,
  onOneClickApply,
  onApply,
}) => {
  return (
    <div className="bg-white border border-sand-border rounded-3xl p-6 sm:p-8 shadow-wine-md relative overflow-hidden">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-start sm:items-center gap-5">
          <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl border border-sand-border bg-sand-canvas flex items-center justify-center overflow-hidden flex-shrink-0 shadow-xs">
            {company.logo ? (
              <img
                src={company.logo}
                alt={company.name || 'Company'}
                className="w-full h-full object-cover"
                onError={(e) => {
                  e.target.style.display = 'none';
                  e.target.parentElement.innerHTML = `<span class="font-display font-bold text-wine-deep text-2xl">${(company.name || 'J')[0]}</span>`;
                }}
              />
            ) : (
              <span className="font-display font-bold text-wine-deep text-2xl">
                {(company.name || 'J')[0]}
              </span>
            )}
          </div>

          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              {company.slug ? (
                <Link
                  to={`/companies/${company.slug}`}
                  className="text-xs font-bold uppercase tracking-wider text-wine-burgundy hover:underline"
                >
                  {company.name || 'Confidential Employer'}
                </Link>
              ) : (
                <span className="text-xs font-bold uppercase tracking-wider text-wine-burgundy">
                  {company.name || 'Confidential Employer'}
                </span>
              )}
              <CompanyVerificationBadge
                isVerified={company.is_verified}
                status={company.verification_status}
              />
            </div>
            <h1 className="font-display text-2xl sm:text-3xl lg:text-4xl font-extrabold text-wine-deep">
              {job.title}
            </h1>
            <div className="flex flex-wrap items-center gap-3 text-xs text-ink-muted pt-1">
              {job.location && (
                <span className="flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-wine-burgundy" /> {job.location}
                </span>
              )}
              <span className="flex items-center gap-1">
                <Briefcase className="w-3.5 h-3.5 text-wine-burgundy" />{' '}
                <span className="capitalize">{job.job_type || 'Full-time'}</span>
              </span>
              {job.is_remote && (
                <Badge variant="success" size="sm" icon={Sparkles}>
                  Remote
                </Badge>
              )}
              {job.views_count !== undefined && (
                <span className="flex items-center gap-1 text-ink-subtle">
                  <Eye className="w-3.5 h-3.5" /> {job.views_count} views
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Action CTAs */}
        <div className="flex items-center gap-3 flex-shrink-0">
          <button
            onClick={onShare}
            className="p-3 rounded-xl border border-sand-border text-ink-muted hover:text-wine-deep hover:bg-wine-tint transition-all"
            title="Share Link"
          >
            <Share2 className="w-4 h-4" />
          </button>
          <button
            onClick={onToggleSave}
            className={`p-3 rounded-xl border transition-all ${
              isSaved
                ? 'bg-wine-deep text-white border-wine-deep shadow-wine-sm'
                : 'border-sand-border text-ink-muted hover:text-wine-deep hover:bg-wine-tint'
            }`}
            title={isSaved ? 'Bookmarked' : 'Save Opportunity'}
          >
            <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`} />
          </button>
          <button
            onClick={onReport}
            className="p-3 rounded-xl border border-sand-border text-ink-muted hover:text-rose-600 hover:bg-rose-50 transition-all"
            title="Report this job posting"
          >
            <Flag className="w-4 h-4" />
          </button>
          {hasApplied ? (
            <Button
              variant="outline"
              size="lg"
              icon={CheckCircle2}
              disabled
              className="text-sm px-6 border-emerald-300 text-status-success bg-emerald-50/70"
            >
              Applied
            </Button>
          ) : canOneClickApply ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="primary"
                size="lg"
                icon={Zap}
                isLoading={isOneClickApplying}
                onClick={onOneClickApply}
                className="shadow-wine-md text-sm px-5"
                title="Submit immediately using your saved profile resume"
              >
                1-Click Apply
              </Button>
              <Button
                variant="outline"
                size="lg"
                onClick={onApply}
                className="text-sm px-4"
              >
                Add Note
              </Button>
            </div>
          ) : (
            <Button
              variant="primary"
              size="lg"
              onClick={onApply}
              className="shadow-wine-md text-sm sm:text-base px-7"
            >
              Apply Now
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};

export default JobHeroCard;
