import React, { useState } from 'react';
import { FileText, Plus, Sparkles, Trash2 } from 'lucide-react';
import Button from '../common/Button';
import {
  useCoverLetterTemplatesQuery,
  useCreateCoverLetterTemplateMutation,
  useDeleteCoverLetterTemplateMutation,
  useStarterCoverLetterTemplatesQuery,
} from '../../hooks/useProfile';

export const CoverLetterTemplatesCard = () => {
  const { data: savedTemplates = [], isLoading } = useCoverLetterTemplatesQuery(true);
  const { data: starterTemplates = [] } = useStarterCoverLetterTemplatesQuery();
  const createMutation = useCreateCoverLetterTemplateMutation();
  const deleteMutation = useDeleteCoverLetterTemplateMutation();

  const [isAdding, setIsAdding] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');

  const handleSave = async (e) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;
    try {
      await createMutation.mutateAsync({
        title: title.trim(),
        category: 'custom',
        content: content.trim(),
      });
      setTitle('');
      setContent('');
      setIsAdding(false);
    } catch {
      // handled by mutation
    }
  };

  return (
    <section
      id="profile-cover-letters"
      className="scroll-mt-24 bg-white rounded-3xl border border-sand-border p-6 sm:p-8 shadow-wine-sm space-y-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-sand-border">
        <div>
          <h3 className="font-display text-xl font-bold text-wine-deep flex items-center gap-2">
            <FileText className="w-5 h-5 text-wine-burgundy" />
            Cover Letter Templates
          </h3>
          <p className="text-xs text-ink-muted mt-0.5">
            Save reusable pitches with optional placeholders ({'{{job_title}}'}, {'{{company_name}}'}, {'{{skills}}'}) for rapid applying
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          icon={Plus}
          onClick={() => setIsAdding(!isAdding)}
        >
          {isAdding ? 'Close Form' : 'New Template'}
        </Button>
      </div>

      {isAdding && (
        <form
          onSubmit={handleSave}
          className="p-4 rounded-2xl bg-sand-canvas/50 border border-sand-border space-y-3"
        >
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Template Title (e.g. Backend Architecture Pitch)"
            required
            className="w-full bg-white border border-sand-border rounded-xl px-3.5 py-2 text-xs text-ink-charcoal focus:outline-none focus:border-wine-deep"
          />
          <textarea
            rows={4}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Hi {{company_name}} team, I'm excited to apply for {{job_title}}..."
            required
            className="w-full bg-white border border-sand-border rounded-xl p-3 text-xs text-ink-charcoal focus:outline-none focus:border-wine-deep resize-y"
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={() => setIsAdding(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={createMutation.isPending}>
              Save Template
            </Button>
          </div>
        </form>
      )}

      {/* Personal Templates */}
      <div className="space-y-3">
        {isLoading ? (
          <div className="h-16 rounded-xl border border-sand-border skeleton" />
        ) : savedTemplates.length === 0 ? (
          <p className="text-xs text-ink-subtle italic">
            You have no custom saved cover letter templates yet. Create one above or save a draft while applying.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {savedTemplates.map((tpl) => (
              <div
                key={tpl.id}
                className="p-4 rounded-2xl border border-sand-border bg-sand-canvas/40 flex flex-col justify-between gap-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <h4 className="font-bold text-xs text-wine-deep">{tpl.title}</h4>
                  <button
                    type="button"
                    onClick={() => deleteMutation.mutate(tpl.id)}
                    className="p-1 rounded text-ink-subtle hover:text-rose-600 transition-colors"
                    title="Delete template"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <p className="text-[11px] text-ink-muted line-clamp-3 whitespace-pre-line">
                  {tpl.content}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Starter Catalog Preview */}
      {starterTemplates.length > 0 && (
        <div className="pt-2 border-t border-sand-border/70 space-y-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-ink-subtle flex items-center gap-1">
            <Sparkles className="w-3 h-3 text-wine-burgundy" /> Built-In Smart Starter Templates (Available in Apply Modal)
          </span>
          <div className="flex flex-wrap gap-2">
            {starterTemplates.map((st) => (
              <button
                key={st.key}
                type="button"
                onClick={() => {
                  setIsAdding(true);
                  setTitle(st.title);
                  setContent(st.content);
                }}
                className="px-3 py-1 rounded-full bg-wine-tint/50 border border-wine-burgundy/20 text-[11px] font-semibold text-wine-deep hover:bg-wine-deep hover:text-white transition-colors"
              >
                Customize "{st.title}"
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};

export default CoverLetterTemplatesCard;
