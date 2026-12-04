import React, { useState, useMemo } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Building2,
  Calendar,
  Edit3,
  Flag,
  Globe,
  MapPin,
  MessageSquarePlus,
  Star,
  ThumbsUp,
  Trash2,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  useCompanyDetailQuery,
  useCompanyReviewsQuery,
  useCreateCompanyReviewMutation,
  useDeleteCompanyReviewMutation,
  useMarkReviewHelpfulMutation,
  useUpdateCompanyReviewMutation,
} from '../hooks/useCompanies';
import { useJobsQuery } from '../hooks/useJobs';
import Button from '../components/common/Button';
import Modal from '../components/common/Modal';
import ReportModal from '../components/common/ReportModal';
import CompanyVerificationBadge from '../components/common/CompanyVerificationBadge';
import StarRating from '../components/common/StarRating';
import { ListRowSkeleton } from '../components/common/Skeleton';
import toast from 'react-hot-toast';

const EMPLOYMENT_STATUS_LABELS = {
  current: 'Current Employee',
  former: 'Former Employee',
  interviewed: 'Interview Candidate',
};

export const CompanyDetail = () => {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { isAuthenticated, isJobSeeker } = useAuth();

  const { data: company, isLoading: isLoadingCompany } = useCompanyDetailQuery(slug);
  const { data: reviewsPayload, isLoading: isLoadingReviews } = useCompanyReviewsQuery(slug);
  const { data: jobsData } = useJobsQuery(
    company?.name ? { search: company.name, page_size: 12 } : { page_size: 6 }
  );

  const createReviewMutation = useCreateCompanyReviewMutation(slug);
  const updateReviewMutation = useUpdateCompanyReviewMutation(slug);
  const deleteReviewMutation = useDeleteCompanyReviewMutation(slug);
  const helpfulMutation = useMarkReviewHelpfulMutation(slug);

  const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);
  const [editingReview, setEditingReview] = useState(null);
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);

  const [formState, setFormState] = useState({
    rating: 5,
    title: '',
    role_title: '',
    employment_status: 'current',
    pros: '',
    cons: '',
    is_recommended: true,
  });

  const reviews = reviewsPayload?.results || [];
  const summary = reviewsPayload?.summary || {
    average_rating: company?.average_rating ?? null,
    reviews_count: company?.reviews_count ?? 0,
    recommend_percentage: company?.recommend_percentage ?? null,
    distribution: { '5': 0, '4': 0, '3': 0, '2': 0, '1': 0 },
  };

  const ownReview = useMemo(
    () => reviews.find((r) => r.is_own_review) || null,
    [reviews]
  );

  const companyOpenJobs = useMemo(() => {
    if (!company || !jobsData) return [];
    const list = Array.isArray(jobsData) ? jobsData : jobsData.results || [];
    return list.filter((j) => j.company?.slug === company.slug).slice(0, 6);
  }, [company, jobsData]);

  const openWriteModal = (reviewToEdit = null) => {
    if (!isAuthenticated) {
      navigate(`/login?redirect=/companies/${slug}`);
      return;
    }
    if (!isJobSeeker && !reviewToEdit) {
      toast.error('Only job seeker accounts can submit company reviews.');
      return;
    }
    if (reviewToEdit) {
      setEditingReview(reviewToEdit);
      setFormState({
        rating: reviewToEdit.rating,
        title: reviewToEdit.title,
        role_title: reviewToEdit.role_title || '',
        employment_status: reviewToEdit.employment_status || 'current',
        pros: reviewToEdit.pros,
        cons: reviewToEdit.cons,
        is_recommended: Boolean(reviewToEdit.is_recommended),
      });
    } else {
      setEditingReview(null);
      setFormState({
        rating: 5,
        title: '',
        role_title: '',
        employment_status: 'current',
        pros: '',
        cons: '',
        is_recommended: true,
      });
    }
    setIsReviewModalOpen(true);
  };

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    try {
      if (editingReview) {
        await updateReviewMutation.mutateAsync({
          reviewId: editingReview.id,
          payload: formState,
        });
      } else {
        await createReviewMutation.mutateAsync(formState);
      }
      setIsReviewModalOpen(false);
    } catch {
      // handled by mutation
    }
  };

  const handleDeleteReview = (reviewId) => {
    if (!window.confirm('Delete your review for this company?')) return;
    deleteReviewMutation.mutate(reviewId);
  };

  const handleHelpful = (reviewId) => {
    if (!isAuthenticated) {
      toast.error('Sign in to mark reviews as helpful.');
      return;
    }
    helpfulMutation.mutate(reviewId);
  };

  if (isLoadingCompany) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-12 space-y-6">
        <div className="h-52 rounded-3xl border border-sand-border skeleton" />
        <div className="h-80 rounded-3xl border border-sand-border skeleton" />
      </div>
    );
  }

  if (!company) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-20 text-center space-y-4">
        <Building2 className="w-12 h-12 text-wine-burgundy/40 mx-auto" />
        <h2 className="font-display text-2xl font-bold text-wine-deep">Company Not Found</h2>
        <Link to="/companies">
          <Button variant="primary" size="sm">
            Back to Directory
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <Link
        to="/companies"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-muted hover:text-wine-deep transition-colors"
      >
        <ArrowLeft className="w-4 h-4" /> Back to Company Directory
      </Link>

      {/* Organization Header Card */}
      <div className="bg-white border border-sand-border rounded-3xl p-6 sm:p-8 shadow-wine-md space-y-6">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-6">
          <div className="flex items-start gap-5">
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-sand-canvas border border-sand-border flex items-center justify-center font-display font-bold text-wine-deep text-2xl flex-shrink-0 overflow-hidden">
              {company.logo ? (
                <img src={company.logo} alt={company.name} className="w-full h-full object-cover" />
              ) : (
                (company.name || 'C')[0]
              )}
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-wine-deep">
                  {company.name}
                </h1>
                <CompanyVerificationBadge
                  isVerified={company.is_verified}
                  status={company.verification_status}
                  showPending
                />
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs text-ink-muted">
                {company.industry && (
                  <span className="font-semibold text-wine-burgundy">{company.industry}</span>
                )}
                {company.location && (
                  <span className="flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-wine-burgundy" /> {company.location}
                  </span>
                )}
                {company.company_size && (
                  <span className="flex items-center gap-1">
                    <Users className="w-3.5 h-3.5 text-wine-burgundy" /> {company.company_size} employees
                  </span>
                )}
                {company.founded_year && (
                  <span className="flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-wine-burgundy" /> Est. {company.founded_year}
                  </span>
                )}
                {company.website && (
                  <a
                    href={company.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1 text-wine-deep hover:underline font-medium"
                  >
                    <Globe className="w-3.5 h-3.5" /> Website
                  </a>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setIsReportModalOpen(true)}
              className="p-2.5 rounded-xl border border-sand-border text-ink-muted hover:text-rose-600 hover:bg-rose-50 transition-colors"
              title={`Report ${company.name}`}
            >
              <Flag className="w-4 h-4" />
            </button>
            <Button
              variant="primary"
              size="md"
              icon={MessageSquarePlus}
              onClick={() => openWriteModal(ownReview)}
            >
              {ownReview ? 'Edit Your Review' : 'Write a Review'}
            </Button>
          </div>
        </div>

        {company.description && (
          <p className="text-sm text-ink-muted leading-relaxed border-t border-sand-border/70 pt-4">
            {company.description}
          </p>
        )}
      </div>

      {/* Main Content: Reviews Breakdown + List & Open Jobs Sidebar */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-6">
          {/* Rating Summary & Distribution */}
          <div className="bg-white rounded-3xl border border-sand-border p-6 shadow-wine-sm grid grid-cols-1 sm:grid-cols-2 gap-6 items-center">
            <div className="space-y-2">
              <span className="text-xs font-bold uppercase tracking-wider text-ink-muted">
                Overall Employee & Candidate Rating
              </span>
              <div className="flex items-baseline gap-3">
                <span className="font-display text-4xl font-extrabold text-wine-deep">
                  {summary.average_rating ?? '—'}
                </span>
                <div className="space-y-0.5">
                  <StarRating value={summary.average_rating || 0} size="md" />
                  <p className="text-xs text-ink-muted">
                    Based on {summary.reviews_count} review{summary.reviews_count === 1 ? '' : 's'}
                  </p>
                </div>
              </div>
              {summary.recommend_percentage !== null && summary.recommend_percentage !== undefined && (
                <p className="text-xs font-semibold text-status-success pt-1">
                  {summary.recommend_percentage}% would recommend working or interviewing here
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              {[5, 4, 3, 2, 1].map((star) => {
                const count = summary.distribution?.[String(star)] || 0;
                const pct = summary.reviews_count ? Math.round((count / summary.reviews_count) * 100) : 0;
                return (
                  <div key={star} className="flex items-center gap-2 text-xs">
                    <span className="w-8 font-semibold text-ink-charcoal flex items-center gap-0.5">
                      {star} <Star className="w-3 h-3 fill-amber-400 text-amber-500" />
                    </span>
                    <div className="flex-1 h-2 bg-sand-canvas rounded-full overflow-hidden border border-sand-border/60">
                      <div
                        className="h-full bg-amber-400 rounded-full transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="w-7 text-right text-ink-subtle text-[11px]">{count}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Reviews Feed */}
          <div className="space-y-4">
            <h2 className="font-display text-xl font-bold text-wine-deep">
              Company Reviews ({reviews.length})
            </h2>

            {isLoadingReviews ? (
              <ListRowSkeleton count={3} height="h-36" />
            ) : reviews.length === 0 ? (
              <div className="bg-white rounded-3xl border border-sand-border p-10 text-center space-y-3 shadow-wine-sm">
                <Star className="w-10 h-10 text-amber-400/60 mx-auto" />
                <h3 className="font-display text-lg font-bold text-ink-charcoal">
                  No reviews shared yet
                </h3>
                <p className="text-xs text-ink-muted max-w-sm mx-auto">
                  Be the first job seeker to share candid interview or workplace insights about {company.name}.
                </p>
                <Button variant="outline" size="sm" onClick={() => openWriteModal(null)}>
                  Write the First Review
                </Button>
              </div>
            ) : (
              reviews.map((rev) => (
                <div
                  key={rev.id}
                  className="bg-white rounded-2xl border border-sand-border p-6 shadow-wine-sm space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <StarRating value={rev.rating} size="sm" showValue />
                        <span className="px-2 py-0.5 rounded-full bg-sand-canvas border border-sand-border text-[10px] font-semibold text-ink-muted">
                          {EMPLOYMENT_STATUS_LABELS[rev.employment_status] || rev.employment_status}
                        </span>
                        {rev.is_recommended && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[10px] font-semibold text-status-success">
                            Recommends
                          </span>
                        )}
                      </div>
                      <h3 className="font-display text-base font-bold text-wine-deep">
                        {rev.title}
                      </h3>
                      <p className="text-[11px] text-ink-subtle">
                        {rev.role_title ? `${rev.role_title} · ` : ''}
                        by {rev.reviewer_username} · {new Date(rev.created_at).toLocaleDateString()}
                      </p>
                    </div>

                    {rev.is_own_review && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openWriteModal(rev)}
                          className="p-1.5 rounded-lg border border-sand-border text-ink-muted hover:text-wine-deep hover:bg-wine-tint transition-colors"
                          title="Edit review"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteReview(rev.id)}
                          className="p-1.5 rounded-lg border border-sand-border text-ink-muted hover:text-rose-600 hover:bg-rose-50 transition-colors"
                          title="Delete review"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="p-3 rounded-xl bg-emerald-50/50 border border-emerald-200/70 space-y-1">
                      <span className="font-bold text-status-success uppercase tracking-wider text-[10px]">
                        Pros
                      </span>
                      <p className="text-ink-charcoal leading-relaxed whitespace-pre-line">
                        {rev.pros}
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-rose-50/50 border border-rose-200/70 space-y-1">
                      <span className="font-bold text-rose-700 uppercase tracking-wider text-[10px]">
                        Cons
                      </span>
                      <p className="text-ink-charcoal leading-relaxed whitespace-pre-line">
                        {rev.cons}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-end pt-1">
                    <button
                      type="button"
                      onClick={() => handleHelpful(rev.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border border-sand-border bg-sand-canvas/40 hover:border-wine-burgundy text-xs font-semibold text-ink-muted hover:text-wine-deep transition-colors"
                    >
                      <ThumbsUp className="w-3.5 h-3.5" />
                      Helpful ({rev.helpful_count || 0})
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Sidebar: Open Roles at Company */}
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-sand-border p-6 shadow-wine-sm space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-wine-deep">
                Open Positions
              </h4>
              <Link
                to={`/jobs?search=${encodeURIComponent(company.name)}`}
                className="text-[11px] font-semibold text-wine-burgundy hover:underline"
              >
                View all
              </Link>
            </div>

            {companyOpenJobs.length === 0 ? (
              <p className="text-xs text-ink-subtle italic">
                No active published openings listed currently.
              </p>
            ) : (
              <div className="space-y-3">
                {companyOpenJobs.map((j) => (
                  <Link
                    key={j.id || j.slug}
                    to={`/jobs/${j.slug}`}
                    className="block p-3.5 rounded-xl border border-sand-border hover:border-wine-burgundy hover:bg-wine-tint/30 transition-all space-y-1"
                  >
                    <h5 className="font-bold text-xs text-wine-deep line-clamp-1">
                      {j.title}
                    </h5>
                    <p className="text-[11px] text-ink-muted">
                      {j.location || 'Remote'} · <span className="capitalize">{j.job_type}</span>
                    </p>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Write / Edit Review Modal */}
      <Modal
        isOpen={isReviewModalOpen}
        onClose={() => setIsReviewModalOpen(false)}
        title={editingReview ? `Edit Review for ${company.name}` : `Review ${company.name}`}
        subtitle="Share honest insights to help other candidates evaluate this employer"
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSubmitReview} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-bold uppercase tracking-wider text-ink-muted block">
              Overall Rating
            </label>
            <StarRating
              value={formState.rating}
              onChange={(r) => setFormState({ ...formState, rating: r })}
              size="lg"
              showValue
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-bold uppercase tracking-wider text-ink-muted">
                Relationship
              </label>
              <select
                value={formState.employment_status}
                onChange={(e) => setFormState({ ...formState, employment_status: e.target.value })}
                className="w-full bg-white border border-sand-border rounded-xl px-3 py-2 text-xs text-ink-charcoal"
              >
                <option value="current">Current Employee</option>
                <option value="former">Former Employee</option>
                <option value="interviewed">Interview Candidate</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold uppercase tracking-wider text-ink-muted">
                Role Title (Optional)
              </label>
              <input
                type="text"
                placeholder="e.g. Senior Backend Engineer"
                value={formState.role_title}
                onChange={(e) => setFormState({ ...formState, role_title: e.target.value })}
                className="w-full bg-white border border-sand-border rounded-xl px-3 py-2 text-xs text-ink-charcoal"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold uppercase tracking-wider text-ink-muted">
              Review Headline
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Strong engineering ownership and transparent culture"
              value={formState.title}
              onChange={(e) => setFormState({ ...formState, title: e.target.value })}
              className="w-full bg-white border border-sand-border rounded-xl px-3 py-2 text-xs text-ink-charcoal"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold uppercase tracking-wider text-ink-muted">
              Pros
            </label>
            <textarea
              rows={3}
              required
              placeholder="What stands out positively about the team, compensation, or interview process?"
              value={formState.pros}
              onChange={(e) => setFormState({ ...formState, pros: e.target.value })}
              className="w-full bg-white border border-sand-border rounded-xl p-3 text-xs text-ink-charcoal"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold uppercase tracking-wider text-ink-muted">
              Cons
            </label>
            <textarea
              rows={3}
              required
              placeholder="What challenges or areas for improvement should candidates know?"
              value={formState.cons}
              onChange={(e) => setFormState({ ...formState, cons: e.target.value })}
              className="w-full bg-white border border-sand-border rounded-xl p-3 text-xs text-ink-charcoal"
            />
          </div>

          <label className="flex items-center gap-2 text-xs font-semibold text-ink-charcoal cursor-pointer">
            <input
              type="checkbox"
              checked={formState.is_recommended}
              onChange={(e) => setFormState({ ...formState, is_recommended: e.target.checked })}
              className="rounded accent-wine-deep"
            />
            I recommend {company.name} to other professionals
          </label>

          <div className="flex justify-end gap-2.5 pt-3 border-t border-sand-border">
            <Button type="button" variant="ghost" size="sm" onClick={() => setIsReviewModalOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              isLoading={createReviewMutation.isPending || updateReviewMutation.isPending}
            >
              {editingReview ? 'Save Changes' : 'Publish Review'}
            </Button>
          </div>
        </form>
      </Modal>

      <ReportModal
        isOpen={isReportModalOpen}
        onClose={() => setIsReportModalOpen(false)}
        reportType="company"
        targetTitle={company.name}
        targetIdentifier={company.slug}
      />
    </div>
  );
};

export default CompanyDetail;
