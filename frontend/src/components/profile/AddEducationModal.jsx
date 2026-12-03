import React, { useState } from 'react';
import Modal from '../common/Modal';
import Input from '../common/Input';
import Button from '../common/Button';

const INITIAL_EDU = {
  degree: '',
  institution: '',
  field_of_study: '',
  start_year: '',
  end_year: '',
  is_current: false,
  grade: '',
};

export const AddEducationModal = ({ isOpen, onClose, onAdd, isSubmitting }) => {
  const [newEdu, setNewEdu] = useState(INITIAL_EDU);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const payload = {
      degree: newEdu.degree,
      institution: newEdu.institution,
      field_of_study: newEdu.field_of_study,
      start_year: Number(newEdu.start_year),
      end_year: newEdu.is_current
        ? null
        : newEdu.end_year
        ? Number(newEdu.end_year)
        : null,
      is_current: Boolean(newEdu.is_current),
      grade: newEdu.grade,
    };
    const ok = await onAdd(payload);
    if (ok) {
      setNewEdu(INITIAL_EDU);
      onClose();
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Add Education Degree">
      <form onSubmit={handleSubmit} className="space-y-4">
        <Input
          label="Degree (e.g. B.Tech, M.S., MBA)"
          value={newEdu.degree}
          onChange={(e) => setNewEdu({ ...newEdu, degree: e.target.value })}
          required
        />
        <Input
          label="Institution / University"
          value={newEdu.institution}
          onChange={(e) => setNewEdu({ ...newEdu, institution: e.target.value })}
          required
        />
        <Input
          label="Field of Study"
          value={newEdu.field_of_study}
          onChange={(e) => setNewEdu({ ...newEdu, field_of_study: e.target.value })}
        />
        <div className="grid grid-cols-2 gap-3">
          <Input
            label="Start Year"
            type="number"
            placeholder="2020"
            value={newEdu.start_year}
            onChange={(e) => setNewEdu({ ...newEdu, start_year: e.target.value })}
            required
          />
          <Input
            label="End Year (or Expected)"
            type="number"
            placeholder={newEdu.is_current ? 'Present' : '2024'}
            disabled={newEdu.is_current}
            value={newEdu.is_current ? '' : newEdu.end_year}
            onChange={(e) => setNewEdu({ ...newEdu, end_year: e.target.value })}
          />
        </div>
        <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-ink-charcoal select-none">
          <input
            type="checkbox"
            checked={newEdu.is_current}
            onChange={(e) => {
              const checked = e.target.checked;
              setNewEdu({
                ...newEdu,
                is_current: checked,
                end_year: checked ? '' : newEdu.end_year,
              });
            }}
            className="w-4 h-4 rounded text-wine-deep accent-wine-deep cursor-pointer"
          />
          <span>Currently studying here</span>
        </label>
        <Input
          label="Grade / GPA"
          placeholder="e.g. 3.8 / 4.0 or 8.5 CGPA"
          value={newEdu.grade}
          onChange={(e) => setNewEdu({ ...newEdu, grade: e.target.value })}
        />
        <div className="flex justify-end gap-2 pt-3 border-t border-sand-border">
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" size="sm" isLoading={isSubmitting}>
            Save Education
          </Button>
        </div>
      </form>
    </Modal>
  );
};

export default AddEducationModal;
