import React from 'react';
import { X, FileText, Folder } from 'lucide-react';
import { BaseModal } from '../ui/BaseModal';

export interface NewFileModalProps {
  isOpen: boolean;
  onClose: () => void;
  fileNameInput: string;
  onFileNameChange: (value: string) => void;
  folderTarget: string;
  onFolderTargetChange: (value: string) => void;
  sessions: Array<{ id: string; title: string }>;
  onSubmit: (e: React.FormEvent) => void;
  inputRef?: React.RefObject<HTMLInputElement | null>;
}

export const NewFileModal: React.FC<NewFileModalProps> = ({
  isOpen,
  onClose,
  fileNameInput,
  onFileNameChange,
  folderTarget,
  onFolderTargetChange,
  sessions,
  onSubmit,
  inputRef
}) => {
  if (!isOpen) return null;

  return (
    <BaseModal titleId="new-file-title" onClose={onClose} className="max-w-md w-full p-6 space-y-5 font-sans">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 text-[var(--text-muted)] hover:text-[var(--text-main)] p-1.5 rounded-lg hover:bg-white/[0.06] transition cursor-pointer"
          title="닫기"
          aria-label="닫기"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="space-y-1 pt-1">
          <h2 id="new-file-title" className="text-base font-semibold text-[var(--text-main)] tracking-tight">새 마크다운 노트 생성</h2>
          <p className="text-xs text-[var(--text-muted)]">워크스페이스에 새로운 마크다운 문서를 추가합니다.</p>
        </div>

        <form onSubmit={onSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs text-[var(--text-muted)] flex items-center gap-1.5 font-medium">
              <FileText className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
              <span>문서 파일명</span>
            </label>
            <input
              ref={inputRef}
              type="text"
              value={fileNameInput}
              onChange={(e) => onFileNameChange(e.target.value)}
              placeholder="예: design_specs.md, meeting_notes.md"
              className="w-full bg-[var(--bg-surface)] border border-white/[0.07] rounded-lg px-3 py-2 text-xs font-mono text-[var(--text-main)] focus:outline-none focus:border-[rgba(var(--accent-rgb),0.45)] transition placeholder-[var(--text-tertiary)]"
              autoFocus
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs text-[var(--text-muted)] flex items-center gap-1.5 font-medium">
              <Folder className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
              <span>소속 프로젝트 및 대상 폴더</span>
            </label>
            <select
              value={folderTarget}
              onChange={(e) => onFolderTargetChange(e.target.value)}
              className="w-full bg-[var(--bg-surface)] border border-white/[0.07] rounded-lg px-3 py-2 text-xs text-[var(--text-main)] focus:outline-none focus:border-[rgba(var(--accent-rgb),0.45)] transition font-sans cursor-pointer"
            >
              {sessions.map((s) => (
                <option key={s.id} value={s.title} className="bg-[var(--bg-elevated)] text-[var(--text-main)]">
                  {s.title} (현재 프로젝트)
                </option>
              ))}
              <option value="docs" className="bg-[var(--bg-elevated)] text-[var(--text-main)]">docs (공용 문서 폴더)</option>
              <option value="src" className="bg-[var(--bg-elevated)] text-[var(--text-main)]">src (소스 폴더)</option>
              <option value="root" className="bg-[var(--bg-elevated)] text-[var(--text-main)]">루트 (기본 디렉토리)</option>
            </select>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-white/[0.07]">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-lg text-xs text-[var(--text-muted)] hover:text-[var(--text-main)] bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.07] transition cursor-pointer"
            >
              취소
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-[var(--btn-primary-bg)] hover:bg-white text-[var(--btn-primary-fg)] transition cursor-pointer"
            >
              문서 생성
            </button>
          </div>
        </form>
    </BaseModal>
  );
};
