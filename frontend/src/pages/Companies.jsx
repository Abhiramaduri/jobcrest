import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Building2,
  MapPin,
  Users,
  Search,
  Flag,
  Star,
  BadgeCheck,
} from 'lucide-react';
import { useCompaniesQuery } from '../hooks/useCompanies';
import Badge from '../components/common/Badge';
import CompanyVerificationBadge from '../components/common/CompanyVerificationBadge';
import ReportModal from '../components/common/ReportModal';

export const Companies = () => {
  const [search, setSearch] = useState('');
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [reportingCompany, setReportingCompany] = useState(null);
  const { data, isLoading } = useCompaniesQuery();

  const companies = useMemo(
    () => (Array.isArray(data) ? data : data?.results || []),
    [data]
  );

  const filteredCompanies = companies.filter((c) => {
    if (verifiedOnly && !(c.is_verified || c.verification_status === 'approved')) {
      return false;
    }
    const q = search.toLowerCase();
    return (
      (c.name || '').toLowerCase().includes(q) ||
      (c.industry || '').toLowerCase().includes(q) ||
      (c.location || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-sand-border">
        <div>
          <Badge variant="default" size="sm">
            Employer Directory & Reviews
          </Badge>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-wine-deep mt-1">
            Featured Companies Hiring
          </h1>
          <p className="text-xs sm:text-sm text-ink-muted mt-1">
            Explore verified organizations, employee ratings, and open requisitions
          </p>
        </div>

        {/* Search & Verified Toggle */}
        <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
          <button
            type="button"
            onClick={() => setVerifiedOnly(!verifiedOnly)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold transition-all ${
              verifiedOnly
                ? 'bg-emerald-50 text-status-success border-emerald-300 shadow-xs'
                : 'bg-white text-ink-charcoal border-sand-border hover:border-wine-burgundy'
            }`}
          >
            <BadgeCheck className="w-3.5 h-3.5" />
            Verified Only
          </button>

          <div className="relative flex-1 md:w-72">
            <Search className="w-4 h-4 absolute left-3 top-3 text-ink-subtle pointer-events-none" />
            <input
              type="text"
              placeholder="Search by company or industry..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-white border border-sand-border rounded-xl pl-9 pr-3 py-2 text-xs text-ink-charcoal focus:outline-none focus:border-wine-deep shadow-xs"
            />
          </div>
        </div>
      </div>

      {/* Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="h-56 bg-white rounded-2xl border border-sand-border skeleton" />
          ))}
        </div>
      ) : filteredCompanies.length === 0 ? (
        <div className="bg-white rounded-3xl border border-sand-border p-12 text-center space-y-3 shadow-wine-sm">
          <Building2 className="w-10 h-10 text-wine-burgundy/40 mx-auto" />
          <h3 className="font-display text-lg font-bold text-ink-charcoal">
            No Companies Found
          </h3>
          <p className="text-xs text-ink-muted">
            Try adjusting your search query or filter toggle.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredCompanies.map((c) => (
            <div
              key={c.id || c.slug}
              className="bg-white rounded-2xl border border-sand-border p-6 shadow-wine-sm hover:border-wine-burgundy hover:shadow-wine-md hover:-translate-y-1 transition-all flex flex-col justify-between min-h-[16.5rem]"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-12 h-12 rounded-xl bg-sand-canvas border border-sand-border flex items-center justify-center font-display font-bold text-wine-deep text-lg flex-shrink-0">
                      {c.logo ? (
                        <img src={c.logo} alt={c.name} className="w-full h-full object-cover rounded-xl" />
                      ) : (
                        (c.name || 'C')[0]
                      )}
                    </div>
                    <div className="min-w-0">
                      <Link
                        to={`/companies/${c.slug}`}
                        className="font-display text-lg font-bold text-ink-charcoal hover:text-wine-deep transition-colors line-clamp-1 block"
                      >
                        {c.name}
                      </Link>
                      <p className="text-xs text-wine-burgundy font-semibold truncate">
                        {c.industry || 'Technology'}
                      </p>
                    </div>
                  </div>
                  <div className="shrink-0 pt-0.5">
                    <CompanyVerificationBadge
                      isVerified={c.is_verified}
                      status={c.verification_status}
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2 text-xs">
                  {c.reviews_count > 0 ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200/80 text-amber-800 font-semibold text-[11px]">
                      <Star className="w-3 h-3 fill-amber-400 text-amber-500" />
                      {c.average_rating} · {c.reviews_count} review{c.reviews_count === 1 ? '' : 's'}
                    </span>
                  ) : (
                    <span className="text-[11px] text-ink-subtle italic">No reviews yet</span>
                  )}
                </div>

                {c.description && (
                  <p className="text-xs text-ink-muted leading-relaxed line-clamp-3">
                    {c.description}
                  </p>
                )}
              </div>

              <div className="pt-4 mt-4 border-t border-sand-border/70 flex items-center justify-between text-xs text-ink-subtle gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  {c.location && (
                    <span className="flex items-center gap-1 truncate">
                      <MapPin className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{c.location}</span>
                    </span>
                  )}
                  {c.company_size && (
                    <span className="flex items-center gap-1 shrink-0">
                      <Users className="w-3.5 h-3.5" /> {c.company_size}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <button
                    onClick={() => setReportingCompany(c)}
                    className="p-1 text-ink-subtle hover:text-rose-600 transition-colors"
                    title={`Report ${c.name}`}
                  >
                    <Flag className="w-3.5 h-3.5" />
                  </button>
                  <Link
                    to={`/companies/${c.slug}`}
                    className="font-semibold text-ink-charcoal hover:text-wine-deep hover:underline"
                  >
                    Reviews
                  </Link>
                  <Link
                    to={`/jobs?search=${encodeURIComponent(c.name)}`}
                    className="font-bold text-wine-deep hover:text-wine-burgundy hover:underline flex items-center gap-0.5"
                  >
                    Jobs &rarr;
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {reportingCompany && (
        <ReportModal
          isOpen={Boolean(reportingCompany)}
          onClose={() => setReportingCompany(null)}
          reportType="company"
          targetTitle={reportingCompany.name}
          targetIdentifier={reportingCompany.slug}
        />
      )}
    </div>
  );
};

export default Companies;
