import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { $getRoot, $getNodeByKey, type LexicalNode } from 'lexical';
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { $isHeadingNode, $createHeadingNode } from '@lexical/rich-text';
import {
  ChevronLeft,
  ChevronRight,
  GripVertical,
  Search,
  ListTree,
  X,
} from 'lucide-react';
import {
  type HeadingOutlineItem,
  type OutlineBlockDescriptor,
  headingTagToLevel,
  computeHeadingLevelChange,
  computeReorderedSectionPlan,
} from './outlineHelpers';

export interface DocumentOutlinePluginProps {
  isOpen: boolean;
  scrollContainer: HTMLElement | null;
  onClose?: () => void;
}

export const DocumentOutlinePlugin: React.FC<DocumentOutlinePluginProps> = ({
  isOpen,
  scrollContainer,
  onClose,
}) => {
  const [editor] = useLexicalComposerContext();
  const [headings, setHeadings] = useState<HeadingOutlineItem[]>([]);
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [filterQuery, setFilterQuery] = useState('');
  const [draggingKey, setDraggingKey] = useState<string | null>(null);
  const [dropIndicator, setDropIndicator] = useState<{
    targetKey: string;
    position: 'before' | 'after';
  } | null>(null);

  const syncHeadings = useCallback(() => {
    editor.getEditorState().read(() => {
      const children = $getRoot().getChildren();
      const next: HeadingOutlineItem[] = [];
      children.forEach((node, idx) => {
        if ($isHeadingNode(node)) {
          const tag = node.getTag();
          next.push({
            key: node.getKey(),
            tag,
            level: headingTagToLevel(tag),
            text: node.getTextContent().trim() || '제목 없음',
            blockIndex: idx,
          });
        }
      });
      setHeadings(next);
    });
  }, [editor]);

  useEffect(() => {
    if (!isOpen) return;
    syncHeadings();
    return editor.registerUpdateListener(() => {
      syncHeadings();
    });
  }, [editor, isOpen, syncHeadings]);

  // ScrollSpy: highlight heading closest to top of scroll container
  useEffect(() => {
    if (!isOpen || !scrollContainer || headings.length === 0) return;

    const updateActiveHeading = () => {
      const containerTop = scrollContainer.getBoundingClientRect().top + 48;
      let currentKey = headings[0]?.key || null;
      for (const h of headings) {
        const el = editor.getElementByKey(h.key);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top <= containerTop) {
          currentKey = h.key;
        } else {
          break;
        }
      }
      setActiveKey(currentKey);
    };

    updateActiveHeading();
    scrollContainer.addEventListener('scroll', updateActiveHeading, { passive: true });
    return () => scrollContainer.removeEventListener('scroll', updateActiveHeading);
  }, [editor, headings, isOpen, scrollContainer]);

  const handleJumpToHeading = useCallback(
    (key: string) => {
      const el = editor.getElementByKey(key);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      setActiveKey(key);
      editor.update(() => {
        const node = $getNodeByKey(key);
        if (node && $isHeadingNode(node)) {
          node.selectStart();
        }
      });
    },
    [editor]
  );

  const handleChangeHeadingLevel = useCallback(
    (key: string, currentLevel: number, delta: -1 | 1) => {
      const nextTag = computeHeadingLevelChange(currentLevel, delta);
      editor.update(() => {
        const node = $getNodeByKey(key);
        if (!node || !$isHeadingNode(node)) return;
        if (node.getTag() === nextTag) return;
        const replacement = $createHeadingNode(nextTag);
        const children = node.getChildren();
        for (const child of children) {
          replacement.append(child);
        }
        node.replace(replacement);
      });
    },
    [editor]
  );

  const handleReorderSection = useCallback(
    (sourceKey: string, targetKey: string, position: 'before' | 'after') => {
      editor.update(() => {
        const rootChildren = $getRoot().getChildren();
        const descriptors: OutlineBlockDescriptor[] = rootChildren.map((node) => ({
          key: node.getKey(),
          headingLevel: $isHeadingNode(node) ? headingTagToLevel(node.getTag()) : null,
        }));

        const plan = computeReorderedSectionPlan(descriptors, sourceKey, targetKey, position);
        if (!plan) return;

        const anchorNode = $getNodeByKey(plan.anchorKey);
        if (!anchorNode) return;

        const nodesToMove: LexicalNode[] = plan.sliceKeys
          .map((k) => $getNodeByKey(k))
          .filter((n): n is LexicalNode => Boolean(n));

        if (nodesToMove.length === 0) return;

        if (plan.insertPosition === 'before') {
          for (const node of nodesToMove) {
            anchorNode.insertBefore(node);
          }
        } else {
          let cursor: LexicalNode = anchorNode;
          for (const node of nodesToMove) {
            cursor.insertAfter(node);
            cursor = node;
          }
        }
      });
    },
    [editor]
  );

  const filteredHeadings = useMemo(() => {
    const q = filterQuery.trim().toLowerCase();
    if (!q) return headings;
    return headings.filter((h) => h.text.toLowerCase().includes(q));
  }, [filterQuery, headings]);

  if (!isOpen) return null;

  return (
    <aside
      id="lexical-document-outline-panel"
      aria-label="문서 목차 네비게이션"
      className="w-56 shrink-0 h-full border-r border-[var(--border-hairline)] bg-[var(--bg-surface)] flex flex-col select-none print:hidden"
    >
      {/* Header */}
      <div className="h-9 px-3 border-b border-[var(--border-hairline)] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-main)]">
          <ListTree className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
          <span>문서 목차</span>
          <span className="text-[10px] font-mono text-[var(--text-tertiary)]">
            {headings.length}
          </span>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="w-5 h-5 rounded flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.06] transition cursor-pointer"
            title="목차 닫기"
            aria-label="목차 닫기"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Quick Filter */}
      {headings.length > 0 && (
        <div className="px-2.5 py-2 border-b border-[var(--border-hairline)] shrink-0">
          <div className="flex items-center gap-1.5 px-2 h-7 rounded-md bg-[var(--bg-main)] border border-[var(--border-color)] focus-within:border-[var(--accent-primary)]/60">
            <Search className="w-3 h-3 text-[var(--text-tertiary)] shrink-0" />
            <input
              type="text"
              value={filterQuery}
              onChange={(e) => setFilterQuery(e.target.value)}
              placeholder="목차 검색..."
              className="w-full bg-transparent text-[11px] text-[var(--text-main)] placeholder:text-[var(--text-tertiary)] focus:outline-none"
            />
          </div>
        </div>
      )}

      {/* Outline List */}
      <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-1.5 space-y-0.5">
        {filteredHeadings.length === 0 ? (
          <div className="px-2.5 py-6 text-center text-[11px] text-[var(--text-tertiary)] leading-relaxed">
            {headings.length === 0
              ? '제목(H1~H3)을 추가하면 문서 목차가 자동으로 표시됩니다.'
              : '일치하는 목차가 없습니다.'}
          </div>
        ) : (
          filteredHeadings.map((item) => {
            const isActive = activeKey === item.key;
            const indentPx = Math.min(3, Math.max(0, item.level - 1)) * 12;
            const isDropBefore =
              dropIndicator?.targetKey === item.key && dropIndicator.position === 'before';
            const isDropAfter =
              dropIndicator?.targetKey === item.key && dropIndicator.position === 'after';

            return (
              <div
                key={item.key}
                data-outline-item-key={item.key}
                draggable
                onDragStart={(e) => {
                  setDraggingKey(item.key);
                  e.dataTransfer.effectAllowed = 'move';
                  try {
                    e.dataTransfer.setData('text/plain', item.key);
                  } catch {}
                }}
                onDragOver={(e) => {
                  if (!draggingKey || draggingKey === item.key) return;
                  e.preventDefault();
                  const rect = e.currentTarget.getBoundingClientRect();
                  const pos = e.clientY < rect.top + rect.height / 2 ? 'before' : 'after';
                  setDropIndicator({ targetKey: item.key, position: pos });
                }}
                onDragLeave={() => {
                  if (dropIndicator?.targetKey === item.key) {
                    setDropIndicator(null);
                  }
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (draggingKey && draggingKey !== item.key && dropIndicator) {
                    handleReorderSection(draggingKey, item.key, dropIndicator.position);
                  }
                  setDraggingKey(null);
                  setDropIndicator(null);
                }}
                onDragEnd={() => {
                  setDraggingKey(null);
                  setDropIndicator(null);
                }}
                style={{ paddingLeft: `${6 + indentPx}px` }}
                className={`group relative flex items-center gap-1 pr-1 py-1 rounded-md text-xs transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[var(--accent-primary)]/15 text-[var(--text-main)] font-medium'
                    : 'text-[var(--text-secondary)] hover:bg-white/[0.04] hover:text-[var(--text-main)]'
                } ${draggingKey === item.key ? 'opacity-45' : ''} ${
                  isDropBefore ? 'border-t-2 border-[var(--accent-primary)]' : ''
                } ${isDropAfter ? 'border-b-2 border-[var(--accent-primary)]' : ''}`}
                onClick={() => handleJumpToHeading(item.key)}
              >
                <GripVertical
                  className="w-3 h-3 text-[var(--text-tertiary)]/50 group-hover:text-[var(--text-muted)] shrink-0 cursor-grab active:cursor-grabbing"
                />
                <span className="flex-1 min-w-0 truncate text-[11.5px] leading-snug">
                  {item.text}
                </span>

                {/* Promote / Demote Level Icon Buttons */}
                <div
                  className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    disabled={item.level <= 1}
                    onClick={() => handleChangeHeadingLevel(item.key, item.level, -1)}
                    className="w-4 h-4 rounded flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.08] disabled:opacity-25 cursor-pointer"
                    title="수준 올리기"
                    aria-label="수준 올리기"
                  >
                    <ChevronLeft className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    disabled={item.level >= 6}
                    onClick={() => handleChangeHeadingLevel(item.key, item.level, 1)}
                    className="w-4 h-4 rounded flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.08] disabled:opacity-25 cursor-pointer"
                    title="수준 내리기"
                    aria-label="수준 내리기"
                  >
                    <ChevronRight className="w-3 h-3" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
};
