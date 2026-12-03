import React, { useState, useEffect, useMemo } from 'react';
import { Download, ExternalLink, FileText, Loader2 } from 'lucide-react';
import Modal from './Modal';

export const ResumePreviewModal = ({
  isOpen,
  onClose,
  resumeUrl,
  candidateName,
}) => {
  const [isLoadingFrame, setIsLoadingFrame] = useState(true);

  useEffect(() => {
    if (isOpen) {
      setIsLoadingFrame(true);
    }
  }, [isOpen, resumeUrl]);

  const { isPdfPreviewable, extensionLabel } = useMemo(() => {
    if (!resumeUrl) return { isPdfPreviewable: true, extensionLabel: 'PDF' };
    try {
      const parsed = new URL(resumeUrl, window.location.origin);
      const tokenParam = parsed.searchParams.get('token');
      const pathToInspect = parsed.pathname.toLowerCase();
      // For signed download links without extension in pathname, assume PDF unless query/name says doc/docx
      if (pathToInspect.endsWith('.docx') || pathToInspect.endsWith('.doc')) {
        return {
          isPdfPreviewable: false,
          extensionLabel: pathToInspect.endsWith('.docx') ? 'DOCX' : 'DOC',
        };
      }
      if (tokenParam && tokenParam.toLowerCase().includes('docx')) {
        return { isPdfPreviewable: false, extensionLabel: 'DOCX' };
      }
      return { isPdfPreviewable: true, extensionLabel: 'PDF' };
    } catch {
      const clean = resumeUrl.split('?')[0].toLowerCase();
      if (clean.endsWith('.docx') || clean.endsWith('.doc')) {
        return {
          isPdfPreviewable: false,
          extensionLabel: clean.endsWith('.docx') ? 'DOCX' : 'DOC',
        };
      }
      return { isPdfPreviewable: true, extensionLabel: 'PDF' };
    }
  }, [resumeUrl]);

  const title = candidateName ? `${candidateName} — Resume Preview` : 'Resume Preview';

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      subtitle="Inline document viewer"
      maxWidth="max-w-4xl"
    >
      {!resumeUrl ? (
        <p className="text-sm text-ink-muted py-8 text-center">
          No resume URL is available for preview.
        </p>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-sand-border">
            <div className="flex items-center gap-2 text-xs text-ink-muted">
              <FileText className="w-4 h-4 text-wine-deep" />
              <span>Format: {extensionLabel}</span>
            </div>
            <div className="flex items-center gap-2">
              <a
                href={resumeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-sand-border bg-white text-xs font-semibold text-ink-charcoal hover:bg-sand-surface transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" /> Open in New Tab
              </a>
              <a
                href={resumeUrl}
                download
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-wine-deep text-white text-xs font-semibold hover:bg-wine-burgundy transition-colors"
              >
                <Download className="w-3.5 h-3.5" /> Download
              </a>
            </div>
          </div>

          {isPdfPreviewable ? (
            <div className="relative w-full h-[68vh] rounded-2xl border border-sand-border bg-sand-canvas overflow-hidden">
              {isLoadingFrame && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-sand-canvas/80 z-10 pointer-events-none">
                  <Loader2 className="w-6 h-6 text-wine-deep animate-spin" />
                  <span className="text-xs font-medium text-ink-muted">
                    Loading document preview...
                  </span>
                </div>
              )}
              <iframe
                src={resumeUrl}
                title={title}
                onLoad={() => setIsLoadingFrame(false)}
                className="w-full h-full border-0 bg-white"
              />
            </div>
          ) : (
            <div className="p-8 rounded-2xl border border-dashed border-sand-border bg-sand-canvas/60 text-center space-y-3">
              <FileText className="w-10 h-10 text-wine-deep mx-auto" />
              <h4 className="font-display font-bold text-base text-wine-deep">
                {extensionLabel} Document Uploaded
              </h4>
              <p className="text-xs text-ink-muted max-w-md mx-auto">
                Browser inline preview supports PDF files natively. Use the buttons above to open or download this {extensionLabel} file on your device.
              </p>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
};

export default ResumePreviewModal;
