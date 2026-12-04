import React, { useState, useEffect, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { FileText, Upload, Sparkles, BookmarkPlus, Eye } from 'lucide-react';
import toast from 'react-hot-toast';
import Modal from '../common/Modal';
import Button from '../common/Button';
import ResumePreviewModal from '../common/ResumePreviewModal';
import applicationsApi from '../../api/applicationsApi';
import profileApi from '../../api/profileApi';
import {
  useCoverLetterTemplatesQuery,
  useCreateCoverLetterTemplateMutation,
  useStarterCoverLetterTemplatesQuery,
} from '../../hooks/useProfile';

const interpolateTemplate = (content, { job, profile }) => {
  const fullName = profile?.full_name || 'Candidate';
  const jobTitle = job?.title || 'this role';
  const companyName = job?.company?.name || 'your company';
  const skillList = (profile?.skills || [])
    .map((s) => s.skill_name)
    .filter(Boolean)
    .slice(0, 5);
  const skillsText = skillList.length > 0 ? skillList.join(', ') : 'modern software delivery';

  return (content || '')
    .replaceAll('{{full_name}}', fullName)
    .replaceAll('{{job_title}}', jobTitle)
    .replaceAll('{{company_name}}', companyName)
    .replaceAll('{{skills}}', skillsText);
};

export const ApplyModal = ({ isOpen, onClose, job, onApplicationSuccess }) => {
  const [profile, setProfile] = useState(null);
  const [resumeMode, setResumeMode] = useState('profile'); // 'profile' | 'new'
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isResumePreviewOpen, setIsResumePreviewOpen] = useState(false);

  const { data: starterTemplates = [] } = useStarterCoverLetterTemplatesQuery();
  const { data: savedTemplates = [] } = useCoverLetterTemplatesQuery(Boolean(isOpen));
  const saveTemplateMutation = useCreateCoverLetterTemplateMutation();

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm({
    defaultValues: {
      cover_letter: '',
    },
  });

  const coverLetterValue = watch('cover_letter');

  const allTemplates = useMemo(() => {
    const mine = (Array.isArray(savedTemplates) ? savedTemplates : []).map((t) => ({
      ...t,
      source: 'saved',
    }));
    const starters = (Array.isArray(starterTemplates) ? starterTemplates : []).map((t) => ({
      ...t,
      id: `starter-${t.key}`,
      source: 'starter',
    }));
    return [...mine, ...starters];
  }, [savedTemplates, starterTemplates]);

  useEffect(() => {
    if (isOpen) {
      reset();
      profileApi
        .getProfile()
        .then((data) => {
          setProfile(data);
          setResumeMode(data?.resume ? 'profile' : 'new');
        })
        .catch(() => {
          setResumeMode('new');
        });
    }
  }, [isOpen, reset]);

  const handleApplyTemplate = (template) => {
    const rendered = interpolateTemplate(template.content, { job, profile });
    setValue('cover_letter', rendered, { shouldDirty: true });
    toast.success(`Applied "${template.title}" template`);
  };

  const handleSaveAsTemplate = async () => {
    const draft = (coverLetterValue || '').trim();
    if (draft.length < 20) {
      toast.error('Write at least a brief paragraph before saving as a template.');
      return;
    }
    try {
      await saveTemplateMutation.mutateAsync({
        title: `${job?.title ? `${job.title} Pitch` : 'Custom Cover Letter'}`,
        category: 'custom',
        content: draft,
      });
    } catch {
      // handled by mutation
    }
  };

  const onSubmit = async (data) => {
    if (!job?.id) return;
    setIsSubmitting(true);

    try {
      const formData = new FormData();
      formData.append('job', job.id);
      formData.append('cover_letter', data.cover_letter || '');

      if (resumeMode === 'profile') {
        formData.append('use_profile_resume', 'true');
      } else {
        if (!data.new_resume || data.new_resume.length === 0) {
          toast.error('Please upload a resume file (PDF, DOC, DOCX)');
          setIsSubmitting(false);
          return;
        }
        const file = data.new_resume[0];
        const allowedExtensions = ['pdf', 'doc', 'docx'];
        const fileExt = file.name?.split('.').pop()?.toLowerCase();
        if (!fileExt || !allowedExtensions.includes(fileExt)) {
          toast.error('Only PDF, DOC, and DOCX documents are permitted.');
          setIsSubmitting(false);
          return;
        }
        if (file.size > 5 * 1024 * 1024) {
          toast.error('File size exceeds the 5MB limit.');
          setIsSubmitting(false);
          return;
        }
        formData.append('resume', file);
      }

      await applicationsApi.applyToJob(formData);
      toast.success(`Application submitted for ${job.title}!`);
      if (onApplicationSuccess) onApplicationSuccess();
      onClose();
    } catch (err) {
      console.error('Apply error:', err);
      const detail =
        err?.response?.data?.non_field_errors?.[0] ||
        err?.response?.data?.detail ||
        err?.response?.data?.job?.[0] ||
        err?.response?.data?.resume?.[0] ||
        'Unable to submit application. Please check requirements.';
      toast.error(detail);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!job) return null;

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title={`Apply to ${job.title}`}
        subtitle={`Posting by ${job.company?.name || 'Company'}`}
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
          {/* Resume Selection */}
          <div className="space-y-3">
            <label className="text-xs font-bold uppercase tracking-wider text-ink-muted block">
              Select Resume Document
            </label>

            {profile?.resume && (
              <div className="flex items-center justify-between gap-2 p-3.5 rounded-xl border border-sand-border hover:border-wine-burgundy bg-sand-canvas/40 transition-colors">
                <label className="flex items-center gap-3 cursor-pointer flex-1">
                  <input
                    type="radio"
                    name="resume_choice"
                    value="profile"
                    checked={resumeMode === 'profile'}
                    onChange={() => setResumeMode('profile')}
                    className="w-4 h-4 text-wine-deep accent-wine-deep"
                  />
                  <FileText className="w-5 h-5 text-wine-deep flex-shrink-0" />
                  <div className="flex flex-col text-xs">
                    <span className="font-semibold text-ink-charcoal">
                      Use saved profile resume
                    </span>
                    <span className="text-ink-subtle">
                      Attached to your JobCrest profile (1-Click ready)
                    </span>
                  </div>
                </label>
                <button
                  type="button"
                  onClick={() => setIsResumePreviewOpen(true)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-sand-border bg-white text-[11px] font-semibold text-wine-deep hover:bg-wine-tint transition-colors"
                >
                  <Eye className="w-3 h-3" /> Preview
                </button>
              </div>
            )}

            {/* Option: Upload new resume */}
            <div>
              <label className="flex items-center gap-3 p-3.5 rounded-xl border border-sand-border cursor-pointer hover:border-wine-burgundy bg-sand-canvas/40 transition-colors">
                <input
                  type="radio"
                  name="resume_choice"
                  value="new"
                  checked={resumeMode === 'new'}
                  onChange={() => setResumeMode('new')}
                  className="w-4 h-4 text-wine-deep accent-wine-deep"
                />
                <Upload className="w-5 h-5 text-wine-deep" />
                <div className="flex flex-col text-xs">
                  <span className="font-semibold text-ink-charcoal">
                    Upload tailored resume
                  </span>
                  <span className="text-ink-subtle">
                    Customized for this vacancy (PDF, DOC, DOCX up to 5MB)
                  </span>
                </div>
              </label>

              {resumeMode === 'new' && (
                <div className="mt-3 pl-7">
                  <input
                    type="file"
                    accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                    {...register('new_resume', {
                      required: resumeMode === 'new' ? 'Resume is required' : false,
                    })}
                    className="block w-full text-xs text-ink-muted file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-wine-deep file:text-white hover:file:bg-wine-burgundy cursor-pointer"
                  />
                  {errors.new_resume && (
                    <p className="text-xs text-status-error mt-1">
                      {errors.new_resume.message}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Cover Letter Templates & Textarea */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-bold uppercase tracking-wider text-ink-muted">
                Cover Note & Introduction
              </label>
              <button
                type="button"
                onClick={handleSaveAsTemplate}
                disabled={saveTemplateMutation.isPending}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-wine-burgundy hover:text-wine-deep transition-colors"
              >
                <BookmarkPlus className="w-3.5 h-3.5" /> Save draft as template
              </button>
            </div>

            {allTemplates.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] text-ink-subtle flex items-center gap-1 mr-1">
                  <Sparkles className="w-3 h-3 text-wine-burgundy" /> Templates:
                </span>
                {allTemplates.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => handleApplyTemplate(tpl)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors ${
                      tpl.source === 'saved'
                        ? 'bg-wine-tint/70 text-wine-deep border-wine-burgundy/30 hover:bg-wine-deep hover:text-white'
                        : 'bg-sand-canvas text-ink-charcoal border-sand-border hover:border-wine-burgundy hover:text-wine-deep'
                    }`}
                  >
                    {tpl.title}
                  </button>
                ))}
              </div>
            )}

            <textarea
              rows={5}
              placeholder="Share why you are an exceptional match for this opportunity, key achievements, and availability... or click a template above to pre-fill."
              {...register('cover_letter')}
              className="w-full bg-white border border-sand-border rounded-xl p-3 text-xs text-ink-charcoal placeholder:text-ink-subtle focus:outline-none focus:border-wine-deep focus:ring-2 focus:ring-wine-burgundy/15 transition-all resize-y"
            />
          </div>

          {/* Action Buttons */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-sand-border">
            <Button variant="outline" size="sm" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              isLoading={isSubmitting}
            >
              Submit Application
            </Button>
          </div>
        </form>
      </Modal>

      <ResumePreviewModal
        isOpen={isResumePreviewOpen}
        onClose={() => setIsResumePreviewOpen(false)}
        resumeUrl={profile?.resume}
        candidateName={profile?.full_name || 'My Resume'}
      />
    </>
  );
};

export default ApplyModal;
