import React from 'react';
import { MapPin } from 'lucide-react';
import Input from '../../common/Input';

export const JobBasicInfoSection = ({ register, errors, categories }) => {
  return (
    <div className="space-y-6">
      {/* Title & Category */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="sm:col-span-2">
          <Input
            label="Position Title"
            placeholder="e.g. Lead Distributed Systems Architect"
            {...register('title', { required: 'Job title is required' })}
            error={errors.title?.message}
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-semibold tracking-wide text-ink-muted uppercase">
            Discipline / Category
          </label>
          <select
            {...register('category')}
            className="w-full bg-white border border-sand-border rounded-xl px-3.5 py-2.5 text-sm text-ink-charcoal focus:outline-none focus:border-wine-deep focus:ring-2 focus:ring-wine-burgundy/15"
          >
            <option value="">Select category...</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Job Type & Remote Toggle */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center">
        <div className="space-y-1.5">
          <label className="text-xs font-semibold tracking-wide text-ink-muted uppercase">
            Employment Type
          </label>
          <select
            {...register('job_type')}
            className="w-full bg-white border border-sand-border rounded-xl px-3.5 py-2.5 text-sm text-ink-charcoal focus:outline-none focus:border-wine-deep"
          >
            <option value="full-time">Full-time</option>
            <option value="part-time">Part-time</option>
            <option value="contract">Contract</option>
            <option value="remote">Remote</option>
            <option value="internship">Internship</option>
          </select>
        </div>

        <Input
          label="Location (City, Country)"
          placeholder="e.g. Bengaluru, India or Remote"
          icon={MapPin}
          {...register('location')}
        />

        <div className="pt-6">
          <label className="flex items-center gap-2.5 p-2.5 bg-sand-canvas/50 rounded-xl border border-sand-border cursor-pointer select-none">
            <input
              type="checkbox"
              {...register('is_remote')}
              className="w-4 h-4 rounded text-wine-deep accent-wine-deep"
            />
            <span className="text-xs font-semibold text-wine-deep">
              Remote Eligible Role
            </span>
          </label>
        </div>
      </div>

      {/* Experience and Vacancies */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Input
          label="Minimum Experience (Years)"
          type="number"
          placeholder="0"
          {...register('experience_min')}
        />
        <Input
          label="Maximum Experience (Years)"
          type="number"
          placeholder="8"
          {...register('experience_max')}
        />
        <Input
          label="Number of Open Vacancies"
          type="number"
          placeholder="1"
          {...register('vacancies')}
        />
      </div>
    </div>
  );
};

export default JobBasicInfoSection;
