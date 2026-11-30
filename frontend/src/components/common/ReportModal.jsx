import React, { useState } from 'react';
import { Flag, AlertTriangle, ShieldCheck } from 'lucide-react';
import Modal from './Modal';
import Button from './Button';
import Input from './Input';
import jobsApi from '../../api/jobsApi';
import { useAuth } from '../../context/AuthContext';
import toast from 'react-hot-toast';

const REPORT_REASONS = [
  { value: 'spam', label: 'Spam, advertising, or misleading content' },
  { value: 'fraud_scam', label: 'Scam, fraud, or fee demanded from applicant' },
  { value: 'impersonation', label: 'Impersonating another legitimate company or recruiter' },
  { value: 'harassment', label: 'Offensive, discriminatory, or inappropriate language' },
  { value: 'expired_fake', label: 'Expired, closed, or nonexistent position' },
  { value: 'other', label: 'Other violation' },
];

export const ReportModal = ({
  isOpen,
  onClose,
  reportType = 'job', // 'job' or 'company'
  targetTitle = '',
  targetIdentifier = '', // slug or id
}) => {
  const { user } = useAuth();
  const [reason, setReason] = useState('spam');
  const [details, setDetails] = useState('');
  const [reporterEmail, setReporterEmail] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const payload = {
        report_type: reportType,
        reason,
        details,
        reporter_email: user?.email || reporterEmail,
      };

      if (reportType === 'job') {
        payload.job_identifier = targetIdentifier;
      } else {
        payload.company_identifier = targetIdentifier;
      }

      await jobsApi.reportContent(payload);
      setIsSubmitted(true);
      toast.success('Report submitted. Thank you for helping keep JobCrest safe.');
    } catch (err) {
      console.error('Failed to submit report:', err);
      toast.error(err?.response?.data?.detail || 'Failed to submit report. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    setIsSubmitted(false);
    setReason('spam');
    setDetails('');
    setReporterEmail('');
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={isSubmitted ? "Report Received" : `Report ${reportType === 'job' ? 'Job Posting' : 'Company'}`}
      subtitle={targetTitle ? `Target: "${targetTitle}"` : undefined}
    >
      {isSubmitted ? (
        <div className="py-6 text-center space-y-4">
          <div className="w-14 h-14 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto border border-emerald-200">
            <ShieldCheck className="w-8 h-8" />
          </div>
          <div className="space-y-1">
            <h4 className="font-display text-lg font-bold text-wine-deep">
              Thank You for Your Vigilance
            </h4>
            <p className="text-xs text-ink-muted max-w-sm mx-auto">
              Our moderation team will investigate this {reportType} and take appropriate enforcement action if it violates our trust and safety policies.
            </p>
          </div>
          <div className="pt-2">
            <Button variant="primary" size="sm" onClick={handleClose}>
              Done
            </Button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="flex items-center gap-2 p-3 bg-wine-tint/40 border border-wine-burgundy/20 rounded-xl text-xs text-wine-deep">
            <AlertTriangle className="w-4 h-4 text-wine-burgundy flex-shrink-0" />
            <span>
              All reports are reviewed by JobCrest administrators. False or malicious reports may result in account penalties.
            </span>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-ink-muted uppercase tracking-wider block">
              Reason for Violation
            </label>
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full bg-white border border-sand-border rounded-xl px-3.5 py-2.5 text-xs text-ink-charcoal focus:outline-none focus:border-wine-deep"
              required
            >
              {REPORT_REASONS.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>

          {!user && (
            <Input
              label="Your Contact Email (Optional)"
              type="email"
              placeholder="you@example.com"
              value={reporterEmail}
              onChange={(e) => setReporterEmail(e.target.value)}
              helperText="We will only use this to follow up regarding your report."
            />
          )}

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-ink-muted uppercase tracking-wider block">
              Additional Specific Details
            </label>
            <textarea
              rows={4}
              placeholder="Please provide any relevant details, links, or context to help our investigation..."
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              className="w-full bg-white border border-sand-border rounded-xl p-3 text-xs text-ink-charcoal focus:outline-none focus:border-wine-deep"
              required
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-sand-border">
            <Button type="button" variant="outline" size="sm" onClick={handleClose}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              icon={Flag}
              isLoading={isSubmitting}
            >
              Submit Report
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
};

export default ReportModal;
