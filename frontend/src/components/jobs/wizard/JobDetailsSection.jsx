import React from 'react';
import { Calendar } from 'lucide-react';
import Input from '../../common/Input';

export const JobDetailsSection = ({
  register,
  errors,
  allSkills,
  selectedSkills,
  onToggleSkill,
}) => {
  return (
    <div className="space-y-6">
      {/* Application Deadline */}
      <div className="sm:w-1/2">
        <Input
          label="Application Closing Date"
          type="date"
          icon={Calendar}
          {...register('application_deadline')}
        />
      </div>

      {/* Skills Required Tag Multi-Select */}
      <div className="space-y-2">
        <label className="text-xs font-bold uppercase tracking-wider text-ink-muted block">
          Required Technical Competencies
        </label>
        <div className="flex flex-wrap gap-2 max-h-40 overflow-y-auto p-3 bg-sand-canvas/40 border border-sand-border rounded-xl">
          {allSkills.map((sk) => {
            const isSelected = selectedSkills.includes(sk.id);
            return (
              <button
                key={sk.id}
                type="button"
                onClick={() => onToggleSkill(sk.id)}
                className={`text-xs px-3 py-1.5 rounded-lg border transition-all ${
                  isSelected
                    ? 'bg-wine-deep text-white border-wine-deep font-semibold shadow-xs'
                    : 'bg-white text-ink-charcoal border-sand-border hover:bg-wine-tint'
                }`}
              >
                {sk.name}
              </button>
            );
          })}
        </div>
      </div>

      {/* Role Overview */}
      <div className="space-y-1.5">
        <label className="text-xs font-bold uppercase tracking-wider text-ink-muted">
          Role Summary & Mission
        </label>
        <textarea
          rows={4}
          placeholder="Outline the mission of this position, the team context, and overall objectives..."
          {...register('description', { required: 'Role description is required' })}
          className="w-full bg-white border border-sand-border rounded-xl p-3 text-sm text-ink-charcoal focus:outline-none focus:border-wine-deep"
        />
        {errors.description && (
          <p className="text-xs text-status-error">{errors.description.message}</p>
        )}
      </div>

      {/* Responsibilities */}
      <div className="space-y-1.5">
        <label className="text-xs font-bold uppercase tracking-wider text-ink-muted">
          Core Responsibilities & Deliverables
        </label>
        <textarea
          rows={4}
          placeholder="Specify day-to-day deliverables, code ownership, sprint cadence, and cross-functional partnerships..."
          {...register('responsibilities', { required: 'Responsibilities are required' })}
          className="w-full bg-white border border-sand-border rounded-xl p-3 text-sm text-ink-charcoal focus:outline-none focus:border-wine-deep"
        />
        {errors.responsibilities && (
          <p className="text-xs text-status-error">{errors.responsibilities.message}</p>
        )}
      </div>

      {/* Requirements */}
      <div className="space-y-1.5">
        <label className="text-xs font-bold uppercase tracking-wider text-ink-muted">
          Qualifications & Must-Haves
        </label>
        <textarea
          rows={4}
          placeholder="Degree requirements, specific tech stack proficiencies, architectural patterns, or communication skills..."
          {...register('requirements')}
          className="w-full bg-white border border-sand-border rounded-xl p-3 text-sm text-ink-charcoal focus:outline-none focus:border-wine-deep"
        />
      </div>
    </div>
  );
};

export default JobDetailsSection;
