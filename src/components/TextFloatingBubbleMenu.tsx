import React, { useState, useRef, useEffect, useLayoutEffect, useMemo } from 'react';
import {
  Bold,
  Italic,
  Code,
  Sparkles,
  Wand2,
  X,
  Loader2,
  Languages,
  FileText,
  Table2,
  Minimize2,
  Maximize2,
  Check,
  RotateCw,
  CornerDownLeft,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { getEditorTranslations } from '../locales/editorLocale';

export type TextFormatAction =
  | 'h1'
  | 'h2'
  | 'h3'
  | 'bold'
  | 'italic'
  | 'strikethrough'
  | 'code'
  | 'link'
  | 'bullet'
  | 'number'
  | 'task'
  | 'quote'
  | 'codeblock';

export type SelectionContentKind = 'non-korean' | 'tabular' | 'korean-prose';

export interface InlineRewriteReviewInfo {
  originalText: string;
  rewrittenText: string;
  lastPrompt: string;
}

export interface TextFloatingBubbleMenuProps {
  position: { top: number; left: number };
  selectedText: string;
  onApplyFormat: (formatType: TextFormatAction) => void;
  onCleanText?: () => void;
  onClose?: () => void;
  onAiEditText: (prompt: string) => Promise<boolean | void>;
  isAiLoading?: boolean;
  activeMarks?: {
    bold?: boolean;
    italic?: boolean;
    code?: boolean;
  };
  reviewState?: InlineRewriteReviewInfo | null;
  onAcceptReview?: () => void;
  onRegenerateReview?: () => Promise<boolean | void> | void;
  onRevertReview?: () => void;
}

/**
 * Classifies selected text into non-Korean prose, tabular/metric data, or standard Korean prose
 * so the floating AI micro-studio surfaces the highest-intent primary action automatically.
 */
export function detectSelectionContextType(text: string): SelectionContentKind {
  const trimmed = (text || '').trim();
  if (!trimmed) return 'korean-prose';

  const lines = trimmed
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const hasPipeOrTab = trimmed.includes('\t') || /\|[^|\n]+\|/.test(trimmed);
  const delimitedLineCount = lines.filter((line) => /[,;\t|]/.test(line)).length;
  const listLineCount = lines.filter((line) => /^([-*•]|\d+[.)])\s+/.test(line)).length;
  const metricTokens =
    trimmed.match(
      /\d+(?:[.,]\d+)?(?:\s*(?:%|원|만원|억원|달러|\$|건|명|개|회|배|시간|분|초|kg|km|MB|GB|KRW|USD))?/g
    ) || [];

  const isTabular =
    hasPipeOrTab ||
    (lines.length >= 2 && delimitedLineCount >= 2) ||
    (lines.length >= 2 &&
      listLineCount >= 2 &&
      (metricTokens.length >= 2 || lines.some((line) => /[:：]/.test(line)))) ||
    (metricTokens.length >= 3 && (lines.length >= 2 || /[,;/|:]/.test(trimmed)));

  if (isTabular) {
    return 'tabular';
  }

  const hangulCount = (trimmed.match(/[가-힣]/g) || []).length;
  const nonKoreanLetterCount = (
    trimmed.match(/[A-Za-z\u3040-\u30ff\u4e00-\u9faf\u0400-\u04ff]/g) || []
  ).length;

  if (
    nonKoreanLetterCount > 0 &&
    (hangulCount === 0 || nonKoreanLetterCount > hangulCount * 2)
  ) {
    return 'non-korean';
  }

  return 'korean-prose';
}

export const TextFloatingBubbleMenu: React.FC<TextFloatingBubbleMenuProps> = ({
  position,
  selectedText,
  onApplyFormat,
  onClose,
  onAiEditText,
  isAiLoading = false,
  activeMarks,
  reviewState = null,
  onAcceptReview,
  onRegenerateReview,
  onRevertReview,
}) => {
  const { language } = useLanguage();
  const bt = getEditorTranslations(language).bubble;
  const [aiError, setAiError] = useState<string | null>(null);
  const [isDirectPromptOpen, setIsDirectPromptOpen] = useState(false);
  const [directPrompt, setDirectPrompt] = useState('');
  const menuRef = useRef<HTMLDivElement>(null);
  const directInputRef = useRef<HTMLInputElement>(null);

  const contentKind = useMemo(
    () => detectSelectionContextType(selectedText),
    [selectedText]
  );

  // Dynamically adjusted coordinate ensuring menu never bleeds outside boundary
  const [adjustedStyle, setAdjustedStyle] = useState<{ top: number; left: number }>({
    top: position.top,
    left: position.left,
  });

  useLayoutEffect(() => {
    if (!menuRef.current) return;
    const parent = menuRef.current.parentElement;
    if (!parent) return;

    const parentWidth = parent.clientWidth;
    const parentHeight = parent.clientHeight;
    const menuWidth = menuRef.current.offsetWidth || 440;
    const menuHeight = menuRef.current.offsetHeight || 40;

    const safeRightMargin = 16;
    const safeLeftMargin = 8;
    const maxAllowedLeft = Math.max(safeLeftMargin, parentWidth - menuWidth - safeRightMargin);

    let finalLeft = position.left;
    if (finalLeft > maxAllowedLeft) {
      finalLeft = maxAllowedLeft;
    }
    if (finalLeft < safeLeftMargin) {
      finalLeft = safeLeftMargin;
    }

    let finalTop = position.top;
    const maxAllowedTop = Math.max(4, parentHeight - menuHeight - 12);
    if (finalTop > maxAllowedTop) {
      finalTop = maxAllowedTop;
    }
    if (finalTop < 4) {
      finalTop = 4;
    }

    setAdjustedStyle((prev) => {
      if (prev.left === finalLeft && prev.top === finalTop) return prev;
      return { top: finalTop, left: finalLeft };
    });
  }, [position.left, position.top, isDirectPromptOpen, Boolean(reviewState), aiError, contentKind]);

  // Window/container resize observer for real-time safety
  useEffect(() => {
    if (!menuRef.current) return;
    const parent = menuRef.current.parentElement;
    if (!parent) return;

    const handleResize = () => {
      if (!menuRef.current || !parent) return;
      const parentWidth = parent.clientWidth;
      const menuWidth = menuRef.current.offsetWidth || 440;
      const safeRightMargin = 16;
      const safeLeftMargin = 8;
      const maxAllowedLeft = Math.max(safeLeftMargin, parentWidth - menuWidth - safeRightMargin);

      setAdjustedStyle((prev) => {
        let finalLeft = position.left;
        if (finalLeft > maxAllowedLeft) finalLeft = maxAllowedLeft;
        if (finalLeft < safeLeftMargin) finalLeft = safeLeftMargin;
        if (prev.left === finalLeft) return prev;
        return { ...prev, left: finalLeft };
      });
    };

    window.addEventListener('resize', handleResize);
    const ro = new ResizeObserver(handleResize);
    ro.observe(parent);

    return () => {
      window.removeEventListener('resize', handleResize);
      ro.disconnect();
    };
  }, [position.left]);

  // Focus inline prompt input when expanded
  useEffect(() => {
    if (isDirectPromptOpen) {
      const raf = requestAnimationFrame(() => {
        directInputRef.current?.focus();
      });
      return () => cancelAnimationFrame(raf);
    }
  }, [isDirectPromptOpen]);

  // Reset inline prompt drawer when entering review state
  useEffect(() => {
    if (reviewState) {
      setIsDirectPromptOpen(false);
    }
  }, [reviewState]);

  // Alt + V shortcut to open inline Direct AI Instruction input
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (reviewState) return;
      if (e.altKey && (e.key.toLowerCase() === 'v' || e.code === 'KeyV')) {
        e.preventDefault();
        e.stopPropagation();
        setIsDirectPromptOpen(true);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [reviewState]);

  const executeAiPrompt = async (promptText: string) => {
    const cleanPrompt = promptText.trim();
    if (!cleanPrompt || isAiLoading) return false;
    setAiError(null);
    try {
      const ok = await onAiEditText(cleanPrompt);
      if (ok !== false) {
        setDirectPrompt('');
        setIsDirectPromptOpen(false);
      }
      return ok;
    } catch (err: any) {
      setAiError(err?.message || bt.aiError);
      return false;
    }
  };

  const handleDirectPromptSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!directPrompt.trim() || isAiLoading) return;
    await executeAiPrompt(directPrompt);
  };

  const primaryBtnClass =
    'h-6 px-2 flex items-center gap-1 rounded-md bg-[var(--accent-primary)]/15 hover:bg-[var(--accent-primary)]/25 disabled:opacity-50 text-[var(--text-main)] border border-[var(--accent-primary)]/35 hover:border-[var(--accent-primary)]/55 text-[11px] font-medium transition cursor-pointer whitespace-nowrap';
  const secondaryBtnClass =
    'h-6 px-1.5 flex items-center gap-1 rounded-md hover:bg-white/[0.07] disabled:opacity-50 text-[var(--text-secondary)] hover:text-[var(--text-main)] text-[11px] font-medium transition cursor-pointer whitespace-nowrap';

  const renderPrimaryContextActions = () => {
    if (contentKind === 'non-korean') {
      return (
        <>
          <button
            type="button"
            disabled={isAiLoading}
            onClick={() => executeAiPrompt(bt.quickTranslateToKoPrompt)}
            className={primaryBtnClass}
            title={bt.quickTranslateTitle}
            aria-label={bt.quickTranslate}
          >
            {isAiLoading ? (
              <Loader2 className="w-3 h-3 text-[var(--accent-primary)] animate-spin" />
            ) : (
              <Languages className="w-3 h-3 text-[var(--accent-primary)]" />
            )}
            <span>한국어 번역</span>
          </button>

          <button
            type="button"
            disabled={isAiLoading}
            onClick={() => executeAiPrompt(bt.quickRefinePrompt)}
            className={secondaryBtnClass}
            title={bt.quickRefineTitle}
            aria-label={bt.quickRefine}
          >
            <Wand2 className="w-3 h-3 text-[var(--accent-primary)]" />
            <span>{bt.quickRefine}</span>
          </button>

          <button
            type="button"
            disabled={isAiLoading}
            onClick={() => executeAiPrompt(bt.quickSummarizePrompt)}
            className={secondaryBtnClass}
            title={bt.quickSummarizeTitle}
            aria-label={bt.quickSummarize}
          >
            <FileText className="w-3 h-3 text-[var(--text-secondary)]" />
            <span>{bt.quickSummarize}</span>
          </button>
        </>
      );
    }

    if (contentKind === 'tabular') {
      return (
        <>
          <button
            type="button"
            disabled={isAiLoading}
            onClick={() =>
              executeAiPrompt(
                '선택한 내용과 수치 항목을 깔끔한 마크다운 표 형식으로 구조화하여 변환해줘.'
              )
            }
            className={primaryBtnClass}
            title="선택한 항목이나 수치를 마크다운 표로 변환"
            aria-label="표로 변환"
          >
            {isAiLoading ? (
              <Loader2 className="w-3 h-3 text-[var(--accent-primary)] animate-spin" />
            ) : (
              <Table2 className="w-3 h-3 text-[var(--accent-primary)]" />
            )}
            <span>표로 변환</span>
          </button>

          <button
            type="button"
            disabled={isAiLoading}
            onClick={() => executeAiPrompt(bt.quickRefinePrompt)}
            className={secondaryBtnClass}
            title={bt.quickRefineTitle}
            aria-label={bt.quickRefine}
          >
            <Wand2 className="w-3 h-3 text-[var(--accent-primary)]" />
            <span>{bt.quickRefine}</span>
          </button>

          <button
            type="button"
            disabled={isAiLoading}
            onClick={() => executeAiPrompt(bt.quickSummarizePrompt)}
            className={secondaryBtnClass}
            title={bt.quickSummarizeTitle}
            aria-label={bt.quickSummarize}
          >
            <FileText className="w-3 h-3 text-[var(--text-secondary)]" />
            <span>{bt.quickSummarize}</span>
          </button>
        </>
      );
    }

    return (
      <>
        <button
          type="button"
          disabled={isAiLoading}
          onClick={() => executeAiPrompt(bt.quickRefinePrompt)}
          className={primaryBtnClass}
          title={bt.quickRefineTitle}
          aria-label={bt.quickRefine}
        >
          {isAiLoading ? (
            <Loader2 className="w-3 h-3 text-[var(--accent-primary)] animate-spin" />
          ) : (
            <Wand2 className="w-3 h-3 text-[var(--accent-primary)]" />
          )}
          <span>{bt.quickRefine}</span>
        </button>

        <button
          type="button"
          disabled={isAiLoading}
          onClick={() =>
            executeAiPrompt('선택한 문장의 핵심 의미만 남기고 더 간결하고 명확하게 줄여줘.')
          }
          className={secondaryBtnClass}
          title="선택한 문장을 핵심만 남기고 간결하게 정리"
          aria-label="간결하게"
        >
          <Minimize2 className="w-3 h-3 text-[var(--text-secondary)]" />
          <span>간결하게</span>
        </button>

        <button
          type="button"
          disabled={isAiLoading}
          onClick={() =>
            executeAiPrompt('선택한 문장의 맥락과 표현을 더 풍부하고 설득력 있게 보완해줘.')
          }
          className={secondaryBtnClass}
          title="선택한 문장을 더 풍부하고 설득력 있게 확장"
          aria-label="풍부하게"
        >
          <Maximize2 className="w-3 h-3 text-[var(--text-secondary)]" />
          <span>풍부하게</span>
        </button>

        <button
          type="button"
          disabled={isAiLoading}
          onClick={() => executeAiPrompt(bt.quickTranslateToEnPrompt)}
          className={secondaryBtnClass}
          title={bt.quickTranslateTitle}
          aria-label={bt.quickTranslate}
        >
          <Languages className="w-3 h-3 text-[var(--text-secondary)]" />
          <span>영문 번역</span>
        </button>
      </>
    );
  };

  return (
    <div
      ref={menuRef}
      id="text-floating-bubble-menu"
      style={{
        top: `${adjustedStyle.top}px`,
        left: `${adjustedStyle.left}px`,
      }}
      onMouseDown={(e) => {
        // Prevent editor blur unless interacting directly with the inline input
        const tag = (e.target as HTMLElement).tagName;
        if (tag !== 'INPUT' && tag !== 'TEXTAREA') {
          e.preventDefault();
        }
      }}
      className="absolute z-50 flex flex-col bg-[var(--bg-elevated)]/95 backdrop-blur-xl border border-white/[0.1] rounded-xl p-1.5 text-xs text-[var(--text-main)] select-none shadow-[0_16px_36px_-8px_rgba(0,0,0,0.85)] animate-in fade-in duration-100 max-w-[calc(100%-16px)] season-shell"
    >
      {reviewState ? (
        /* Post-Rewrite Instant Review Bar */
        <div
          id="text-bubble-review-bar"
          className="flex items-center gap-1 overflow-x-auto scrollbar-none"
        >
          <div className="flex items-center gap-1.5 px-2 pr-2.5 border-r border-white/[0.08] shrink-0">
            {isAiLoading ? (
              <Loader2 className="w-3.5 h-3.5 text-[var(--accent-primary)] animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
            )}
            <span className="text-[11px] font-medium text-[var(--text-secondary)] whitespace-nowrap">
              {isAiLoading ? '다시 생성 중' : '수정 결과 검토'}
            </span>
          </div>

          <button
            type="button"
            disabled={isAiLoading}
            onClick={() => onAcceptReview?.()}
            className="h-6 px-2 flex items-center gap-1 rounded-md bg-[var(--accent-primary)]/18 hover:bg-[var(--accent-primary)]/28 disabled:opacity-50 border border-[var(--accent-primary)]/40 text-[var(--text-main)] text-[11px] font-medium transition cursor-pointer whitespace-nowrap"
            title="수정된 내용을 유지하고 닫기"
            aria-label="완료"
          >
            <Check className="w-3 h-3 text-[var(--accent-primary)]" />
            <span>완료</span>
          </button>

          <button
            type="button"
            disabled={isAiLoading}
            onClick={() => onRegenerateReview?.()}
            className="h-6 px-2 flex items-center gap-1 rounded-md hover:bg-white/[0.07] disabled:opacity-50 text-[var(--text-secondary)] hover:text-[var(--text-main)] text-[11px] font-medium transition cursor-pointer whitespace-nowrap"
            title="같은 지시로 원문을 다시 생성"
            aria-label="다시 생성"
          >
            <RotateCw className={`w-3 h-3 ${isAiLoading ? 'animate-spin' : ''}`} />
            <span>다시 생성</span>
          </button>

          <button
            type="button"
            disabled={isAiLoading}
            onClick={() => onRevertReview?.()}
            className="h-6 px-2 flex items-center gap-1 rounded-md hover:bg-white/[0.07] disabled:opacity-50 text-[var(--text-secondary)] hover:text-rose-300 text-[11px] font-medium transition cursor-pointer whitespace-nowrap"
            title="원본 텍스트로 즉시 되돌리기"
            aria-label="원문 복구"
          >
            <X className="w-3 h-3" />
            <span>원문 복구</span>
          </button>
        </div>
      ) : (
        <>
          {/* Primary Context-Aware Floating Micro-Studio Row */}
          <div className="flex items-center gap-1 overflow-x-auto scrollbar-none">
            {/* 3 Essential Inline Marks Only */}
            <div className="flex items-center gap-0.5 pr-1.5 mr-0.5 border-r border-white/[0.08] shrink-0">
              <button
                type="button"
                onClick={() => onApplyFormat('bold')}
                className={`w-6 h-6 flex items-center justify-center rounded-md transition cursor-pointer ${
                  activeMarks?.bold
                    ? 'bg-white/[0.1] text-[var(--accent-primary)]'
                    : 'hover:bg-white/[0.06] text-[var(--text-secondary)] hover:text-[var(--text-main)]'
                }`}
                title={bt.bold}
                aria-label={bt.bold}
              >
                <Bold className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onApplyFormat('italic')}
                className={`w-6 h-6 flex items-center justify-center rounded-md transition cursor-pointer ${
                  activeMarks?.italic
                    ? 'bg-white/[0.1] text-[var(--accent-primary)]'
                    : 'hover:bg-white/[0.06] text-[var(--text-secondary)] hover:text-[var(--text-main)]'
                }`}
                title={bt.italic}
                aria-label={bt.italic}
              >
                <Italic className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onApplyFormat('code')}
                className={`w-6 h-6 flex items-center justify-center rounded-md transition cursor-pointer ${
                  activeMarks?.code
                    ? 'bg-white/[0.1] text-[var(--accent-primary)]'
                    : 'hover:bg-white/[0.06] text-[var(--text-secondary)] hover:text-[var(--text-main)]'
                }`}
                title={bt.inlineCode}
                aria-label={bt.inlineCode}
              >
                <Code className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Context-Aware Smart AI Controls */}
            <div className="flex items-center gap-0.5 shrink-0">
              {renderPrimaryContextActions()}

              {/* Direct AI Instruction Toggle */}
              <button
                type="button"
                disabled={isAiLoading}
                onClick={() => setIsDirectPromptOpen((prev) => !prev)}
                className={`h-6 px-2 flex items-center gap-1 rounded-md border text-[11px] font-medium transition cursor-pointer whitespace-nowrap disabled:opacity-50 ${
                  isDirectPromptOpen
                    ? 'bg-white/[0.08] border-[var(--accent-primary)]/45 text-[var(--text-main)]'
                    : 'bg-white/[0.03] hover:bg-white/[0.07] border-white/[0.08] text-[var(--text-secondary)] hover:text-[var(--text-main)]'
                }`}
                title="직접 지시 입력 · Alt+V"
                aria-label="직접 지시"
              >
                <Sparkles className="w-3 h-3 text-[var(--accent-primary)]" />
                <span>직접 지시...</span>
              </button>
            </div>

            {/* Close Button */}
            {onClose && (
              <div className="flex items-center shrink-0 pl-0.5">
                <button
                  type="button"
                  onClick={onClose}
                  className="w-6 h-6 flex items-center justify-center hover:bg-white/[0.06] text-[var(--text-secondary)] hover:text-[var(--text-main)] rounded-md transition cursor-pointer"
                  title={bt.close}
                  aria-label={bt.close}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          {/* Expandable Inline Direct AI Instruction Input */}
          {isDirectPromptOpen && (
            <form
              onSubmit={handleDirectPromptSubmit}
              className="mt-1.5 pt-1.5 border-t border-white/[0.07] flex items-center gap-1.5"
            >
              <input
                ref={directInputRef}
                id="text-bubble-direct-prompt-input"
                type="text"
                value={directPrompt}
                disabled={isAiLoading}
                onChange={(e) => setDirectPrompt(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    e.preventDefault();
                    e.stopPropagation();
                    setIsDirectPromptOpen(false);
                  } else if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    void handleDirectPromptSubmit();
                  }
                }}
                placeholder="객관적인 보고서 어조로 수정해 줘..."
                className="w-[260px] flex-1 bg-white/[0.04] border border-white/[0.08] focus:border-[var(--accent-primary)]/50 rounded-lg px-2.5 py-1 text-xs text-[var(--text-main)] placeholder:text-[var(--text-tertiary)] focus:outline-none transition-colors"
              />
              <button
                type="submit"
                disabled={isAiLoading || !directPrompt.trim()}
                className="h-6 px-2 flex items-center gap-1 rounded-md bg-[var(--accent-primary)]/20 hover:bg-[var(--accent-primary)]/30 disabled:opacity-40 border border-[var(--accent-primary)]/40 text-[var(--text-main)] text-[11px] font-medium transition cursor-pointer shrink-0"
                title="실행"
                aria-label="지시 실행"
              >
                {isAiLoading ? (
                  <Loader2 className="w-3 h-3 animate-spin text-[var(--accent-primary)]" />
                ) : (
                  <CornerDownLeft className="w-3 h-3 text-[var(--accent-primary)]" />
                )}
              </button>
            </form>
          )}
        </>
      )}

      {aiError && (
        <div className="mt-1.5 pt-1 border-t border-white/[0.07] flex items-center justify-between gap-2 text-[10px] text-rose-400 px-1">
          <span className="truncate">{aiError}</span>
          <button
            type="button"
            onClick={() => setAiError(null)}
            className="text-[var(--text-secondary)] hover:text-rose-300 shrink-0 cursor-pointer"
            aria-label={bt.close}
          >
            <X className="w-2.5 h-2.5" />
          </button>
        </div>
      )}
    </div>
  );
};
