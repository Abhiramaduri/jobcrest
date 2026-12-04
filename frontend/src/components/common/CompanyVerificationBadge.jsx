import React from 'react';
import { BadgeCheck, Clock, ShieldAlert } from 'lucide-react';

export const CompanyVerificationBadge = ({
  isVerified,
  status,
  variant = 'pill', // 'pill' | 'compact'
  showPending = false,
}) => {
  const verified = Boolean(isVerified || status === 'approved');

  if (verified) {
    if (variant === 'compact') {
      return (
        <span
          className="inline-flex items-center gap-0.5 text-status-success"
          title="Verified Employer on JobCrest"
        >
          <BadgeCheck className="w-4 h-4 fill-emerald-50 text-status-success" />
        </span>
      );
    }

    return (
      <span
        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-status-success border border-emerald-200"
        title="Verified Employer — Identity & domain verified by JobCrest"
      >
        <BadgeCheck className="w-3.5 h-3.5" />
        Verified
      </span>
    );
  }

  if (!showPending) return null;

  if (status === 'rejected') {
    return (
      <span
        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200"
        title="Company verification not approved"
      >
        <ShieldAlert className="w-3.5 h-3.5" />
        Unverified
      </span>
    );
  }

  return (
    <span
      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200"
      title="Awaiting administrator verification"
    >
      <Clock className="w-3 h-3" />
      Pending Verification
    </span>
  );
};

export default CompanyVerificationBadge;
