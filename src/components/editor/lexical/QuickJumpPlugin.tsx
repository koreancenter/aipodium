import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { $getNodeByKey, $isElementNode } from 'lexical';
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { Hash, FileText, CornerDownLeft, X } from 'lucide-react';
import {
  collectNumberedBlockElements,
  computePageStartOffsets,
  type EditorLineMetric,
  type EditorLocationInfo,
} from './LineGutterPlugin';

export type QuickJumpMode = 'line' | 'page';

export interface QuickJumpPluginProps {
  isOpen: boolean;
  initialMode: QuickJumpMode;
  onOpen: (mode: QuickJumpMode) => void;
  onClose: () => void;
  scrollContainer: HTMLElement | null;
  anchorElem: HTMLElement | null;
  paperHeightPx?: number;
  lineMetrics: EditorLineMetric[];
  locationInfo: EditorLocationInfo;
  onFlashLine?: (lineNumber: number) => void;
  onToast?: (message: string, type?: 'info' | 'warn' | 'error' | 'success') => void;
}

/**
 * Pure parser for Quick Jump input.
 * Supports plain digits ("42"), colon line prefix (":42"), or page prefix ("p3", "page 3", "#3").
 */
export function parseQuickJumpInput(
  raw: string,
  defaultMode: QuickJumpMode
): { mode: QuickJumpMode; target: number } | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const pagePrefixMatch = trimmed.match(/^(?:p|page|#)\s*(\d+)$/i);
  if (pagePrefixMatch) {
    const num = parseInt(pagePrefixMatch[1], 10);
    return Number.isFinite(num) && num >= 1 ? { mode: 'page', target: num } : null;
  }

  const linePrefixMatch = trimmed.match(/^:?\s*(\d+)$/);
  if (linePrefixMatch) {
    const num = parseInt(linePrefixMatch[1], 10);
    if (!Number.isFinite(num) || num < 1) return null;
    const mode = trimmed.startsWith(':') ? 'line' : defaultMode;
    return { mode, target: num };
  }

  return null;
}

export const QuickJumpPlugin: React.FC<QuickJumpPluginProps> = ({
  isOpen,
  initialMode,
  onOpen,
  onClose,
  scrollContainer,
  anchorElem,
  paperHeightPx = 1056,
  lineMetrics,
  locationInfo,
  onFlashLine,
  onToast,
}) => {
  const [editor] = useLexicalComposerContext();
  const [mode, setMode] = useState<QuickJumpMode>(initialMode);
  const [query, setQuery] = useState<string>('');
  const inputRef = useRef<HTMLInputElement>(null);

  // Sync mode and focus input whenever opened
  useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      setQuery('');
      requestAnimationFrame(() => {
        inputRef.current?.focus();
      });
    }
  }, [isOpen, initialMode]);

  // Global keyboard shortcut: Ctrl/Cmd+G (Line Jump) and Ctrl/Cmd+Shift+G (Page Jump)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'g') {
        const target = e.target as HTMLElement | null;
        const inOtherInput =
          target &&
          (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') &&
          !target.closest('#quick-jump-dialog');
        if (inOtherInput) return;

        e.preventDefault();
        if (e.shiftKey) {
          onOpen('page');
        } else {
          onOpen('line');
        }
      } else if (e.key === 'Escape' && isOpen) {
        e.preventDefault();
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onOpen, onClose]);

  const parsed = useMemo(() => parseQuickJumpInput(query, mode), [query, mode]);

  const previewInfo = useMemo(() => {
    if (!parsed) return null;
    if (parsed.mode === 'line') {
      const clamped = Math.min(Math.max(1, parsed.target), Math.max(1, locationInfo.totalLines));
      const metric = lineMetrics[clamped - 1];
      return {
        label: `${clamped}번째 줄`,
        snippet: metric?.preview || '빈 줄',
        outOfRange: parsed.target > locationInfo.totalLines,
      };
    }
    const clampedPage = Math.min(Math.max(1, parsed.target), Math.max(1, locationInfo.totalPages));
    return {
      label: `${clampedPage}페이지`,
      snippet: `전체 ${locationInfo.totalPages}페이지 중 ${clampedPage}페이지 상단으로 이동`,
      outOfRange: parsed.target > locationInfo.totalPages,
    };
  }, [parsed, lineMetrics, locationInfo]);

  const executeJump = useCallback(() => {
    const resolved = parseQuickJumpInput(query, mode);
    if (!resolved) {
      onToast?.('이동할 숫자를 입력해 주세요.', 'warn');
      return;
    }

    const editorRoot = editor.getRootElement();
    if (!editorRoot || !scrollContainer || !anchorElem) {
      onClose();
      return;
    }

    const anchorRect = anchorElem.getBoundingClientRect();
    const scale =
      anchorElem.offsetWidth > 0 && anchorRect.width > 0
        ? anchorRect.width / anchorElem.offsetWidth
        : 1;

    if (resolved.mode === 'line') {
      const total = Math.max(1, lineMetrics.length);
      const targetLine = Math.min(Math.max(1, resolved.target), total);
      const metric = lineMetrics[targetLine - 1];

      if (metric) {
        const targetScrollTop = Math.max(0, metric.top * scale - 96);
        scrollContainer.scrollTo({ top: targetScrollTop, behavior: 'smooth' });

        if (metric.nodeKey) {
          editor.focus();
          editor.update(() => {
            const node = $getNodeByKey(metric.nodeKey);
            if (node && $isElementNode(node)) {
              node.selectStart();
            }
          });
        }
        onFlashLine?.(targetLine);
        onToast?.(`${targetLine}번째 줄로 이동했습니다.`, 'info');
      }
      onClose();
      return;
    }

    // Page jump
    const pageStarts = computePageStartOffsets(editorRoot, anchorElem, paperHeightPx, scale);
    const totalPages = Math.max(1, pageStarts.length);
    const targetPage = Math.min(Math.max(1, resolved.target), totalPages);
    const targetPageTop = pageStarts[targetPage - 1] ?? 0;

    scrollContainer.scrollTo({
      top: Math.max(0, targetPageTop * scale - 24),
      behavior: 'smooth',
    });

    // Focus the first block at or after targetPageTop
    const firstLineOnPage =
      lineMetrics.find((m) => m.top >= targetPageTop - 8) ||
      lineMetrics[lineMetrics.length - 1];

    if (firstLineOnPage) {
      if (firstLineOnPage.nodeKey) {
        editor.focus();
        editor.update(() => {
          const node = $getNodeByKey(firstLineOnPage.nodeKey);
          if (node && $isElementNode(node)) {
            node.selectStart();
          }
        });
      }
      onFlashLine?.(firstLineOnPage.lineNumber);
    } else {
      const rows = collectNumberedBlockElements(editorRoot);
      rows[0]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    onToast?.(`${targetPage}페이지로 이동했습니다.`, 'info');
    onClose();
  }, [
    query,
    mode,
    editor,
    scrollContainer,
    anchorElem,
    paperHeightPx,
    lineMetrics,
    onFlashLine,
    onToast,
    onClose,
  ]);

  if (!isOpen) return null;

  return (
    <div
      id="quick-jump-dialog"
      role="dialog"
      aria-label="빠른 이동"
      className="absolute top-3 left-1/2 -translate-x-1/2 z-40 w-[320px] max-w-[calc(100%-24px)] rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] shadow-[0_18px_40px_-14px_rgba(0,0,0,0.8)] overflow-hidden select-none print:hidden"
    >
      {/* Mode Switcher Tabs (Flat Bottom Border IDE Style per AGENTS.md) */}
      <div className="flex items-center justify-between px-2.5 border-b border-white/[0.07] bg-[var(--bg-main)]/60">
        <div className="flex items-center gap-1" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'line'}
            onClick={() => {
              setMode('line');
              inputRef.current?.focus();
            }}
            className={`px-2.5 py-2 text-[11px] font-medium flex items-center gap-1.5 border-b-2 -mb-px transition cursor-pointer ${
              mode === 'line'
                ? 'border-[var(--accent-primary)] text-[var(--text-main)]'
                : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
            }`}
          >
            <Hash className="w-3 h-3" />
            <span>줄 이동</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'page'}
            onClick={() => {
              setMode('page');
              inputRef.current?.focus();
            }}
            className={`px-2.5 py-2 text-[11px] font-medium flex items-center gap-1.5 border-b-2 -mb-px transition cursor-pointer ${
              mode === 'page'
                ? 'border-[var(--accent-primary)] text-[var(--text-main)]'
                : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
            }`}
          >
            <FileText className="w-3 h-3" />
            <span>페이지 이동</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onClose}
          title="닫기"
          aria-label="닫기"
          className="w-6 h-6 rounded-md flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.06] transition cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Input Row */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          executeJump();
        }}
        className="p-2.5 space-y-2"
      >
        <div className="flex items-center gap-1.5 rounded-lg bg-[var(--bg-main)] border border-white/[0.08] focus-within:border-[var(--accent-primary)]/60 px-2.5 py-1.5">
          <input
            ref={inputRef}
            id="quick-jump-input"
            type="text"
            inputMode="numeric"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              mode === 'line'
                ? `이동할 줄 번호 입력 (1 ~ ${locationInfo.totalLines})`
                : `이동할 페이지 번호 입력 (1 ~ ${locationInfo.totalPages})`
            }
            className="flex-1 min-w-0 bg-transparent text-xs font-mono text-[var(--text-main)] placeholder:text-[var(--text-tertiary)] focus:outline-none"
          />
          <button
            type="submit"
            title="이동"
            aria-label="이동"
            className="h-6 px-2 rounded-md bg-[var(--accent-primary)]/20 hover:bg-[var(--accent-primary)]/30 text-[var(--accent-primary)] text-[11px] font-medium flex items-center gap-1 transition cursor-pointer shrink-0"
          >
            <CornerDownLeft className="w-3 h-3" />
            <span>이동</span>
          </button>
        </div>

        {/* Live Target Preview or Current Position Hint */}
        <div className="px-1 flex items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
          {previewInfo ? (
            <>
              <span className="font-mono text-[var(--accent-primary)] shrink-0">
                {previewInfo.label}
              </span>
              <span className="truncate text-[var(--text-tertiary)]">
                {previewInfo.snippet}
              </span>
            </>
          ) : (
            <>
              <span>
                현재 위치: {locationInfo.currentLine}줄 · {locationInfo.currentPage}/{locationInfo.totalPages}페이지
              </span>
              <span className="text-[10px] font-mono text-[var(--text-tertiary)] shrink-0">
                p2 · :10
              </span>
            </>
          )}
        </div>
      </form>
    </div>
  );
};
