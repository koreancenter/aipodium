import React, { useEffect, useState, useCallback, useRef } from 'react';
import { $getNodeByKey, $isElementNode } from 'lexical';
import { $isHeadingNode } from '@lexical/rich-text';
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import type { EditorLineMetric } from './LineGutterPlugin';

export interface StickyHeadingEntry {
  nodeKey: string;
  level: 1 | 2 | 3;
  text: string;
  top: number;
  lineNumber: number;
}

/**
 * Pure helper computing the active nested heading stack (H1 -> H2 -> H3)
 * for headings that have scrolled above the viewport top.
 */
export function computeStickyHeadingStack(
  headings: StickyHeadingEntry[],
  scrollTop: number,
  maxLines: number = 3
): StickyHeadingEntry[] {
  if (headings.length === 0 || scrollTop <= 16) return [];

  const stack: StickyHeadingEntry[] = [];
  for (const h of headings) {
    // Only pin headings that have scrolled past the top of the scroll container
    if (h.top > scrollTop + 4) {
      break;
    }
    while (stack.length > 0 && stack[stack.length - 1].level >= h.level) {
      stack.pop();
    }
    stack.push(h);
  }

  return stack.slice(0, maxLines);
}

export interface StickyScrollPluginProps {
  enabled: boolean;
  scrollContainer: HTMLElement | null;
  anchorElem: HTMLElement | null;
  showLineNumbers?: boolean;
  lineMetrics?: EditorLineMetric[];
  maxLines?: number;
}

export const StickyScrollPlugin: React.FC<StickyScrollPluginProps> = ({
  enabled,
  scrollContainer,
  anchorElem,
  showLineNumbers = true,
  lineMetrics = [],
  maxLines = 3,
}) => {
  const [editor] = useLexicalComposerContext();
  const [pinnedHeadings, setPinnedHeadings] = useState<StickyHeadingEntry[]>([]);
  const headingsCacheRef = useRef<StickyHeadingEntry[]>([]);
  const rafRef = useRef<number | null>(null);

  const rebuildHeadingsCache = useCallback(() => {
    if (!enabled || !scrollContainer) {
      headingsCacheRef.current = [];
      setPinnedHeadings([]);
      return;
    }

    const scrollRect = scrollContainer.getBoundingClientRect();
    const scrollTopNow = scrollContainer.scrollTop;
    const keyToLine = new Map<string, number>();
    lineMetrics.forEach((m) => {
      if (m.nodeKey) keyToLine.set(m.nodeKey, m.lineNumber);
    });

    const collected: StickyHeadingEntry[] = [];

    editor.getEditorState().read(() => {
      const nodeMap = editor.getEditorState()._nodeMap;
      nodeMap.forEach((node, key) => {
        if (!$isHeadingNode(node)) return;
        const tag = node.getTag();
        if (tag !== 'h1' && tag !== 'h2' && tag !== 'h3') return;
        const text = node.getTextContent().trim();
        if (!text) return;

        const dom = editor.getElementByKey(key);
        if (!dom) return;

        const domRect = dom.getBoundingClientRect();
        const absTopInScroll = domRect.top - scrollRect.top + scrollTopNow;
        const level = tag === 'h1' ? 1 : tag === 'h2' ? 2 : 3;

        collected.push({
          nodeKey: key,
          level,
          text,
          top: absTopInScroll,
          lineNumber: keyToLine.get(key) ?? 0,
        });
      });
    });

    collected.sort((a, b) => a.top - b.top);
    headingsCacheRef.current = collected;

    setPinnedHeadings(computeStickyHeadingStack(collected, scrollContainer.scrollTop, maxLines));
  }, [enabled, scrollContainer, editor, lineMetrics, maxLines]);

  const updatePinnedOnScroll = useCallback(() => {
    if (!enabled || !scrollContainer) return;
    if (rafRef.current !== null) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      const next = computeStickyHeadingStack(
        headingsCacheRef.current,
        scrollContainer.scrollTop,
        maxLines
      );
      setPinnedHeadings((prev) => {
        if (
          prev.length === next.length &&
          prev.every((p, idx) => p.nodeKey === next[idx].nodeKey && p.text === next[idx].text)
        ) {
          return prev;
        }
        return next;
      });
    });
  }, [enabled, scrollContainer, maxLines]);

  useEffect(() => {
    if (!enabled) {
      setPinnedHeadings([]);
      return;
    }

    rebuildHeadingsCache();

    const unregisterUpdate = editor.registerUpdateListener(() => {
      requestAnimationFrame(() => rebuildHeadingsCache());
    });

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && anchorElem) {
      resizeObserver = new ResizeObserver(() => rebuildHeadingsCache());
      resizeObserver.observe(anchorElem);
    }

    scrollContainer?.addEventListener('scroll', updatePinnedOnScroll, { passive: true });
    window.addEventListener('resize', rebuildHeadingsCache);

    return () => {
      unregisterUpdate();
      resizeObserver?.disconnect();
      scrollContainer?.removeEventListener('scroll', updatePinnedOnScroll);
      window.removeEventListener('resize', rebuildHeadingsCache);
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [enabled, editor, anchorElem, scrollContainer, rebuildHeadingsCache, updatePinnedOnScroll]);

  const handleJumpToHeading = useCallback(
    (entry: StickyHeadingEntry) => {
      if (!scrollContainer) return;
      scrollContainer.scrollTo({
        top: Math.max(0, entry.top - 16),
        behavior: 'smooth',
      });
      editor.focus();
      editor.update(() => {
        const node = $getNodeByKey(entry.nodeKey);
        if (node && $isElementNode(node)) {
          node.selectStart();
        }
      });
    },
    [editor, scrollContainer]
  );

  if (!enabled || pinnedHeadings.length === 0) return null;

  return (
    <div
      id="lexical-sticky-scroll-bar"
      role="navigation"
      aria-label="고정 스크롤 제목 표시줄"
      className="sticky top-0 z-20 w-full bg-[var(--bg-editor)]/95 backdrop-blur-md border-b border-white/[0.08] shadow-[0_6px_18px_-8px_rgba(0,0,0,0.65)] select-none print:hidden"
    >
      <div className="divide-y divide-white/[0.04]">
        {pinnedHeadings.map((item) => {
          const indentPx = (item.level - 1) * 14;
          return (
            <button
              key={item.nodeKey}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => handleJumpToHeading(item)}
              className="w-full h-6 px-3 sm:px-5 flex items-center gap-2 text-left hover:bg-white/[0.05] transition-colors cursor-pointer group"
              title={`${item.text} 위치로 이동`}
            >
              {showLineNumbers && item.lineNumber > 0 && (
                <span className="w-7 text-right font-mono text-[10.5px] tabular-nums text-[var(--text-tertiary)]/65 group-hover:text-[var(--text-secondary)] shrink-0">
                  {item.lineNumber}
                </span>
              )}
              <div
                className="flex items-center gap-1.5 min-w-0 flex-1"
                style={{ paddingLeft: `${indentPx}px` }}
              >
                <span className="text-[9.5px] font-mono font-semibold text-[var(--accent-primary)]/80 shrink-0">
                  H{item.level}
                </span>
                <span className="text-[11.5px] font-medium text-[var(--text-secondary)] group-hover:text-[var(--text-main)] truncate">
                  {item.text}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
