import React, { useState } from 'react';
import Modal from '../common/Modal';
import Input from '../common/Input';
import Button from '../common/Button';

const INITIAL_EXP = {
  company_name: '',
  role_title: '',
  start_date: '',
  end_date: '',
  is_current: false,
  description: '',
};

export const AddExperienceModal = ({ isOpen, onClose, onAdd, isSubmitting }) => {
  const [newExp, setNewExp] = useState(INITIAL_EXP);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const ok = await onAdd(newExp);
    if (ok) {
      setNewExp(INITIAL_EXP);
      onClose();
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Add Work Experience">
      <form onSubmit={handleSubmit} className="space-y-4">
        <Input
          label="Role Title"
          placeholder="e.g. Senior Frontend Engineer"
          value={newExp.role_title}
          onChange={(e) => setNewExp({ ...newExp, role_title: e.target.value })}
          required
        />
        <Input
          label="Company Name"
          placeholder="e.g. Stripe, Acme Corp"
          value={newExp.company_name}
          onChange={(e) => setNewExp({ ...newExp, company_name: e.target.value })}
          required
        />
        <div className="grid grid-cols-2 gap-3">
          <Input
            label="Start Date"
            type="date"
            value={newExp.start_date}
            onChange={(e) => setNewExp({ ...newExp, start_date: e.target.value })}
            required
          />
          <Input
            label="End Date"
            type="date"
            disabled={newExp.is_current}
            value={newExp.end_date}
            onChange={(e) => setNewExp({ ...newExp, end_date: e.target.value })}
          />
        </div>
        <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-ink-charcoal">
          <input
            type="checkbox"
            checked={newExp.is_current}
            onChange={(e) => setNewExp({ ...newExp, is_current: e.target.checked })}
            className="rounded accent-wine-deep"
          />
          I currently work here
        </label>
        <div className="space-y-1.5">
          <label className="text-xs font-bold uppercase tracking-wider text-ink-muted">
            Description & Highlights
          </label>
          <textarea
            rows={4}
            placeholder="Architected micro-frontends, scaled systems, mentored juniors..."
            value={newExp.description}
            onChange={(e) => setNewExp({ ...newExp, description: e.target.value })}
            className="w-full bg-white border border-sand-border rounded-xl p-3 text-xs text-ink-charcoal focus:outline-none focus:border-wine-deep"
          />
        </div>
        <div className="flex justify-end gap-2 pt-3 border-t border-sand-border">
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" size="sm" isLoading={isSubmitting}>
            Save Experience
          </Button>
        </div>
      </form>
    </Modal>
  );
};

export default AddExperienceModal;
