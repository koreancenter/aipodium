import React, { useState, useEffect, useId, useMemo, useRef } from 'react';
import { ChevronRight } from 'lucide-react';
import { getCoreTranslations } from '../../locales/coreLocale';
import { getActiveLanguage, type AppLanguage } from '../../locales/language';

export interface AIThinkingProps {
  isThinking: boolean;
  thinkingContent?: string;
  durationSeconds?: number;
  language?: AppLanguage;
  className?: string;
  defaultExpanded?: boolean;
}

/**
 * Extracts the latest meaningful non-empty line from reasoning content
 * for the collapsed single-line preview.
 */
function extractLatestReasoningLine(content: string): string {
  const lines = content
    .split(/\r?\n/)
    .map((line) => line.replace(/^[\s>*#-]+/, '').trim())
    .filter((line) => line.length > 0 && !/^`{3,}/.test(line) && !/^[-=_]{3,}$/.test(line));

  if (lines.length === 0) return '';
  return lines[lines.length - 1];
}

/**
 * AIThinkingIndicator
 *
 * Refined, editorial AI thinking/reasoning and first-token wait indicator
 * inspired by Claude and Cursor.
 *
 * Two-mode rendering:
 * 1. Reasoning mode (`hasThinkingContent`):
 *    Compact 13px disclosure row with a subtle 12px chevron, shimmer status label,
 *    live 0.1s elapsed timer (`tabular-nums`), and a single-line truncated preview
 *    of the latest reasoning line while collapsed. Expands into a hairline-bordered
 *    scrollable container with soft top/bottom mask fade gradients.
 * 2. Non-reasoning first-token wait (`isThinking && !hasThinkingContent`):
 *    Non-expandable single status line with shimmer label and live elapsed timer,
 *    with no fake chevron or placeholder reasoning text.
 */
export const AIThinkingIndicator: React.FC<AIThinkingProps> = ({
  isThinking,
  thinkingContent,
  durationSeconds,
  language,
  className = '',
  defaultExpanded = false,
}) => {
  const [isExpanded, setIsExpanded] = useState<boolean>(defaultExpanded);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(
    durationSeconds !== undefined && durationSeconds > 0 ? durationSeconds : 0
  );
  const startTimeRef = useRef<number | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const contentId = useId();

  const chatLabels = getCoreTranslations(language || getActiveLanguage()).chat;

  const trimmedThinking = useMemo(() => (thinkingContent || '').trim(), [thinkingContent]);
  const hasThinkingContent = trimmedThinking.length > 0;

  const latestReasoningLine = useMemo(
    () => (hasThinkingContent ? extractLatestReasoningLine(trimmedThinking) : ''),
    [hasThinkingContent, trimmedThinking]
  );

  // Track elapsed time in 0.1s increments while thinking is active
  useEffect(() => {
    if (isThinking) {
      if (startTimeRef.current === null) {
        startTimeRef.current = performance.now();
        setElapsedSeconds(0);
      }

      const intervalId = window.setInterval(() => {
        if (startTimeRef.current !== null) {
          const nextElapsed = Math.round(((performance.now() - startTimeRef.current) / 1000) * 10) / 10;
          setElapsedSeconds(nextElapsed);
        }
      }, 100);

      return () => {
        window.clearInterval(intervalId);
      };
    }

    if (startTimeRef.current !== null) {
      const settled = Math.max(
        0.1,
        Math.round(((performance.now() - startTimeRef.current) / 1000) * 10) / 10
      );
      setElapsedSeconds(settled);
      startTimeRef.current = null;
    }
  }, [isThinking]);

  // Sync external durationSeconds when provided after completion
  useEffect(() => {
    if (!isThinking && durationSeconds !== undefined && durationSeconds > 0) {
      setElapsedSeconds(durationSeconds);
    }
  }, [isThinking, durationSeconds]);

  // Keep expanded reasoning container gently scrolled to latest line while actively streaming
  useEffect(() => {
    if (isThinking && isExpanded && scrollContainerRef.current) {
      const el = scrollContainerRef.current;
      el.scrollTop = el.scrollHeight;
    }
  }, [isThinking, isExpanded, trimmedThinking]);

  if (!isThinking && !hasThinkingContent) {
    return null;
  }

  const formattedLiveElapsed = `${elapsedSeconds.toFixed(1)}s`;
  const settledDuration =
    durationSeconds !== undefined && durationSeconds > 0 ? durationSeconds : elapsedSeconds;

  const completedLabel =
    settledDuration > 0
      ? chatLabels.thoughtForSeconds(settledDuration.toFixed(1))
      : chatLabels.reasoningComplete;

  // Mode 1: Non-reasoning first-token wait (non-expandable single status line)
  if (!hasThinkingContent) {
    return (
      <div
        role="status"
        aria-live="polite"
        className={`ai-thinking-indicator font-sans py-0.5 select-none ${className}`}
      >
        <div className="inline-flex items-center gap-1.5 text-[13px] leading-snug text-[var(--text-tertiary)]">
          <span className="thinking-shimmer-text font-medium tracking-normal">
            {chatLabels.preparingResponse}
          </span>
          <span className="text-[var(--text-tertiary)]/75 tabular-nums" aria-hidden="true">
            ·
          </span>
          <span className="text-[var(--text-tertiary)]/80 tabular-nums">
            {formattedLiveElapsed}
          </span>
        </div>
      </div>
    );
  }

  // Mode 2: Reasoning mode (compact 13px disclosure row + hairline expandable panel)
  return (
    <div className={`ai-thinking-indicator font-sans ${className}`}>
      <button
        type="button"
        onClick={() => setIsExpanded((prev) => !prev)}
        aria-expanded={isExpanded}
        aria-controls={contentId}
        className="group flex w-full max-w-full min-w-0 items-center gap-1.5 py-0.5 text-left text-[13px] leading-snug select-none cursor-pointer text-[var(--text-tertiary)] hover:text-[var(--text-secondary)] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/20 rounded"
      >
        <ChevronRight
          size={12}
          strokeWidth={1.75}
          className={`shrink-0 text-[var(--text-tertiary)]/80 group-hover:text-[var(--text-secondary)] transition-transform duration-150 ease-out ${
            isExpanded ? 'rotate-90' : 'rotate-0'
          }`}
          aria-hidden="true"
        />

        {isThinking ? (
          <span className="inline-flex items-center gap-1.5 shrink-0">
            <span className="thinking-shimmer-text font-medium tracking-normal">
              {chatLabels.thinkingInProgress}
            </span>
            <span className="text-[var(--text-tertiary)]/70 tabular-nums" aria-hidden="true">
              ·
            </span>
            <span className="text-[var(--text-tertiary)]/80 tabular-nums">
              {formattedLiveElapsed}
            </span>
          </span>
        ) : (
          <span className="shrink-0 font-normal text-[var(--text-tertiary)] group-hover:text-[var(--text-secondary)] transition-colors tabular-nums tracking-normal">
            {completedLabel}
          </span>
        )}

        {!isExpanded && latestReasoningLine && (
          <span className="min-w-0 flex-1 truncate text-[12px] font-normal text-[var(--text-tertiary)]/60 pl-1">
            {latestReasoningLine}
          </span>
        )}
      </button>

      {isExpanded && (
        <div
          id={contentId}
          role="region"
          aria-label={completedLabel}
          className="mt-1.5 ml-[5px] pl-3 border-l border-white/[0.1]"
        >
          <div
            ref={scrollContainerRef}
            className="thinking-reasoning-scroll max-h-48 overflow-y-auto py-1.5 text-[12px] leading-relaxed text-[var(--text-tertiary)] whitespace-pre-wrap break-words select-text cursor-text"
          >
            {trimmedThinking}
          </div>
        </div>
      )}
    </div>
  );
};

export default AIThinkingIndicator;
