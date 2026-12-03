import React from 'react';
import Badge from '../../common/Badge';

export const JobDescriptionSections = ({ job }) => {
  return (
    <div className="lg:col-span-2 space-y-8">
      <section className="bg-white rounded-2xl border border-sand-border p-6 sm:p-8 shadow-wine-sm space-y-4">
        <h3 className="font-display text-xl font-bold text-wine-deep">
          Role Overview
        </h3>
        <div className="text-sm text-ink-charcoal leading-relaxed whitespace-pre-line font-normal">
          {job.description}
        </div>
      </section>

      {job.responsibilities && (
        <section className="bg-white rounded-2xl border border-sand-border p-6 sm:p-8 shadow-wine-sm space-y-4">
          <h3 className="font-display text-xl font-bold text-wine-deep">
            Key Responsibilities & Deliverables
          </h3>
          <div className="text-sm text-ink-charcoal leading-relaxed whitespace-pre-line font-normal">
            {job.responsibilities}
          </div>
        </section>
      )}

      {job.requirements && (
        <section className="bg-white rounded-2xl border border-sand-border p-6 sm:p-8 shadow-wine-sm space-y-4">
          <h3 className="font-display text-xl font-bold text-wine-deep">
            Experience & Qualifications
          </h3>
          <div className="text-sm text-ink-charcoal leading-relaxed whitespace-pre-line font-normal">
            {job.requirements}
          </div>
        </section>
      )}

      {job.skills_required && job.skills_required.length > 0 && (
        <section className="bg-white rounded-2xl border border-sand-border p-6 sm:p-8 shadow-wine-sm space-y-4">
          <h3 className="font-display text-xl font-bold text-wine-deep">
            Target Competencies & Tech Stack
          </h3>
          <div className="flex flex-wrap gap-2">
            {job.skills_required.map((sk) => (
              <Badge key={sk.id || sk.name} variant="default" size="md">
                {sk.name}
              </Badge>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};

export default JobDescriptionSections;
