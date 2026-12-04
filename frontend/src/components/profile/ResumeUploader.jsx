import React, { useState } from 'react';
import { FileText, Upload, CheckCircle2, Download, AlertCircle, RefreshCw, Eye, Sparkles } from 'lucide-react';
import profileApi from '../../api/profileApi';
import Button from '../common/Button';
import ResumePreviewModal from '../common/ResumePreviewModal';
import toast from 'react-hot-toast';

export const ResumeUploader = ({ resumeUrl, onUploadSuccess }) => {
  const [isUploading, setIsUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [parseSummary, setParseSummary] = useState(null);

  const handleFile = async (file) => {
    if (!file) return;

    const allowedExtensions = ['pdf', 'doc', 'docx'];
    const fileExt = file.name.split('.').pop()?.toLowerCase();

    if (!fileExt || !allowedExtensions.includes(fileExt)) {
      toast.error('Only PDF, DOC, and DOCX documents are permitted for resumes.');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error('File size exceeds the 5MB limit.');
      return;
    }

    setIsUploading(true);
    try {
      const response = await profileApi.uploadResume(file);
      const parsed = response?.parsed_profile_updates || null;
      if (parsed && (parsed.added_skills?.length || parsed.auto_filled_fields?.length)) {
        setParseSummary(parsed);
        const parts = [];
        if (parsed.auto_filled_fields?.length) {
          parts.push(`auto-filled ${parsed.auto_filled_fields.join(', ')}`);
        }
        if (parsed.added_skills?.length) {
          parts.push(`added ${parsed.added_skills.length} skill(s)`);
        }
        toast.success(`Resume uploaded & parsed: ${parts.join(' and ')}!`);
      } else {
        setParseSummary(null);
        toast.success('Resume uploaded successfully!');
      }
      if (onUploadSuccess) onUploadSuccess();
    } catch (err) {
      console.error('Resume upload failed:', err);
      toast.error(err?.response?.data?.detail || 'Failed to upload resume.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      handleFile(e.target.files[0]);
    }
  };

  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFile(e.dataTransfer.files[0]);
    }
  };

  return (
    <div className="space-y-4">
      {/* Existing Resume Preview Card */}
      {resumeUrl ? (
        <div className="p-4 rounded-xl border border-wine-burgundy/30 bg-wine-tint/40 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-lg bg-wine-deep text-white shadow-wine-sm">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-bold text-wine-deep flex items-center gap-1.5">
                Primary PDF Resume
                <CheckCircle2 className="w-3.5 h-3.5 text-status-success" />
              </p>
              <p className="text-[11px] text-ink-muted">
                Active document attached to your job applications
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setIsPreviewOpen(true)}
              className="px-3 py-1.5 rounded-lg bg-wine-deep text-white text-xs font-semibold hover:bg-wine-burgundy flex items-center gap-1.5 shadow-xs transition-colors"
            >
              <Eye className="w-3.5 h-3.5" /> Preview
            </button>
            <a
              href={resumeUrl}
              target="_blank"
              rel="noopener noreferrer"
              download
              className="px-3 py-1.5 rounded-lg border border-sand-border bg-white text-xs font-semibold text-wine-deep hover:bg-sand-surface flex items-center gap-1.5 shadow-xs transition-colors"
            >
              <Download className="w-3.5 h-3.5" /> Download
            </a>
          </div>
        </div>
      ) : (
        <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl flex items-center gap-2.5 text-xs text-amber-800">
          <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0" />
          <span>You haven't uploaded a master resume yet. Employers favor profiles with verified PDF resumes.</span>
        </div>
      )}

      {parseSummary && (parseSummary.auto_filled_fields?.length > 0 || parseSummary.added_skills?.length > 0) && (
        <div className="p-3.5 rounded-xl border border-emerald-200 bg-emerald-50/70 text-xs text-emerald-900 flex items-start gap-2.5">
          <Sparkles className="w-4 h-4 text-status-success flex-shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <p className="font-bold">Resume Auto-Fill Complete</p>
            {parseSummary.auto_filled_fields?.length > 0 && (
              <p>
                Updated empty profile fields:{' '}
                <span className="font-semibold">
                  {parseSummary.auto_filled_fields.map((f) => f.replace('_', ' ')).join(', ')}
                </span>
              </p>
            )}
            {parseSummary.added_skills?.length > 0 && (
              <p>
                Detected skills:{' '}
                <span className="font-semibold">{parseSummary.added_skills.join(', ')}</span>
              </p>
            )}
          </div>
        </div>
      )}

      {/* Upload Drop Zone */}
      <div
        onDragEnter={handleDrag}
        onDragLeave={handleDrag}
        onDragOver={handleDrag}
        onDrop={handleDrop}
        className={`border-2 border-dashed rounded-2xl p-6 text-center transition-all ${
          dragActive
            ? 'border-wine-deep bg-wine-tint/60 scale-[1.01]'
            : 'border-sand-border hover:border-wine-burgundy/50 bg-white'
        }`}
      >
        <div className="max-w-sm mx-auto space-y-3 flex flex-col items-center">
          <div className="w-12 h-12 rounded-xl bg-sand-canvas flex items-center justify-center text-wine-deep">
            {isUploading ? (
              <RefreshCw className="w-5 h-5 animate-spin" />
            ) : (
              <Upload className="w-5 h-5" />
            )}
          </div>
          <div>
            <p className="text-xs font-bold text-ink-charcoal">
              {isUploading ? 'Uploading Resume...' : 'Drop your resume (PDF, DOC, DOCX) here, or browse'}
            </p>
            <p className="text-[11px] text-ink-subtle mt-0.5">
              Supports PDF, DOC, and DOCX documents up to 5MB
            </p>
          </div>

          <label className="cursor-pointer">
            <span className="inline-flex items-center justify-center font-medium rounded-xl text-xs px-4 py-2 gap-1.5 shadow-wine-sm bg-wine-deep text-white hover:bg-wine-burgundy transition-all">
              Choose File
            </span>
            <input
              type="file"
              accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              onChange={handleChange}
              disabled={isUploading}
              className="hidden"
            />
          </label>
        </div>
      </div>

      <ResumePreviewModal
        isOpen={isPreviewOpen}
        onClose={() => setIsPreviewOpen(false)}
        resumeUrl={resumeUrl}
        candidateName="My Resume"
      />
    </div>
  );
};

export default ResumeUploader;
