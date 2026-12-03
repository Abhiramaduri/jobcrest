import React from 'react';
import { Github, Linkedin, MapPin, Save } from 'lucide-react';
import Input from '../common/Input';
import Button from '../common/Button';

export const BasicProfileForm = ({
  profile,
  onChange,
  onSubmit,
  isSaving,
}) => {
  return (
    <section
      id="profile-basic"
      className="scroll-mt-24 bg-white rounded-3xl border border-sand-border p-6 sm:p-8 shadow-wine-sm space-y-6"
    >
      <div className="flex items-center justify-between pb-4 border-b border-sand-border">
        <div>
          <h3 className="font-display text-xl font-bold text-wine-deep">
            Candidate Profile Information
          </h3>
          <p className="text-xs text-ink-muted mt-0.5">
            Personalized details shared with prospective hiring executives
          </p>
        </div>
      </div>

      <form onSubmit={onSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Full Name"
            value={profile?.full_name || ''}
            onChange={(e) => onChange({ full_name: e.target.value })}
            required
          />
          <Input
            label="Professional Headline"
            placeholder="e.g. Staff Full Stack Engineer | Python & React"
            value={profile?.headline || ''}
            onChange={(e) => onChange({ headline: e.target.value })}
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-bold uppercase tracking-wider text-ink-muted">
            Executive Bio & Background
          </label>
          <textarea
            rows={4}
            placeholder="Highlight technical philosophy, key accomplishments, domain expertise, and leadership principles..."
            value={profile?.bio || ''}
            onChange={(e) => onChange({ bio: e.target.value })}
            className="w-full bg-white border border-sand-border rounded-xl p-3 text-xs text-ink-charcoal placeholder:text-ink-subtle focus:outline-none focus:border-wine-deep"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Input
            label="Current Location"
            icon={MapPin}
            placeholder="City, Country"
            value={profile?.location || ''}
            onChange={(e) => onChange({ location: e.target.value })}
          />
          <Input
            label="Total Experience (Years)"
            type="number"
            placeholder="5"
            value={profile?.experience_years ?? ''}
            onChange={(e) => onChange({ experience_years: e.target.value })}
          />
          <Input
            label="Expected CTC (₹ / Annum)"
            type="number"
            placeholder="e.g. 2400000"
            value={profile?.expected_ctc ?? ''}
            onChange={(e) => onChange({ expected_ctc: e.target.value })}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="LinkedIn Profile URL"
            icon={Linkedin}
            placeholder="https://linkedin.com/in/username"
            value={profile?.linkedin_url || ''}
            onChange={(e) => onChange({ linkedin_url: e.target.value })}
          />
          <Input
            label="GitHub Portfolio URL"
            icon={Github}
            placeholder="https://github.com/username"
            value={profile?.github_url || ''}
            onChange={(e) => onChange({ github_url: e.target.value })}
          />
        </div>

        <div className="flex justify-end pt-2">
          <Button
            type="submit"
            variant="primary"
            size="md"
            icon={Save}
            isLoading={isSaving}
          >
            Save Profile Changes
          </Button>
        </div>
      </form>
    </section>
  );
};

export default BasicProfileForm;
