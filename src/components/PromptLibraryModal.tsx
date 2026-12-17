import React, { useState, useMemo } from 'react';
import {
  X,
  Plus,
  Edit3,
  Trash2,
  Play,
  Search,
  Check,
  FileText,
  Copy
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { BaseModal } from './ui/BaseModal';
import type { PromptTemplate } from '../types/preferences';
export { DEFAULT_SYSTEM_PROMPTS } from '../data/defaultPrompts';
import { DEFAULT_SYSTEM_PROMPTS } from '../data/defaultPrompts';
import { useTranslation } from '../context/LanguageContext';


export interface PromptLibraryModalProps {
  isOpen: boolean;
  onClose: () => void;
  prompts?: PromptTemplate[];
  onSavePrompts?: (prompts: PromptTemplate[]) => void;
  onApplyPrompt: (promptBody: string) => void;
  onToast?: (msg: string, type?: 'info' | 'success' | 'warn' | 'error') => void;
}

export const PromptLibraryModal: React.FC<PromptLibraryModalProps> = ({
  isOpen,
  onClose,
  prompts,
  onSavePrompts,
  onApplyPrompt,
  onToast = () => {}
}) => {
  const { t: { docModals: { prompts: t } } } = useTranslation();
  const [internalPrompts, setInternalPrompts] = useState<PromptTemplate[]>(() => {
    try {
      const saved = localStorage.getItem('aipodium_custom_prompts');
      if (saved) return JSON.parse(saved);
    } catch {}
    return DEFAULT_SYSTEM_PROMPTS;
  });

  const activePrompts = prompts && prompts.length > 0 ? prompts : internalPrompts;

  const persistPrompts = (updated: PromptTemplate[]) => {
    setInternalPrompts(updated);
    try {
      localStorage.setItem('aipodium_custom_prompts', JSON.stringify(updated));
    } catch {}
    if (onSavePrompts) {
      onSavePrompts(updated);
    }
  };

  const [searchQuery, setSearchQuery] = useState('');
  const [editingPrompt, setEditingPrompt] = useState<PromptTemplate | null>(null);
  const [isAddingPrompt, setIsAddingPrompt] = useState(false);
  const [promptForm, setPromptForm] = useState({ title: '', description: '', body: '' });

  // Filter prompts by search query
  const filteredPrompts = useMemo(() => {
    if (!searchQuery.trim()) return activePrompts;
    const q = searchQuery.toLowerCase();
    return activePrompts.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        (p.description && p.description.toLowerCase().includes(q)) ||
        p.body.toLowerCase().includes(q)
    );
  }, [activePrompts, searchQuery]);

  const handleSaveForm = () => {
    if (!promptForm.title.trim() || !promptForm.body.trim()) {
      onToast(t.required, 'warn');
      return;
    }

    if (isAddingPrompt) {
      const newPrompt: PromptTemplate = {
        id: `prompt-${Date.now()}`,
        title: promptForm.title.trim(),
        description: promptForm.description.trim(),
        body: promptForm.body.trim()
      };
      const updated = [...activePrompts, newPrompt];
      persistPrompts(updated);
      onToast(t.added(newPrompt.title), 'success');
    } else if (editingPrompt) {
      const updated = activePrompts.map((p) =>
        p.id === editingPrompt.id
          ? {
              ...p,
              title: promptForm.title.trim(),
              description: promptForm.description.trim(),
              body: promptForm.body.trim()
            }
          : p
      );
      persistPrompts(updated);
      onToast(t.updated(promptForm.title), 'success');
    }

    setEditingPrompt(null);
    setIsAddingPrompt(false);
    setPromptForm({ title: '', description: '', body: '' });
  };

  const handleDelete = (id: string, title: string) => {
    if (confirm(t.confirmDelete(title))) {
      const updated = activePrompts.filter((p) => p.id !== id);
      persistPrompts(updated);
      onToast(t.deleted, 'info');
    }
  };

  const startAdd = () => {
    setIsAddingPrompt(true);
    setEditingPrompt(null);
    setPromptForm({ title: '', description: '', body: '' });
  };

  const startEdit = (p: PromptTemplate) => {
    setEditingPrompt(p);
    setIsAddingPrompt(false);
    setPromptForm({
      title: p.title,
      description: p.description || '',
      body: p.body
    });
  };

  const handleCopyBody = (body: string) => {
    navigator.clipboard.writeText(body);
    onToast(t.copied, 'info');
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <BaseModal overlayId="prompt-library-modal-overlay" titleId="prompt-library-title" onClose={onClose} overlayClassName="p-3 sm:p-4" className="w-full max-w-xl h-[520px] max-h-[88vh] text-xs font-sans">
        <motion.div
          id="prompt-library-modal-container"
          initial={{ opacity: 0, scale: 0.98, y: 6 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.98, y: 6 }}
          transition={{ duration: 0.15 }}
          className="w-full h-full rounded-xl flex flex-col overflow-hidden text-[var(--text-muted)]"
        >
          {/* Header */}
          <div className="px-6 py-4 border-b border-white/[0.07] bg-[var(--bg-surface)] flex items-center justify-between shrink-0">
            <div>
              <div className="flex items-center gap-2">
                <h2 id="prompt-library-title" className="text-sm font-medium text-[var(--text-main)]">{t.title}</h2>
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/[0.04] text-[var(--text-muted)] border border-white/[0.07]">
                  {t.count(activePrompts.length)}
                </span>
              </div>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                {t.description}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.06] rounded-md transition-colors cursor-pointer"
              title={t.close}
              aria-label={t.close}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Search & Action Bar */}
          <div className="px-6 py-2.5 border-b border-[var(--border-structural)] bg-[var(--bg-surface)]/70 flex items-center gap-2 shrink-0">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-[var(--text-tertiary)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.search}
                className="w-full bg-[var(--bg-editor)] border border-[var(--border-structural)] rounded-md pl-8 pr-3 py-1.5 text-xs text-[var(--text-main)] placeholder-[var(--text-tertiary)] focus:border-[var(--border-luminous)] outline-none transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label={t.clearSearch}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {!(isAddingPrompt || editingPrompt) && (
              <button
                type="button"
                onClick={startAdd}
                className="px-3 py-1.5 bg-[#F1F5F9] hover:bg-white text-[#0F172A] rounded-md text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 shadow-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t.add}</span>
              </button>
            )}
          </div>

          {/* Body Content */}
          <div className="flex-1 overflow-y-auto min-h-0 bg-[var(--bg-editor)] custom-scrollbar">
            {isAddingPrompt || editingPrompt ? (
              /* Add/Edit Form */
              <div className="p-6 bg-[var(--bg-editor)] border-b border-[var(--border-structural)] space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-[var(--border-structural)]">
                  <span className="text-xs font-medium text-[var(--text-main)]">
                    {isAddingPrompt ? t.addHeading : t.editHeading}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setIsAddingPrompt(false);
                      setEditingPrompt(null);
                    }}
                    aria-label={t.close}
                    className="text-[var(--text-muted)] hover:text-[var(--text-main)] p-1 rounded-md hover:bg-white/[0.06] transition-colors cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="space-y-1">
                  <label className="text-xs text-[var(--text-muted)] font-medium">{t.titleLabel}</label>
                  <input
                    type="text"
                    value={promptForm.title}
                    onChange={(e) => setPromptForm({ ...promptForm, title: e.target.value })}
                    placeholder={t.titlePlaceholder}
                    className="w-full bg-[var(--bg-surface)] border border-[var(--border-structural)] rounded-md px-3 py-1.5 text-xs text-[var(--text-main)] placeholder-[var(--text-tertiary)] outline-none focus:border-[var(--border-luminous)] transition-colors"
                    autoFocus
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs text-[var(--text-muted)] font-medium">{t.descriptionLabel}</label>
                  <input
                    type="text"
                    value={promptForm.description}
                    onChange={(e) => setPromptForm({ ...promptForm, description: e.target.value })}
                    placeholder={t.descriptionPlaceholder}
                    className="w-full bg-[var(--bg-surface)] border border-[var(--border-structural)] rounded-md px-3 py-1.5 text-xs text-[var(--text-main)] placeholder-[var(--text-tertiary)] outline-none focus:border-[var(--border-luminous)] transition-colors"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs text-[var(--text-muted)] font-medium">{t.bodyLabel}</label>
                  <textarea
                    rows={6}
                    value={promptForm.body}
                    onChange={(e) => setPromptForm({ ...promptForm, body: e.target.value })}
                    placeholder={t.bodyPlaceholder}
                    className="w-full bg-[var(--bg-surface)] border border-[var(--border-structural)] rounded-md p-3 text-xs font-mono text-[var(--text-main)] placeholder-[var(--text-tertiary)] outline-none focus:border-[var(--border-luminous)] resize-none leading-relaxed transition-colors"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-structural)]">
                  <button
                    type="button"
                    onClick={() => {
                      setIsAddingPrompt(false);
                      setEditingPrompt(null);
                    }}
                    className="px-3.5 py-1.5 bg-white/[0.05] hover:bg-white/[0.1] text-[var(--text-muted)] hover:text-[var(--text-main)] rounded-md text-xs transition-colors cursor-pointer"
                  >
                    {t.cancel}
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveForm}
                    disabled={!promptForm.title.trim() || !promptForm.body.trim()}
                    className="px-4 py-1.5 bg-[#F1F5F9] hover:bg-white disabled:opacity-50 text-[#0F172A] rounded-md text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{t.save}</span>
                  </button>
                </div>
              </div>
            ) : filteredPrompts.length === 0 ? (
              /* Empty State */
              <div className="text-center py-16 text-[var(--text-tertiary)]">
                <FileText className="w-8 h-8 mx-auto mb-2 text-[var(--text-tertiary)] opacity-60" />
                <p className="text-xs font-medium text-[var(--text-muted)]">
                  {searchQuery ? t.noResults : t.empty}
                </p>
                {searchQuery ? (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="mt-2 text-[var(--accent-primary)] hover:underline text-xs cursor-pointer"
                  >
                    {t.clearSearch}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={startAdd}
                    className="mt-3 text-[var(--text-main)] hover:bg-white/[0.08] text-xs cursor-pointer inline-flex items-center gap-1.5 bg-white/[0.04] px-3 py-1.5 rounded-md border border-[var(--border-structural)] hover:border-[var(--border-luminous)] transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{t.createFirst}</span>
                  </button>
                )}
              </div>
            ) : (
              /* Flat List of Prompts */
              <div className="divide-y divide-[var(--border-structural)]">
                {filteredPrompts.map((prompt) => (
                  <div
                    key={prompt.id}
                    className="py-3.5 px-6 hover:bg-white/[0.03] flex items-start justify-between gap-3 group transition-colors"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-medium text-[var(--text-main)]">{prompt.title}</span>
                        {prompt.description && (
                          <span className="text-[11px] text-[var(--text-muted)] truncate max-w-[280px]">
                            {prompt.description}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[var(--text-muted)] line-clamp-2 font-mono mt-1 leading-relaxed">
                        {prompt.body}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0 pt-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          onApplyPrompt(prompt.body);
                          onClose();
                        }}
                        className="px-2.5 py-1 rounded-md bg-white/[0.05] hover:bg-white/[0.1] text-xs text-[var(--text-main)] transition-colors cursor-pointer flex items-center gap-1"
                        title={t.insertTitle}
                      >
                        <Play className="w-3 h-3 fill-current text-[var(--accent-primary)]" />
                        <span>{t.insert}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleCopyBody(prompt.body)}
                        className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.06] transition-colors cursor-pointer"
                        title={t.copy}
                        aria-label={t.copy}
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => startEdit(prompt)}
                        className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.06] transition-colors cursor-pointer"
                        title={t.edit}
                        aria-label={t.edit}
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDelete(prompt.id, prompt.title)}
                        className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                        title={t.delete}
                        aria-label={t.delete}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="px-6 py-3 border-t border-[var(--border-structural)] bg-[var(--bg-surface)] flex items-center justify-between shrink-0 text-[var(--text-muted)] text-xs">
            <span>{t.footer}</span>
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-md bg-white/[0.06] hover:bg-white/[0.1] text-[var(--text-main)] text-xs transition-colors cursor-pointer font-medium"
            >
              {t.close}
            </button>
          </div>
        </motion.div>
      </BaseModal>
    </AnimatePresence>
  );
};
