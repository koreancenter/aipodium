import React, { useEffect, useState, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  $getSelection,
  $isRangeSelection,
  $getNodeByKey,
  $isElementNode,
  SELECTION_CHANGE_COMMAND,
  COMMAND_PRIORITY_LOW,
} from 'lexical';
import { $isListItemNode } from '@lexical/list';
import { $findMatchingParent } from '@lexical/utils';
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';

export interface EditorLineMetric {
  lineNumber: number;
  nodeKey: string;
  top: number;
  height: number;
  preview: string;
}

export interface EditorLocationInfo {
  currentLine: number;
  totalLines: number;
  currentPage: number;
  totalPages: number;
}

export interface LineGutterPluginProps {
  showLineNumbers: boolean;
  anchorElem: HTMLElement | null;
  scrollContainer: HTMLElement | null;
  isPaperView?: boolean;
  isLightPaper?: boolean;
  paperHeightPx?: number;
  flashLineNumber?: number | null;
  onLocationChange?: (info: EditorLocationInfo) => void;
  onMetricsChange?: (metrics: EditorLineMetric[]) => void;
}

/**
 * Collects logical numbered block elements inside the Lexical ContentEditable root.
 * Expands UL/OL lists into individual non-wrapper LI rows so nested list items each receive a line number.
 */
export function collectNumberedBlockElements(editorRoot: HTMLElement): HTMLElement[] {
  const rows: HTMLElement[] = [];

  const collectListItems = (listEl: HTMLElement) => {
    Array.from(listEl.children).forEach((child) => {
      if (!(child instanceof HTMLElement)) return;
      if (child.tagName === 'LI') {
        const isWrapperOnly = child.classList.contains('editor-nested-listitem');
        if (!isWrapperOnly) {
          rows.push(child);
        }
        // Check for nested UL/OL inside LI
        Array.from(child.children).forEach((sub) => {
          if (sub instanceof HTMLElement && (sub.tagName === 'UL' || sub.tagName === 'OL')) {
            collectListItems(sub);
          }
        });
      } else if (child.tagName === 'UL' || child.tagName === 'OL') {
        collectListItems(child);
      }
    });
  };

  Array.from(editorRoot.children).forEach((child) => {
    if (!(child instanceof HTMLElement)) return;
    if (child.tagName === 'UL' || child.tagName === 'OL') {
      collectListItems(child);
    } else {
      rows.push(child);
    }
  });

  return rows;
}

/**
 * Computes 0-based Y offsets (relative to anchorElem) where each page starts.
 * Respects explicit PageBreakNode markers first and subdivides long sections by paperHeightPx.
 */
export function computePageStartOffsets(
  editorRoot: HTMLElement,
  anchorElem: HTMLElement,
  paperHeightPx: number,
  scale: number = 1
): number[] {
  const safePageHeight = Math.max(360, paperHeightPx || 1056);
  const anchorRect = anchorElem.getBoundingClientRect();
  const contentHeight = Math.max(editorRoot.scrollHeight, anchorElem.scrollHeight, safePageHeight);

  const breakEls = Array.from(
    editorRoot.querySelectorAll<HTMLElement>('[data-lexical-page-break="true"], .lexical-page-break')
  );

  const rawBreakTops = breakEls
    .map((el) => Math.max(0, (el.getBoundingClientRect().top - anchorRect.top) / scale))
    .filter((y) => y > 24)
    .sort((a, b) => a - b);

  const pageStarts: number[] = [0];
  let cursor = 0;

  for (const breakY of rawBreakTops) {
    while (cursor + safePageHeight < breakY - 24) {
      cursor += safePageHeight;
      pageStarts.push(cursor);
    }
    if (breakY > cursor + 24) {
      cursor = breakY;
      pageStarts.push(cursor);
    }
  }

  while (cursor + safePageHeight < contentHeight - 36) {
    cursor += safePageHeight;
    pageStarts.push(cursor);
  }

  return pageStarts;
}

export const LineGutterPlugin: React.FC<LineGutterPluginProps> = ({
  showLineNumbers,
  anchorElem,
  scrollContainer,
  isPaperView = false,
  isLightPaper = false,
  paperHeightPx = 1056,
  flashLineNumber = null,
  onLocationChange,
  onMetricsChange,
}) => {
  const [editor] = useLexicalComposerContext();
  const [metrics, setMetrics] = useState<EditorLineMetric[]>([]);
  const [activeLineNumber, setActiveLineNumber] = useState<number>(1);
  const rafRef = useRef<number | null>(null);
  const lastLocationRef = useRef<string>('');

  const measureLayout = useCallback(() => {
    if (!anchorElem) return;
    const editorRoot = editor.getRootElement();
    if (!editorRoot) return;

    const anchorRect = anchorElem.getBoundingClientRect();
    const scale =
      anchorElem.offsetWidth > 0 && anchorRect.width > 0
        ? anchorRect.width / anchorElem.offsetWidth
        : 1;

    const rowElements = collectNumberedBlockElements(editorRoot);

    // Resolve active block element & node key map inside Lexical read
    let activeDomEl: HTMLElement | null = null;
    const domToKey = new Map<HTMLElement, string>();

    editor.getEditorState().read(() => {
      const sel = $getSelection();
      if ($isRangeSelection(sel)) {
        const anchorNode = sel.anchor.getNode();
        const listItem = $findMatchingParent(anchorNode, (n) => $isListItemNode(n));
        if (listItem) {
          activeDomEl = editor.getElementByKey(listItem.getKey());
        } else if (anchorNode.getKey() !== 'root') {
          const topEl =
            $findMatchingParent(anchorNode, (n) => {
              const p = n.getParent();
              return p !== null && p.getKey() === 'root';
            }) || anchorNode.getTopLevelElement();
          if (topEl) {
            activeDomEl = editor.getElementByKey(topEl.getKey());
          }
        }
      }

      // Map Lexical keys to DOM elements for clickable gutter navigation
      const rootNode = editor.getEditorState()._nodeMap;
      rootNode.forEach((node, key) => {
        if (key === 'root') return;
        const dom = editor.getElementByKey(key);
        if (dom && !domToKey.has(dom)) {
          domToKey.set(dom, key);
        }
      });
    });

    const nextMetrics: EditorLineMetric[] = [];
    let resolvedActiveLine = 1;

    rowElements.forEach((el, idx) => {
      const rect = el.getBoundingClientRect();
      const top = (rect.top - anchorRect.top) / scale;
      const height = Math.max(20, rect.height / scale);
      const lineNumber = idx + 1;
      const preview = (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 80);

      nextMetrics.push({
        lineNumber,
        nodeKey: domToKey.get(el) || '',
        top,
        height,
        preview,
      });

      if (activeDomEl && (el === activeDomEl || el.contains(activeDomEl))) {
        resolvedActiveLine = lineNumber;
      }
    });

    setMetrics(nextMetrics);
    setActiveLineNumber(resolvedActiveLine);
    onMetricsChange?.(nextMetrics);

    // Compute currentPage and totalPages
    const pageStarts = computePageStartOffsets(editorRoot, anchorElem, paperHeightPx, scale);
    const totalPages = Math.max(1, pageStarts.length);
    const activeMetric = nextMetrics[resolvedActiveLine - 1];
    const activeY = activeMetric
      ? activeMetric.top + 4
      : scrollContainer
      ? scrollContainer.scrollTop / scale
      : 0;

    let currentPage = 1;
    for (let i = 0; i < pageStarts.length; i++) {
      if (activeY >= pageStarts[i] - 12) {
        currentPage = i + 1;
      }
    }

    const totalLines = Math.max(1, nextMetrics.length);
    const sig = `${resolvedActiveLine}:${totalLines}:${currentPage}:${totalPages}`;
    if (sig !== lastLocationRef.current) {
      lastLocationRef.current = sig;
      onLocationChange?.({
        currentLine: Math.min(resolvedActiveLine, totalLines),
        totalLines,
        currentPage,
        totalPages,
      });
    }
  }, [anchorElem, editor, paperHeightPx, scrollContainer, onLocationChange, onMetricsChange]);

  const scheduleMeasure = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
    }
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      measureLayout();
    });
  }, [measureLayout]);

  useEffect(() => {
    scheduleMeasure();

    const unregisterUpdate = editor.registerUpdateListener(() => {
      scheduleMeasure();
    });

    const unregisterSelection = editor.registerCommand(
      SELECTION_CHANGE_COMMAND,
      () => {
        scheduleMeasure();
        return false;
      },
      COMMAND_PRIORITY_LOW
    );

    let resizeObserver: ResizeObserver | null = null;
    const editorRoot = editor.getRootElement();
    if (typeof ResizeObserver !== 'undefined' && anchorElem) {
      resizeObserver = new ResizeObserver(() => scheduleMeasure());
      resizeObserver.observe(anchorElem);
      if (editorRoot) resizeObserver.observe(editorRoot);
    }

    window.addEventListener('resize', scheduleMeasure);

    return () => {
      unregisterUpdate();
      unregisterSelection();
      resizeObserver?.disconnect();
      window.removeEventListener('resize', scheduleMeasure);
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, [editor, anchorElem, scheduleMeasure]);

  const handleClickLineNumber = useCallback(
    (metric: EditorLineMetric) => {
      if (!metric.nodeKey) return;
      editor.focus();
      editor.update(() => {
        const node = $getNodeByKey(metric.nodeKey);
        if (node && $isElementNode(node)) {
          node.selectStart();
        }
      });
    },
    [editor]
  );

  if (!anchorElem || metrics.length === 0) return null;

  const activeMetric = metrics.find((m) => m.lineNumber === activeLineNumber) || metrics[0];
  const flashedMetric =
    flashLineNumber != null ? metrics.find((m) => m.lineNumber === flashLineNumber) || null : null;

  return createPortal(
    <>
      {/* Minimalist Active-Line Highlight Indicator */}
      {activeMetric && (
        <div
          id="lexical-active-line-highlight"
          contentEditable={false}
          aria-hidden="true"
          style={{
            top: `${Math.max(0, activeMetric.top - 2)}px`,
            height: `${activeMetric.height + 4}px`,
          }}
          className={`pointer-events-none select-none absolute left-0 right-0 z-0 transition-[top,height] duration-75 print:hidden ${
            isLightPaper ? 'bg-black/[0.035]' : 'bg-white/[0.028]'
          }`}
        >
          <span className="absolute left-0 top-0 bottom-0 w-[2px] bg-[var(--accent-primary)]/75 rounded-r" />
        </div>
      )}

      {/* Brief Pulse Highlight when Jumping to a Line or Page */}
      {flashedMetric && (
        <div
          contentEditable={false}
          aria-hidden="true"
          style={{
            top: `${Math.max(0, flashedMetric.top - 3)}px`,
            height: `${flashedMetric.height + 6}px`,
          }}
          className="pointer-events-none select-none absolute left-0 right-0 z-[1] bg-[var(--accent-primary)]/16 border-l-2 border-[var(--accent-primary)] rounded-r animate-pulse print:hidden"
        />
      )}

      {/* Far-Left VS Code-Style Line Number Gutter */}
      {showLineNumbers && (
        <div
          id="lexical-line-number-gutter"
          contentEditable={false}
          aria-hidden="true"
          className={`select-none pointer-events-none absolute top-0 bottom-0 z-[2] print:hidden ${
            isPaperView ? '-left-11 w-9' : 'left-1.5 sm:left-2.5 w-9'
          }`}
        >
          {metrics.map((metric) => {
            const isActive = metric.lineNumber === activeLineNumber;
            return (
              <button
                key={`${metric.lineNumber}-${metric.nodeKey}`}
                type="button"
                tabIndex={-1}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => handleClickLineNumber(metric)}
                style={{
                  top: `${metric.top + 2}px`,
                }}
                title={`${metric.lineNumber}번째 줄로 이동`}
                className={`pointer-events-auto absolute right-1 w-8 text-right font-mono text-[11px] leading-[1.35] tabular-nums transition-colors cursor-pointer ${
                  isActive
                    ? isLightPaper && !isPaperView
                      ? 'text-slate-900 font-semibold'
                      : 'text-[var(--text-main)] font-semibold'
                    : isLightPaper && !isPaperView
                    ? 'text-slate-400 hover:text-slate-700'
                    : 'text-[var(--text-tertiary)]/55 hover:text-[var(--text-secondary)]'
                }`}
              >
                {metric.lineNumber}
              </button>
            );
          })}
        </div>
      )}
    </>,
    anchorElem
  );
};
