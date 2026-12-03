import React from 'react';
import { Sparkles, CheckCircle2, ArrowUpRight } from 'lucide-react';

const getStrengthMeta = (score) => {
  if (score >= 90) {
    return {
      label: 'All-Star Profile',
      badgeClass: 'bg-emerald-50 text-status-success border-emerald-200',
      barClass: 'bg-status-success',
    };
  }
  if (score >= 75) {
    return {
      label: 'Strong Match Ready',
      badgeClass: 'bg-wine-tint text-wine-deep border-wine-burgundy/20',
      barClass: 'bg-wine-deep',
    };
  }
  if (score >= 50) {
    return {
      label: 'Growing Profile',
      badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
      barClass: 'bg-amber-500',
    };
  }
  return {
    label: 'Getting Started',
    badgeClass: 'bg-sand-surface text-ink-muted border-sand-border',
    barClass: 'bg-wine-burgundy',
  };
};

export const ProfileHeaderCard = ({
  profile,
  completeness = 0,
  completenessItems = [],
  onJumpToSection,
  onToggleOpenToWork,
}) => {
  const strength = getStrengthMeta(completeness);
  const missingItems = completenessItems.filter((item) => !item.completed);

  return (
    <div className="bg-white rounded-3xl border border-sand-border p-6 sm:p-8 shadow-wine-sm space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl wine-gradient-bg text-white flex items-center justify-center font-display font-bold text-2xl shadow-wine-sm">
            {(profile?.full_name || 'U')[0]}
          </div>
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-wine-deep">
              {profile?.full_name || 'Your Profile'}
            </h1>
            <p className="text-xs sm:text-sm text-ink-muted mt-0.5">
              {profile?.headline || 'No headline set yet'}
            </p>
          </div>
        </div>

        <label className="flex items-center gap-2.5 p-2.5 bg-sand-canvas rounded-xl border border-sand-border cursor-pointer select-none">
          <input
            type="checkbox"
            checked={profile?.is_open_to_work ?? true}
            onChange={(e) => onToggleOpenToWork(e.target.checked)}
            className="w-4 h-4 rounded text-wine-deep accent-wine-deep"
          />
          <span className="text-xs font-semibold text-wine-deep">
            Open to Opportunities
          </span>
        </label>
      </div>

      {/* Completeness Meter */}
      <div className="p-4 sm:p-5 bg-sand-canvas/50 border border-sand-border rounded-2xl space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
          <div className="flex items-center gap-2">
            <span className="text-ink-charcoal flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-wine-burgundy" /> Profile Completeness
            </span>
            <span
              className={`px-2 py-0.5 rounded-full border text-[10px] font-semibold ${strength.badgeClass}`}
            >
              {strength.label}
            </span>
          </div>
          <span className="text-wine-deep text-sm">{completeness}%</span>
        </div>

        <div className="w-full bg-sand-border/70 rounded-full h-2.5 overflow-hidden">
          <div
            className={`${strength.barClass} h-2.5 rounded-full transition-all duration-500 ease-out`}
            style={{ width: `${completeness}%` }}
          />
        </div>

        {completenessItems.length > 0 && (
          <div className="flex flex-wrap gap-2 pt-1">
            {completenessItems.map((item) =>
              item.completed ? (
                <span
                  key={item.key}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50/70 border border-emerald-200/80 text-[11px] font-medium text-status-success"
                >
                  <CheckCircle2 className="w-3 h-3" />
                  {item.label}
                </span>
              ) : (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => onJumpToSection && onJumpToSection(item.sectionId)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-sand-border hover:border-wine-burgundy hover:bg-wine-tint/40 text-[11px] font-semibold text-wine-deep transition-colors"
                >
                  +{item.points}% {item.label}
                  <ArrowUpRight className="w-3 h-3 text-wine-burgundy" />
                </button>
              )
            )}
          </div>
        )}

        <p className="text-[11px] text-ink-muted">
          {missingItems.length === 0
            ? 'Your profile is 100% complete — you stand out to top recruiters on JobCrest.'
            : 'Profiles with 80%+ completeness receive up to 4x more direct interview requests.'}
        </p>
      </div>
    </div>
  );
};

export default ProfileHeaderCard;
