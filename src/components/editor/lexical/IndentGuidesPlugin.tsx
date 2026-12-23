import React, { useEffect, useState, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  $getSelection,
  $isRangeSelection,
  SELECTION_CHANGE_COMMAND,
  COMMAND_PRIORITY_LOW,
} from 'lexical';
import { $isListItemNode } from '@lexical/list';
import { $findMatchingParent } from '@lexical/utils';
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';

export interface IndentGuideSegment {
  id: string;
  level: number;
  left: number;
  top: number;
  height: number;
  isActive: boolean;
}

export interface IndentGuideRow {
  top: number;
  height: number;
  level: number;
  baseLeft: number;
  stepPx: number;
  isActive: boolean;
}

/**
 * Pure helper that merges adjacent rows sharing the same indentation column
 * into continuous vertical VS Code-style guide segments.
 */
export function buildIndentGuideSegments(rows: IndentGuideRow[]): IndentGuideSegment[] {
  const segments: IndentGuideSegment[] = [];
  if (rows.length === 0) return segments;

  const activeByColumn = new Map<string, IndentGuideSegment>();

  const flushEndedColumns = (currentLevels: Set<string>) => {
    for (const [colKey, seg] of activeByColumn.entries()) {
      if (!currentLevels.has(colKey)) {
        segments.push(seg);
        activeByColumn.delete(colKey);
      }
    }
  };

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const presentColumns = new Set<string>();

    for (let lvl = 1; lvl <= row.level; lvl++) {
      const left = Math.round(row.baseLeft + (lvl - 1) * row.stepPx);
      const colKey = `${lvl}:${Math.round(left / 4) * 4}`;
      presentColumns.add(colKey);

      const existing = activeByColumn.get(colKey);
      const gap = existing ? row.top - (existing.top + existing.height) : Infinity;

      if (existing && gap <= 18) {
        existing.height = Math.max(existing.height, row.top + row.height - existing.top);
        if (row.isActive && lvl === row.level) {
          existing.isActive = true;
        }
      } else {
        if (existing) {
          segments.push(existing);
        }
        activeByColumn.set(colKey, {
          id: `ig-${i}-${colKey}`,
          level: lvl,
          left,
          top: row.top,
          height: row.height,
          isActive: row.isActive && lvl === row.level,
        });
      }
    }

    flushEndedColumns(presentColumns);
  }

  for (const seg of activeByColumn.values()) {
    segments.push(seg);
  }

  return segments;
}

export interface IndentGuidesPluginProps {
  enabled: boolean;
  anchorElem: HTMLElement | null;
  isLightPaper?: boolean;
}

export const IndentGuidesPlugin: React.FC<IndentGuidesPluginProps> = ({
  enabled,
  anchorElem,
  isLightPaper = false,
}) => {
  const [editor] = useLexicalComposerContext();
  const [segments, setSegments] = useState<IndentGuideSegment[]>([]);
  const rafRef = useRef<number | null>(null);

  const measureGuides = useCallback(() => {
    if (!enabled || !anchorElem) {
      setSegments([]);
      return;
    }

    const editorRoot = editor.getRootElement();
    if (!editorRoot) return;

    const anchorRect = anchorElem.getBoundingClientRect();
    const rootRect = editorRoot.getBoundingClientRect();
    const scale =
      anchorElem.offsetWidth > 0 && anchorRect.width > 0
        ? anchorRect.width / anchorElem.offsetWidth
        : 1;
    const contentBaseLeft = (rootRect.left - anchorRect.left) / scale;

    // Resolve active DOM node inside Lexical selection
    let activeDomEl: HTMLElement | null = null;
    editor.getEditorState().read(() => {
      const sel = $getSelection();
      if (!$isRangeSelection(sel)) return;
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
    });

    const rows: IndentGuideRow[] = [];

    const walkList = (listEl: HTMLElement, depth: number) => {
      Array.from(listEl.children).forEach((child) => {
        if (!(child instanceof HTMLElement)) return;
        if (child.tagName === 'LI') {
          const isWrapper = child.classList.contains('editor-nested-listitem');
          if (!isWrapper && depth >= 1) {
            const rect = child.getBoundingClientRect();
            const top = (rect.top - anchorRect.top) / scale;
            const height = Math.max(18, rect.height / scale);
            const isActive = Boolean(activeDomEl && (child === activeDomEl || child.contains(activeDomEl)));
            rows.push({
              top,
              height,
              level: depth,
              baseLeft: contentBaseLeft + 8,
              stepPx: 24,
              isActive,
            });
          }
          Array.from(child.children).forEach((sub) => {
            if (sub instanceof HTMLElement && (sub.tagName === 'UL' || sub.tagName === 'OL')) {
              walkList(sub, depth + 1);
            }
          });
        } else if (child.tagName === 'UL' || child.tagName === 'OL') {
          walkList(child, depth + 1);
        }
      });
    };

    Array.from(editorRoot.children).forEach((child) => {
      if (!(child instanceof HTMLElement)) return;
      if (child.tagName === 'UL' || child.tagName === 'OL') {
        walkList(child, 1);
        return;
      }

      // Check paragraph / heading / quote inline indentation (Lexical sets padding-inline-start = 40px * indent)
      const computed = window.getComputedStyle(child);
      const padLeft = parseFloat(computed.paddingLeft || '0') || 0;
      const stepPx = 40;
      const level = child.tagName === 'BLOCKQUOTE' ? 0 : Math.floor(padLeft / 32);

      if (level > 0) {
        const rect = child.getBoundingClientRect();
        const top = (rect.top - anchorRect.top) / scale;
        const height = Math.max(18, rect.height / scale);
        const isActive = Boolean(activeDomEl && (child === activeDomEl || child.contains(activeDomEl)));
        rows.push({
          top,
          height,
          level,
          baseLeft: contentBaseLeft + 10,
          stepPx,
          isActive,
        });
      }
    });

    setSegments(buildIndentGuideSegments(rows));
  }, [enabled, anchorElem, editor]);

  const scheduleMeasure = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
    }
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      measureGuides();
    });
  }, [measureGuides]);

  useEffect(() => {
    if (!enabled) {
      setSegments([]);
      return;
    }

    scheduleMeasure();

    const unregisterUpdate = editor.registerUpdateListener(() => scheduleMeasure());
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
  }, [enabled, editor, anchorElem, scheduleMeasure]);

  if (!enabled || !anchorElem || segments.length === 0) return null;

  return createPortal(
    <div
      id="lexical-indent-guides-layer"
      contentEditable={false}
      aria-hidden="true"
      className="pointer-events-none select-none absolute inset-0 z-[1] print:hidden"
    >
      {segments.map((seg) => (
        <span
          key={seg.id}
          data-indent-level={seg.level}
          data-indent-active={seg.isActive ? 'true' : 'false'}
          style={{
            left: `${seg.left}px`,
            top: `${seg.top}px`,
            height: `${seg.height}px`,
          }}
          className={`absolute w-px transition-colors duration-100 ${
            seg.isActive
              ? 'bg-[var(--accent-primary)]/55'
              : isLightPaper
              ? 'bg-black/[0.1]'
              : 'bg-white/[0.08]'
          }`}
        />
      ))}
    </div>,
    anchorElem
  );
};
