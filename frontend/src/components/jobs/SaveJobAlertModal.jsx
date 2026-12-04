import React, { useState, useEffect, useMemo } from 'react';
import { Bell, Sparkles } from 'lucide-react';
import Modal from '../common/Modal';
import Button from '../common/Button';
import { useCategoriesQuery, useCreateJobAlertMutation } from '../../hooks/useJobs';

export const SaveJobAlertModal = ({ isOpen, onClose, filters = {} }) => {
  const { data: categories = [] } = useCategoriesQuery();
  const createAlertMutation = useCreateJobAlertMutation();

  const categoryName = useMemo(() => {
    if (!filters.category) return '';
    const match = categories.find(
      (c) => String(c.id) === String(filters.category) || String(c.uuid) === String(filters.category)
    );
    return match?.name || '';
  }, [categories, filters.category]);

  const suggestedName = useMemo(() => {
    const parts = [];
    if (filters.search) parts.push(filters.search);
    if (categoryName) parts.push(categoryName);
    if (filters.location) parts.push(filters.location);
    if (filters.is_remote === 'true' || filters.is_remote === true) parts.push('Remote');
    if (filters.job_type) parts.push(filters.job_type);
    return parts.length > 0 ? parts.slice(0, 3).join(' · ') : 'All New Opportunities';
  }, [filters, categoryName]);

  const [name, setName] = useState(suggestedName);
  const [frequency, setFrequency] = useState('daily');

  useEffect(() => {
    if (isOpen) {
      setName(suggestedName);
      setFrequency('daily');
    }
  }, [isOpen, suggestedName]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;

    const payload = {
      name: name.trim(),
      search: filters.search || '',
      location: filters.location || '',
      category: filters.category || null,
      job_type: filters.job_type || '',
      is_remote:
        filters.is_remote === 'true' || filters.is_remote === true
          ? true
          : filters.is_remote === 'false'
          ? false
          : null,
      salary_min: filters.salary_min ? Number(filters.salary_min) : null,
      skills: filters.skills || '',
      frequency,
      is_active: true,
    };

    try {
      await createAlertMutation.mutateAsync(payload);
      onClose();
    } catch {
      // handled by mutation onError
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Create Job Alert"
      subtitle="Get matching roles delivered straight to your inbox"
      maxWidth="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label className="text-xs font-bold uppercase tracking-wider text-ink-muted">
            Alert Name
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Senior React Roles · Remote"
            required
            className="w-full bg-white border border-sand-border rounded-xl px-3.5 py-2.5 text-xs text-ink-charcoal focus:outline-none focus:border-wine-deep focus:ring-2 focus:ring-wine-burgundy/15"
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-bold uppercase tracking-wider text-ink-muted">
            Email Digest Frequency
          </label>
          <div className="grid grid-cols-2 gap-2.5">
            {[
              { value: 'daily', label: 'Daily Digest' },
              { value: 'weekly', label: 'Weekly Digest' },
            ].map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setFrequency(opt.value)}
                className={`p-2.5 rounded-xl border text-xs font-semibold transition-all ${
                  frequency === opt.value
                    ? 'bg-wine-deep text-white border-wine-deep shadow-xs'
                    : 'bg-sand-canvas/50 text-ink-charcoal border-sand-border hover:border-wine-burgundy'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-3.5 rounded-2xl bg-sand-canvas/60 border border-sand-border space-y-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-ink-muted flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-wine-burgundy" /> Active Search Criteria
          </span>
          <div className="flex flex-wrap gap-1.5 text-[11px]">
            {filters.search && (
              <span className="px-2 py-0.5 rounded-md bg-white border border-sand-border font-medium">
                Keyword: {filters.search}
              </span>
            )}
            {categoryName && (
              <span className="px-2 py-0.5 rounded-md bg-white border border-sand-border font-medium">
                Category: {categoryName}
              </span>
            )}
            {filters.location && (
              <span className="px-2 py-0.5 rounded-md bg-white border border-sand-border font-medium">
                Location: {filters.location}
              </span>
            )}
            {filters.job_type && (
              <span className="px-2 py-0.5 rounded-md bg-white border border-sand-border font-medium capitalize">
                Type: {filters.job_type}
              </span>
            )}
            {(filters.is_remote === 'true' || filters.is_remote === true) && (
              <span className="px-2 py-0.5 rounded-md bg-white border border-sand-border font-medium">
                Remote Only
              </span>
            )}
            {filters.salary_min && (
              <span className="px-2 py-0.5 rounded-md bg-white border border-sand-border font-medium">
                Min Salary: ₹{Number(filters.salary_min).toLocaleString()}
              </span>
            )}
            {filters.skills && (
              <span className="px-2 py-0.5 rounded-md bg-white border border-sand-border font-medium">
                Skills: {filters.skills}
              </span>
            )}
            {!filters.search &&
              !categoryName &&
              !filters.location &&
              !filters.job_type &&
              filters.is_remote !== 'true' &&
              !filters.salary_min &&
              !filters.skills && (
                <span className="text-ink-muted italic">
                  All newly published opportunities
                </span>
              )}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-sand-border">
          <Button type="button" variant="ghost" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            size="sm"
            icon={Bell}
            isLoading={createAlertMutation.isPending}
          >
            Save Alert
          </Button>
        </div>
      </form>
    </Modal>
  );
};

export default SaveJobAlertModal;
