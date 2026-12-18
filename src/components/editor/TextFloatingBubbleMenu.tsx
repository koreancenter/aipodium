import React, { useState, useRef, useEffect, useLayoutEffect, useMemo } from 'react';
import {
  Bold,
  Italic,
  Code,
  Bot,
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
  MessageSquarePlus,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { getEditorTranslations } from '../../locales/editorLocale';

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

type InlineAiAction =
  | 'translate'
  | 'refine'
  | 'summarize'
  | 'table'
  | 'shorten'
  | 'expand'
  | 'custom';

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
  onToast?: (message: string, type?: 'info' | 'warn' | 'error' | 'success') => void;
  isAiLoading?: boolean;
  activeMarks?: {
    bold?: boolean;
    italic?: boolean;
    code?: boolean;
  };
  activeModelLabel?: string;
  onOpenModelSettings?: () => void;
  reviewState?: InlineRewriteReviewInfo | null;
  onAcceptReview?: () => void;
  onRegenerateReview?: () => Promise<boolean | void> | void;
  onRevertReview?: () => void;
}

/**
 * Classifies selected text into non-Korean prose, tabular/metric data, or standard Korean prose
 * so the floating AI micro-studio surfaces the highest-intent editorial actions automatically.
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
  onToast,
  isAiLoading = false,
  activeMarks,
  activeModelLabel,
  onOpenModelSettings,
  reviewState = null,
  onAcceptReview,
  onRegenerateReview,
  onRevertReview,
}) => {
  const { language } = useLanguage();
  const bt = getEditorTranslations(language).bubble;
  const [isDirectPromptOpen, setIsDirectPromptOpen] = useState(false);
  const [directPrompt, setDirectPrompt] = useState('');
  const [activeAction, setActiveAction] = useState<InlineAiAction | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const directInputRef = useRef<HTMLInputElement>(null);
  const isBusy = isAiLoading || activeAction !== null;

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
    const menuWidth = menuRef.current.offsetWidth || 400;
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
  }, [position.left, position.top, isDirectPromptOpen, Boolean(reviewState), contentKind]);

  // Window/container resize observer for real-time safety
  useEffect(() => {
    if (!menuRef.current) return;
    const parent = menuRef.current.parentElement;
    if (!parent) return;

    const handleResize = () => {
      if (!menuRef.current || !parent) return;
      const parentWidth = parent.clientWidth;
      const menuWidth = menuRef.current.offsetWidth || 400;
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

  // Collapse inline prompt by default whenever selection changes or review state activates
  useEffect(() => {
    setIsDirectPromptOpen(false);
  }, [selectedText]);

  useEffect(() => {
    if (reviewState) {
      setIsDirectPromptOpen(false);
    }
  }, [reviewState]);

  // Focus inline prompt input when expanded
  useEffect(() => {
    if (isDirectPromptOpen) {
      const raf = requestAnimationFrame(() => {
        directInputRef.current?.focus();
      });
      return () => cancelAnimationFrame(raf);
    }
  }, [isDirectPromptOpen]);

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

  const notifyError = (err: unknown) => {
    const msg =
      err instanceof Error && err.message.trim()
        ? err.message.trim()
        : bt.aiError;
    onToast?.(msg, 'warn');
  };

  const executeAiPrompt = async (promptText: string, action: InlineAiAction = 'custom') => {
    const cleanPrompt = promptText.trim();
    if (!cleanPrompt || isBusy) return false;
    setActiveAction(action);
    try {
      const ok = await onAiEditText(cleanPrompt);
      if (ok === false) {
        onToast?.(bt.aiError, 'warn');
        return false;
      }
      setDirectPrompt('');
      setIsDirectPromptOpen(false);
      return ok;
    } catch (err) {
      notifyError(err);
      return false;
    } finally {
      setActiveAction(null);
    }
  };

  const handleDirectPromptSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!directPrompt.trim() || isBusy) return;
    await executeAiPrompt(directPrompt, 'custom');
  };

  const actionBtnClass =
    'border border-transparent hover:bg-white/[0.07] text-[var(--text-secondary)] hover:text-[var(--text-main)] rounded-lg h-7 px-2 text-xs font-medium transition-colors disabled:opacity-45 flex items-center gap-1.5 cursor-pointer whitespace-nowrap';

  const iconBtnClass =
    'w-7 h-7 flex items-center justify-center border border-transparent hover:bg-white/[0.07] text-[var(--text-secondary)] hover:text-[var(--text-main)] rounded-lg transition-colors cursor-pointer shrink-0';

  const renderContextAiActions = () => {
    const polishButton = (
      <button
        type="button"
        disabled={isBusy}
        onClick={() => executeAiPrompt(bt.quickRefinePrompt, 'refine')}
        className={actionBtnClass}
        title={bt.quickRefineTitle}
        aria-label={bt.quickRefine}
      >
        {activeAction === 'refine' ? (
          <Loader2 className="w-[13px] h-[13px] text-[var(--accent-primary)] animate-spin shrink-0" />
        ) : (
          <Bot className="w-[13px] h-[13px] text-[var(--accent-primary)] shrink-0" />
        )}
        <span>{bt.quickRefine}</span>
      </button>
    );

    if (contentKind === 'non-korean') {
      return (
        <>
          <button
            type="button"
            disabled={isBusy}
            onClick={() => executeAiPrompt(bt.quickTranslateToKoPrompt, 'translate')}
            className={actionBtnClass}
            title="한국어로 번역"
            aria-label={bt.quickTranslate}
          >
            {activeAction === 'translate' ? (
              <Loader2 className="w-[13px] h-[13px] text-[var(--accent-primary)] animate-spin shrink-0" />
            ) : (
              <Languages className="w-[13px] h-[13px] text-[var(--text-tertiary)] shrink-0" />
            )}
            <span>{bt.quickTranslate}</span>
          </button>

          {polishButton}

          <button
            type="button"
            disabled={isBusy}
            onClick={() => executeAiPrompt(bt.quickSummarizePrompt, 'summarize')}
            className={actionBtnClass}
            title={bt.quickSummarizeTitle}
            aria-label={bt.quickSummarize}
          >
            {activeAction === 'summarize' ? (
              <Loader2 className="w-[13px] h-[13px] text-[var(--accent-primary)] animate-spin shrink-0" />
            ) : (
              <FileText className="w-[13px] h-[13px] text-[var(--text-tertiary)] shrink-0" />
            )}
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
            disabled={isBusy}
            onClick={() =>
              executeAiPrompt(
                '선택한 내용과 수치 항목을 깔끔한 마크다운 표 형식으로 구조화하여 변환해줘.',
                'table'
              )
            }
            className={actionBtnClass}
            title="선택한 항목이나 수치를 마크다운 표로 변환"
            aria-label="표 변환"
          >
            {activeAction === 'table' ? (
              <Loader2 className="w-[13px] h-[13px] text-[var(--accent-primary)] animate-spin shrink-0" />
            ) : (
              <Table2 className="w-[13px] h-[13px] text-[var(--text-tertiary)] shrink-0" />
            )}
            <span>표 변환</span>
          </button>

          {polishButton}

          <button
            type="button"
            disabled={isBusy}
            onClick={() => executeAiPrompt(bt.quickSummarizePrompt, 'summarize')}
            className={actionBtnClass}
            title={bt.quickSummarizeTitle}
            aria-label={bt.quickSummarize}
          >
            {activeAction === 'summarize' ? (
              <Loader2 className="w-[13px] h-[13px] text-[var(--accent-primary)] animate-spin shrink-0" />
            ) : (
              <FileText className="w-[13px] h-[13px] text-[var(--text-tertiary)] shrink-0" />
            )}
            <span>{bt.quickSummarize}</span>
          </button>
        </>
      );
    }

    return (
      <>
        {polishButton}

        <button
          type="button"
          disabled={isBusy}
          onClick={() =>
            executeAiPrompt(
              '선택한 문장의 핵심 의미만 남기고 더 간결하고 명확하게 줄여줘.',
              'shorten'
            )
          }
          className={actionBtnClass}
          title="핵심만 남기고 간결하게 축약"
          aria-label="축약"
        >
          {activeAction === 'shorten' ? (
            <Loader2 className="w-[13px] h-[13px] text-[var(--accent-primary)] animate-spin shrink-0" />
          ) : (
            <Minimize2 className="w-[13px] h-[13px] text-[var(--text-tertiary)] shrink-0" />
          )}
          <span>축약</span>
        </button>

        <button
          type="button"
          disabled={isBusy}
          onClick={() =>
            executeAiPrompt(
              '선택한 문장의 맥락과 표현을 더 풍부하고 설득력 있게 보완해줘.',
              'expand'
            )
          }
          className={actionBtnClass}
          title="맥락과 표현을 풍부하게 확장"
          aria-label="확장"
        >
          {activeAction === 'expand' ? (
            <Loader2 className="w-[13px] h-[13px] text-[var(--accent-primary)] animate-spin shrink-0" />
          ) : (
            <Maximize2 className="w-[13px] h-[13px] text-[var(--text-tertiary)] shrink-0" />
          )}
          <span>확장</span>
        </button>

        <button
          type="button"
          disabled={isBusy}
          onClick={() => executeAiPrompt(bt.quickTranslateToEnPrompt, 'translate')}
          className={actionBtnClass}
          title={bt.quickTranslateTitle}
          aria-label={bt.quickTranslate}
        >
          {activeAction === 'translate' ? (
            <Loader2 className="w-[13px] h-[13px] text-[var(--accent-primary)] animate-spin shrink-0" />
          ) : (
            <Languages className="w-[13px] h-[13px] text-[var(--text-tertiary)] shrink-0" />
          )}
          <span>{bt.quickTranslate}</span>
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
      className="absolute z-[var(--z-floating-menu)] flex flex-col bg-[var(--bg-elevated)]/95 backdrop-blur-xl border border-white/[0.1] rounded-xl p-1 text-xs text-[var(--text-main)] select-none shadow-[0_16px_36px_-8px_rgba(0,0,0,0.85)] animate-in fade-in duration-100 max-w-[min(calc(100vw-16px),calc(100%-16px))] season-shell"
    >
      {reviewState ? (
        /* Post-Rewrite Instant Review Bar */
        <div
          id="text-bubble-review-bar"
          className="flex items-center gap-0.5 overflow-x-auto scrollbar-none"
        >
          <div className="flex items-center gap-1.5 px-2 pr-2.5 border-r border-white/[0.08] shrink-0">
            {isAiLoading ? (
              <Loader2 className="w-[13px] h-[13px] text-[var(--accent-primary)] animate-spin" />
            ) : (
              <Bot className="w-[13px] h-[13px] text-[var(--accent-primary)]" />
            )}
            <span className="text-xs font-medium text-[var(--text-secondary)] whitespace-nowrap">
              {isAiLoading ? '생성 중' : '검토'}
            </span>
          </div>

          <button
            type="button"
            disabled={isAiLoading}
            onClick={() => onAcceptReview?.()}
            className="border border-transparent bg-white/[0.06] hover:bg-white/[0.1] disabled:opacity-45 text-[var(--text-main)] rounded-lg h-7 px-2 text-xs font-medium transition-colors flex items-center gap-1 cursor-pointer whitespace-nowrap"
            title="수정된 내용을 유지하고 닫기"
            aria-label="완료"
          >
            <Check className="w-[13px] h-[13px] text-[var(--accent-primary)]" />
            <span>완료</span>
          </button>

          <button
            type="button"
            disabled={isAiLoading}
            onClick={async () => {
              try {
                await onRegenerateReview?.();
              } catch (err) {
                notifyError(err);
              }
            }}
            className={actionBtnClass}
            title="같은 지시로 원문을 다시 생성"
            aria-label="다시 생성"
          >
            <RotateCw
              className={`w-[13px] h-[13px] text-[var(--text-tertiary)] ${
                isAiLoading ? 'animate-spin' : ''
              }`}
            />
            <span>다시 생성</span>
          </button>

          <button
            type="button"
            disabled={isAiLoading}
            onClick={() => onRevertReview?.()}
            className="border border-transparent hover:bg-white/[0.07] disabled:opacity-45 text-[var(--text-secondary)] hover:text-rose-300 rounded-lg h-7 px-2 text-xs font-medium transition-colors flex items-center gap-1 cursor-pointer whitespace-nowrap"
            title="원본 텍스트로 즉시 되돌리기"
            aria-label="원문 복구"
          >
            <X className="w-[13px] h-[13px]" />
            <span>원문 복구</span>
          </button>
        </div>
      ) : (
        <>
          {/* Sleek Single-Row Editorial Micro-Studio Pill */}
          <div className="flex items-center gap-0.5 overflow-x-auto scrollbar-none">
            {/* 3 Essential Inline Marks Only */}
            <div className="flex items-center gap-0.5 pr-1.5 mr-0.5 border-r border-white/[0.08] shrink-0">
              <button
                type="button"
                onClick={() => onApplyFormat('bold')}
                className={`w-7 h-7 flex items-center justify-center border border-transparent rounded-lg transition-colors cursor-pointer ${
                  activeMarks?.bold
                    ? 'bg-white/[0.09] text-[var(--accent-primary)]'
                    : 'hover:bg-white/[0.07] text-[var(--text-secondary)] hover:text-[var(--text-main)]'
                }`}
                title={bt.bold}
                aria-label={bt.bold}
              >
                <Bold className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onApplyFormat('italic')}
                className={`w-7 h-7 flex items-center justify-center border border-transparent rounded-lg transition-colors cursor-pointer ${
                  activeMarks?.italic
                    ? 'bg-white/[0.09] text-[var(--accent-primary)]'
                    : 'hover:bg-white/[0.07] text-[var(--text-secondary)] hover:text-[var(--text-main)]'
                }`}
                title={bt.italic}
                aria-label={bt.italic}
              >
                <Italic className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onApplyFormat('code')}
                className={`w-7 h-7 flex items-center justify-center border border-transparent rounded-lg transition-colors cursor-pointer ${
                  activeMarks?.code
                    ? 'bg-white/[0.09] text-[var(--accent-primary)]'
                    : 'hover:bg-white/[0.07] text-[var(--text-secondary)] hover:text-[var(--text-main)]'
                }`}
                title={bt.inlineCode}
                aria-label={bt.inlineCode}
              >
                <Code className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Borderless Context-Aware Editorial Verbs */}
            <div className="flex items-center gap-1 shrink-0">
              {renderContextAiActions()}

              {/* Compact Icon-Only Direct AI Instruction Toggle */}
              <button
                type="button"
                disabled={isBusy}
                onClick={() => setIsDirectPromptOpen((prev) => !prev)}
                className={`w-7 h-7 flex items-center justify-center border border-transparent rounded-lg transition-colors cursor-pointer disabled:opacity-45 shrink-0 ${
                  isDirectPromptOpen
                    ? 'bg-white/[0.09] text-[var(--text-main)]'
                    : 'hover:bg-white/[0.07] text-[var(--text-secondary)] hover:text-[var(--text-main)]'
                }`}
                title="AI에게 직접 지시 (Alt+V)"
                aria-label="AI에게 직접 지시"
                aria-expanded={isDirectPromptOpen}
              >
                <MessageSquarePlus className="w-[13px] h-[13px]" />
              </button>
            </div>

            {/* Close Button */}
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className={iconBtnClass}
                title={bt.close}
                aria-label={bt.close}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Expandable Inline Direct AI Instruction Input (Collapsed by Default) */}
          {isDirectPromptOpen && (
            <form
              onSubmit={handleDirectPromptSubmit}
              className="mt-1 pt-1 border-t border-white/[0.07] flex items-center gap-1"
            >
              <input
                ref={directInputRef}
                id="text-bubble-direct-prompt-input"
                type="text"
                value={directPrompt}
                disabled={isBusy}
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
                className="w-[min(260px,72vw)] min-w-0 flex-1 bg-white/[0.04] border border-transparent focus:border-white/[0.12] rounded-lg px-2.5 py-1 text-xs text-[var(--text-main)] placeholder:text-[var(--text-tertiary)] focus:outline-none transition-colors"
              />
              <button
                type="submit"
                disabled={isBusy || !directPrompt.trim()}
                className="w-7 h-7 flex items-center justify-center border border-transparent hover:bg-white/[0.07] disabled:opacity-40 text-[var(--text-secondary)] hover:text-[var(--text-main)] rounded-lg transition-colors cursor-pointer shrink-0"
                title="실행"
                aria-label="지시 실행"
              >
                {activeAction === 'custom' ? (
                  <Loader2 className="w-[13px] h-[13px] animate-spin text-[var(--accent-primary)]" />
                ) : (
                  <CornerDownLeft className="w-[13px] h-[13px] text-[var(--accent-primary)]" />
                )}
              </button>
              {activeModelLabel && onOpenModelSettings && (
                <button
                  type="button"
                  onClick={onOpenModelSettings}
                  className="h-7 px-2 rounded-lg border border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.07] text-[10.5px] font-mono text-[var(--text-tertiary)] hover:text-[var(--text-main)] transition-colors cursor-pointer shrink-0 max-w-[120px] truncate"
                  title={`인라인 보조 모델 설정: ${activeModelLabel}`}
                >
                  {activeModelLabel}
                </button>
              )}
            </form>
          )}
        </>
      )}
    </div>
  );
};
