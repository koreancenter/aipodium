import React, { useState, useRef, useEffect, useLayoutEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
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
  fixedPosition?: boolean;
  selectionRect?: { top: number; bottom: number; left: number; width: number };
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

  // Strip URLs so colons/slashes in links don't trigger false-positive tabular or non-Korean detection
  const withoutUrls = trimmed.replace(/https?:\/\/\S+/gi, ' ');

  // 1. Explicit Markdown pipe tables or tab-separated values
  const hasPipeTable = lines.filter((line) => /\|[^|\n]+\|/.test(line)).length >= 2 || /\|[^|\n]+\|[^|\n]+\|/.test(trimmed);
  const hasTabSeparated = lines.some((line) => line.includes('\t'));

  // 2. Strict CSV / semicolon tabular rows (multi-line with consistent column counts and short cell tokens, not prose sentences)
  const proseEndingRegex = /(?:다\.|요\.|까\?|[.!?])$/;
  const isCsvLike = (() => {
    if (lines.length < 2) return false;
    for (const delim of [',', ';']) {
      const colCounts = lines.map((line) => line.split(delim).length);
      if (colCounts.every((c) => c >= 3) && Math.max(...colCounts) - Math.min(...colCounts) <= 1) {
        const proseLines = lines.filter((line) => proseEndingRegex.test(line)).length;
        const avgCellLen =
          lines.reduce((acc, line) => acc + line.length / Math.max(1, line.split(delim).length), 0) /
          lines.length;
        if (proseLines === 0 && avgCellLen <= 28) {
          return true;
        }
      }
    }
    return false;
  })();

  // 3. Structured key: value lines (multi-line, ignoring URLs)
  const keyValueLineCount = lines.filter((line) => {
    const cleanLine = line.replace(/https?:\/\/\S+/gi, '').replace(/^([-*•]|\d+[.)])\s+/, '').trim();
    return /^[^:：]{1,32}[:：]\s*\S+/.test(cleanLine) && !proseEndingRegex.test(cleanLine);
  }).length;
  const isKeyValueList =
    lines.length >= 2 && keyValueLineCount >= 2 && keyValueLineCount / lines.length >= 0.6;

  // 4. Inline key: value or unit-bearing metric series (e.g. "매출: 1,200만원, 비용: 850만원, 성장률: 24%")
  const unitMetricPattern =
    /\d+(?:[.,]\d+)?\s*(?:%|원|만원|억원|조원|달러|\$|건|명|개|회|배|시간|분|초|kg|km|MB|GB|TB|KRW|USD|EUR|JPY)/i;
  const inlineSegments = withoutUrls
    .split(/[,;/]/)
    .map((seg) => seg.trim())
    .filter(Boolean);
  const inlineKeyValueCount = inlineSegments.filter((seg) =>
    /^[^:：]{1,24}[:：]\s*\S+/.test(seg)
  ).length;
  const inlineUnitMetricCount = inlineSegments.filter((seg) =>
    unitMetricPattern.test(seg)
  ).length;
  const isInlineMetricSeries =
    inlineSegments.length >= 3 &&
    (inlineKeyValueCount >= 2 || inlineUnitMetricCount >= 3);

  // 5. Bullet/numbered list with unit-bearing numeric metrics on at least 2 lines
  const listLines = lines.filter((line) => /^([-*•]|\d+[.)])\s+/.test(line));
  const metricListLineCount = listLines.filter((line) => unitMetricPattern.test(line)).length;
  const isMetricList = listLines.length >= 2 && metricListLineCount >= 2;

  const isTabular =
    hasPipeTable ||
    hasTabSeparated ||
    isCsvLike ||
    isKeyValueList ||
    isInlineMetricSeries ||
    isMetricList;

  if (isTabular) {
    return 'tabular';
  }

  const hangulCount = (withoutUrls.match(/[가-힣]/g) || []).length;
  const nonKoreanLetterCount = (
    withoutUrls.match(/[A-Za-z\u3040-\u30ff\u4e00-\u9faf\u0400-\u04ff]/g) || []
  ).length;

  if (
    nonKoreanLetterCount > 0 &&
    (hangulCount === 0 || nonKoreanLetterCount > hangulCount * 2.5)
  ) {
    return 'non-korean';
  }

  return 'korean-prose';
}

export const TextFloatingBubbleMenu: React.FC<TextFloatingBubbleMenuProps> = ({
  position,
  fixedPosition = false,
  selectionRect,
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
    const menuWidth = menuRef.current.offsetWidth || 280;
    const menuHeight = menuRef.current.offsetHeight || 38;

    if (fixedPosition) {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      let finalLeft = selectionRect
        ? selectionRect.left + selectionRect.width / 2 - menuWidth / 2
        : position.left;
      finalLeft = Math.max(8, Math.min(vw - menuWidth - 8, finalLeft));

      let finalTop = selectionRect ? selectionRect.top - menuHeight - 8 : position.top;
      if (finalTop < 52 && selectionRect) {
        finalTop = Math.min(vh - menuHeight - 8, selectionRect.bottom + 8);
      }
      finalTop = Math.max(8, Math.min(vh - menuHeight - 8, finalTop));

      setAdjustedStyle((prev) =>
        prev.left === finalLeft && prev.top === finalTop ? prev : { top: finalTop, left: finalLeft }
      );
      return;
    }

    const parent = menuRef.current.parentElement;
    if (!parent) return;

    const parentWidth = parent.clientWidth;
    const parentHeight = parent.clientHeight;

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
  }, [
    fixedPosition,
    selectionRect?.top,
    selectionRect?.bottom,
    selectionRect?.left,
    selectionRect?.width,
    position.left,
    position.top,
    isDirectPromptOpen,
    Boolean(reviewState),
    contentKind,
  ]);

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
    'w-7 h-7 flex items-center justify-center border border-transparent hover:bg-white/[0.07] disabled:opacity-45 text-[var(--text-secondary)] hover:text-[var(--text-main)] rounded-lg transition-colors cursor-pointer shrink-0';

  const iconBtnClass =
    'w-7 h-7 flex items-center justify-center border border-transparent hover:bg-white/[0.07] text-[var(--text-secondary)] hover:text-[var(--text-main)] rounded-lg transition-colors cursor-pointer shrink-0';

  const renderContextAiActions = () => {
    const refinePrompt =
      contentKind === 'non-korean'
        ? 'Refine and polish the selected text for clarity, grammar, and natural flow. Keep the exact same language as the original text.'
        : bt.quickRefinePrompt;

    const summarizePrompt =
      contentKind === 'non-korean'
        ? 'Summarize the key points of the selected text concisely. Keep the exact same language as the original text.'
        : bt.quickSummarizePrompt;

    const polishButton = (
      <button
        type="button"
        disabled={isBusy}
        onClick={() => executeAiPrompt(refinePrompt, 'refine')}
        className={actionBtnClass}
        title={bt.quickRefineTitle}
        aria-label={bt.quickRefine}
      >
        {activeAction === 'refine' ? (
          <Loader2 className="w-[13px] h-[13px] text-[var(--accent-primary)] animate-spin shrink-0" />
        ) : (
          <Bot className="w-[13px] h-[13px] text-[var(--accent-primary)] shrink-0" />
        )}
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
          </button>

          {polishButton}

          <button
            type="button"
            disabled={isBusy}
            onClick={() => executeAiPrompt(summarizePrompt, 'summarize')}
            className={actionBtnClass}
            title={bt.quickSummarizeTitle}
            aria-label={bt.quickSummarize}
          >
            {activeAction === 'summarize' ? (
              <Loader2 className="w-[13px] h-[13px] text-[var(--accent-primary)] animate-spin shrink-0" />
            ) : (
              <FileText className="w-[13px] h-[13px] text-[var(--text-tertiary)] shrink-0" />
            )}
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
        </button>
      </>
    );
  };

  const menuNode = (
    <div
      ref={menuRef}
      id="text-floating-bubble-menu"
      style={{
        position: fixedPosition ? 'fixed' : 'absolute',
        top: `${adjustedStyle.top}px`,
        left: `${adjustedStyle.left}px`,
        zIndex: fixedPosition ? 9992 : undefined,
      }}
      onMouseDown={(e) => {
        // Prevent editor blur unless interacting directly with the inline input
        const tag = (e.target as HTMLElement).tagName;
        if (tag !== 'INPUT' && tag !== 'TEXTAREA') {
          e.preventDefault();
        }
      }}
      className={`${fixedPosition ? '' : 'absolute z-[var(--z-floating-menu)]'} flex flex-col bg-[var(--bg-elevated)]/95 backdrop-blur-xl border border-white/[0.1] rounded-xl p-1 text-xs text-[var(--text-main)] select-none shadow-[0_16px_36px_-8px_rgba(0,0,0,0.85)] animate-in fade-in duration-100 max-w-[min(calc(100vw-16px),calc(100%-16px))] season-shell`}
    >
      {reviewState ? (
        /* Post-Rewrite Instant Review Bar (Icon-Only) */
        <div
          id="text-bubble-review-bar"
          className="flex items-center gap-0.5 overflow-x-auto scrollbar-none"
        >
          <div className="flex items-center justify-center w-7 h-7 border-r border-white/[0.08] pr-1 mr-0.5 shrink-0" title={isAiLoading ? '생성 중' : '검토'}>
            {isAiLoading ? (
              <Loader2 className="w-[13px] h-[13px] text-[var(--accent-primary)] animate-spin" />
            ) : (
              <Bot className="w-[13px] h-[13px] text-[var(--accent-primary)]" />
            )}
          </div>

          <button
            type="button"
            disabled={isAiLoading}
            onClick={() => onAcceptReview?.()}
            className="w-7 h-7 flex items-center justify-center border border-transparent bg-white/[0.06] hover:bg-white/[0.1] disabled:opacity-45 text-[var(--text-main)] rounded-lg transition-colors cursor-pointer"
            title="수정된 내용을 유지하고 닫기"
            aria-label="완료"
          >
            <Check className="w-[13px] h-[13px] text-[var(--accent-primary)]" />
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
          </button>

          <button
            type="button"
            disabled={isAiLoading}
            onClick={() => onRevertReview?.()}
            className="w-7 h-7 flex items-center justify-center border border-transparent hover:bg-white/[0.07] disabled:opacity-45 text-[var(--text-secondary)] hover:text-rose-300 rounded-lg transition-colors cursor-pointer"
            title="원본 텍스트로 즉시 되돌리기"
            aria-label="원문 복구"
          >
            <X className="w-[13px] h-[13px]" />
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

  if (fixedPosition && typeof document !== 'undefined') {
    return createPortal(menuNode, document.body);
  }
  return menuNode;
};
