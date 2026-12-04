import React, { useState } from 'react';
import { Calendar, Sparkles } from 'lucide-react';
import Input from '../../common/Input';
import Button from '../../common/Button';

export const JobDetailsSection = ({
  register,
  errors,
  allSkills,
  selectedSkills,
  onToggleSkill,
  onGenerateAI,
  isGeneratingAI = false,
}) => {
  const [aiNotes, setAiNotes] = useState('');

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

      {/* AI Job Description Writer Bar */}
      {onGenerateAI && (
        <div className="p-4 rounded-2xl border border-wine-burgundy/25 bg-wine-tint/35 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-wine-deep flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-wine-burgundy" /> AI Job Description Writer (Grok / Open-Source LLM)
              </h4>
              <p className="text-[11px] text-ink-muted mt-0.5">
                Auto-draft Role Summary, Responsibilities, and Requirements from your title, location, and selected skills.
              </p>
            </div>
            <Button
              type="button"
              variant="primary"
              size="sm"
              icon={Sparkles}
              isLoading={isGeneratingAI}
              onClick={() => onGenerateAI(aiNotes)}
              className="flex-shrink-0"
            >
              Generate with AI
            </Button>
          </div>
          <input
            type="text"
            value={aiNotes}
            onChange={(e) => setAiNotes(e.target.value)}
            placeholder="Optional AI focus notes (e.g. 'owning payments ledger latency, mentoring 4 engineers, equity perks')"
            className="w-full bg-white border border-sand-border rounded-xl px-3.5 py-2 text-xs text-ink-charcoal placeholder:text-ink-subtle focus:outline-none focus:border-wine-deep"
          />
        </div>
      )}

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
