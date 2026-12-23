import React, { useState, useEffect, useCallback, useRef } from 'react';
import { $getRoot, $isTextNode, type TextNode } from 'lexical';
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import {
  Search,
  Replace,
  ReplaceAll,
  ChevronUp,
  ChevronDown,
  CaseSensitive,
  X,
} from 'lucide-react';

export interface FindMatchLocation {
  nodeKey: string;
  startOffset: number;
  endOffset: number;
}

export function findMatchesInText(
  text: string,
  query: string,
  caseSensitive: boolean
): Array<{ start: number; end: number }> {
  if (!query) return [];
  const haystack = caseSensitive ? text : text.toLowerCase();
  const needle = caseSensitive ? query : query.toLowerCase();
  const matches: Array<{ start: number; end: number }> = [];
  let idx = 0;
  while (idx <= haystack.length - needle.length) {
    const found = haystack.indexOf(needle, idx);
    if (found === -1) break;
    matches.push({ start: found, end: found + needle.length });
    idx = found + Math.max(1, needle.length);
  }
  return matches;
}

export interface FindReplacePluginProps {
  isOpen: boolean;
  onOpen: () => void;
  onClose: () => void;
}

export const FindReplacePlugin: React.FC<FindReplacePluginProps> = ({
  isOpen,
  onOpen,
  onClose,
}) => {
  const [editor] = useLexicalComposerContext();
  const [query, setQuery] = useState('');
  const [replacement, setReplacement] = useState('');
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [matches, setMatches] = useState<FindMatchLocation[]>([]);
  const [activeMatchIdx, setActiveMatchIdx] = useState(0);
  const queryInputRef = useRef<HTMLInputElement | null>(null);

  // Global Ctrl+F / Ctrl+H shortcut when editor is focused
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'f' || e.key.toLowerCase() === 'h')) {
        const rootEl = editor.getRootElement();
        if (rootEl && (rootEl.contains(document.activeElement) || document.activeElement === queryInputRef.current)) {
          e.preventDefault();
          onOpen();
          setTimeout(() => queryInputRef.current?.focus(), 20);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [editor, onOpen]);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => queryInputRef.current?.focus(), 20);
    }
  }, [isOpen]);

  const scanMatches = useCallback(() => {
    if (!query) {
      setMatches([]);
      setActiveMatchIdx(0);
      return;
    }
    const found: FindMatchLocation[] = [];
    editor.getEditorState().read(() => {
      const textNodes = $getRoot().getAllTextNodes();
      for (const node of textNodes) {
        const text = node.getTextContent();
        const ranges = findMatchesInText(text, query, caseSensitive);
        for (const r of ranges) {
          found.push({
            nodeKey: node.getKey(),
            startOffset: r.start,
            endOffset: r.end,
          });
        }
      }
    });
    setMatches(found);
    setActiveMatchIdx((prev) => (found.length === 0 ? 0 : Math.min(prev, found.length - 1)));
  }, [caseSensitive, editor, query]);

  useEffect(() => {
    if (!isOpen) return;
    scanMatches();
    return editor.registerUpdateListener(() => {
      scanMatches();
    });
  }, [editor, isOpen, scanMatches]);

  const selectMatch = useCallback(
    (index: number) => {
      const target = matches[index];
      if (!target) return;
      editor.update(() => {
        const textNodes = $getRoot().getAllTextNodes();
        const node = textNodes.find((n) => n.getKey() === target.nodeKey);
        if (node && $isTextNode(node)) {
          node.select(target.startOffset, target.endOffset);
        }
      });
      const domEl = editor.getElementByKey(target.nodeKey);
      domEl?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    },
    [editor, matches]
  );

  const handleStepMatch = useCallback(
    (delta: -1 | 1) => {
      if (matches.length === 0) return;
      const nextIdx = (activeMatchIdx + delta + matches.length) % matches.length;
      setActiveMatchIdx(nextIdx);
      selectMatch(nextIdx);
    },
    [activeMatchIdx, matches.length, selectMatch]
  );

  const handleReplaceOne = useCallback(() => {
    const target = matches[activeMatchIdx];
    if (!target || !query) return;
    editor.update(() => {
      const textNodes = $getRoot().getAllTextNodes();
      const node = textNodes.find((n) => n.getKey() === target.nodeKey) as TextNode | undefined;
      if (node && $isTextNode(node)) {
        const text = node.getTextContent();
        const nextText =
          text.slice(0, target.startOffset) + replacement + text.slice(target.endOffset);
        node.setTextContent(nextText);
        const caret = target.startOffset + replacement.length;
        node.select(caret, caret);
      }
    });
  }, [activeMatchIdx, editor, matches, query, replacement]);

  const handleReplaceAll = useCallback(() => {
    if (!query || matches.length === 0) return;
    editor.update(() => {
      const textNodes = $getRoot().getAllTextNodes();
      for (const node of textNodes) {
        const text = node.getTextContent();
        const ranges = findMatchesInText(text, query, caseSensitive);
        if (ranges.length === 0) continue;
        let nextText = text;
        for (let i = ranges.length - 1; i >= 0; i--) {
          nextText =
            nextText.slice(0, ranges[i].start) + replacement + nextText.slice(ranges[i].end);
        }
        node.setTextContent(nextText);
      }
    });
  }, [caseSensitive, editor, matches.length, query, replacement]);

  if (!isOpen) return null;

  return (
    <div
      id="lexical-find-replace-bar"
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          onClose();
        }
      }}
      className="absolute top-3 right-4 z-40 w-[320px] rounded-xl bg-[var(--bg-elevated)]/95 backdrop-blur-xl border border-white/[0.1] shadow-[0_16px_36px_-8px_rgba(0,0,0,0.85)] p-2 space-y-1.5 select-none print:hidden"
    >
      {/* Find Row */}
      <div className="flex items-center gap-1">
        <div className="flex-1 flex items-center gap-1.5 h-7 px-2 rounded-lg bg-[var(--bg-main)] border border-[var(--border-color)] focus-within:border-[var(--accent-primary)]/60">
          <Search className="w-3.5 h-3.5 text-[var(--text-tertiary)] shrink-0" />
          <input
            ref={queryInputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleStepMatch(e.shiftKey ? -1 : 1);
              }
            }}
            placeholder="찾기..."
            className="w-full bg-transparent text-xs text-[var(--text-main)] placeholder:text-[var(--text-tertiary)] focus:outline-none"
          />
          {query && (
            <span className="text-[10px] font-mono text-[var(--text-tertiary)] shrink-0 tabular-nums">
              {matches.length > 0 ? `${activeMatchIdx + 1}/${matches.length}` : '0/0'}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={() => setCaseSensitive((v) => !v)}
          className={`w-7 h-7 rounded-lg flex items-center justify-center transition cursor-pointer shrink-0 ${
            caseSensitive
              ? 'bg-[var(--accent-primary)]/20 text-[var(--accent-primary)]'
              : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.06]'
          }`}
          title="대소문자 구분"
          aria-label="대소문자 구분"
        >
          <CaseSensitive className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          disabled={matches.length === 0}
          onClick={() => handleStepMatch(-1)}
          className="w-7 h-7 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.06] disabled:opacity-35 transition cursor-pointer shrink-0"
          title="이전 항목"
          aria-label="이전 항목"
        >
          <ChevronUp className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          disabled={matches.length === 0}
          onClick={() => handleStepMatch(1)}
          className="w-7 h-7 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.06] disabled:opacity-35 transition cursor-pointer shrink-0"
          title="다음 항목"
          aria-label="다음 항목"
        >
          <ChevronDown className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={onClose}
          className="w-7 h-7 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.06] transition cursor-pointer shrink-0"
          title="닫기"
          aria-label="닫기"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Replace Row */}
      <div className="flex items-center gap-1">
        <div className="flex-1 flex items-center gap-1.5 h-7 px-2 rounded-lg bg-[var(--bg-main)] border border-[var(--border-color)] focus-within:border-[var(--accent-primary)]/60">
          <Replace className="w-3.5 h-3.5 text-[var(--text-tertiary)] shrink-0" />
          <input
            type="text"
            value={replacement}
            onChange={(e) => setReplacement(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleReplaceOne();
              }
            }}
            placeholder="바꿀 내용..."
            className="w-full bg-transparent text-xs text-[var(--text-main)] placeholder:text-[var(--text-tertiary)] focus:outline-none"
          />
        </div>
        <button
          type="button"
          disabled={matches.length === 0}
          onClick={handleReplaceOne}
          className="w-7 h-7 rounded-lg flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-main)] hover:bg-white/[0.06] disabled:opacity-35 transition cursor-pointer shrink-0"
          title="현재 항목 바꾸기"
          aria-label="현재 항목 바꾸기"
        >
          <Replace className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          disabled={matches.length === 0}
          onClick={handleReplaceAll}
          className="w-7 h-7 rounded-lg flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-main)] hover:bg-white/[0.06] disabled:opacity-35 transition cursor-pointer shrink-0"
          title="모두 바꾸기"
          aria-label="모두 바꾸기"
        >
          <ReplaceAll className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
