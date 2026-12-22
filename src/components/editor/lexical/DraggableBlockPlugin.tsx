import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
  $getNearestNodeFromDOMNode,
  $getNodeByKey,
  $createParagraphNode,
  type NodeKey,
} from 'lexical';
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { GripVertical, Plus } from 'lucide-react';

export interface DraggableBlockPluginProps {
  anchorElem: HTMLElement | null;
  enabled: boolean;
}

export const DraggableBlockPlugin: React.FC<DraggableBlockPluginProps> = ({
  anchorElem,
  enabled,
}) => {
  const [editor] = useLexicalComposerContext();
  const [hoveredBlock, setHoveredBlock] = useState<{
    key: NodeKey;
    top: number;
    left: number;
  } | null>(null);
  const [dropLineTop, setDropLineTop] = useState<number | null>(null);
  const draggingKeyRef = useRef<NodeKey | null>(null);
  const dropTargetRef = useRef<{ key: NodeKey; position: 'before' | 'after' } | null>(null);

  const findTopLevelDomBlock = useCallback(
    (clientY: number): { dom: HTMLElement; key: NodeKey } | null => {
      const rootEl = editor.getRootElement();
      if (!rootEl) return null;

      const children = Array.from(rootEl.children) as HTMLElement[];
      for (const child of children) {
        const rect = child.getBoundingClientRect();
        if (clientY >= rect.top - 6 && clientY <= rect.bottom + 6) {
          let matchedKey: NodeKey | null = null;
          editor.getEditorState().read(() => {
            const node = $getNearestNodeFromDOMNode(child);
            const top = node ? node.getTopLevelElement() : null;
            if (top) {
              matchedKey = top.getKey();
            }
          });
          if (matchedKey) {
            return { dom: child, key: matchedKey };
          }
        }
      }
      return null;
    },
    [editor]
  );

  useEffect(() => {
    if (!enabled || !anchorElem) {
      setHoveredBlock(null);
      setDropLineTop(null);
      return;
    }

    const handleMouseMove = (e: MouseEvent) => {
      if (draggingKeyRef.current) return;
      const target = e.target as HTMLElement | null;
      if (target && target.closest('#lexical-draggable-block-handle')) {
        return;
      }

      const found = findTopLevelDomBlock(e.clientY);
      if (!found) {
        return;
      }

      const anchorRect = anchorElem.getBoundingClientRect();
      const blockRect = found.dom.getBoundingClientRect();
      const top = blockRect.top - anchorRect.top + anchorElem.scrollTop + 2;
      const left = Math.max(4, blockRect.left - anchorRect.left - 36);
      setHoveredBlock({ key: found.key, top, left });
    };

    const handleMouseLeave = (e: MouseEvent) => {
      if (draggingKeyRef.current) return;
      const related = e.relatedTarget as HTMLElement | null;
      if (related && related.closest('#lexical-draggable-block-handle')) return;
      setHoveredBlock(null);
    };

    const handleDragOver = (e: DragEvent) => {
      if (!draggingKeyRef.current) return;
      e.preventDefault();
      const found = findTopLevelDomBlock(e.clientY);
      if (!found || found.key === draggingKeyRef.current) {
        setDropLineTop(null);
        dropTargetRef.current = null;
        return;
      }

      const anchorRect = anchorElem.getBoundingClientRect();
      const rect = found.dom.getBoundingClientRect();
      const isBefore = e.clientY < rect.top + rect.height / 2;
      const lineTop = (isBefore ? rect.top : rect.bottom) - anchorRect.top + anchorElem.scrollTop;
      setDropLineTop(lineTop);
      dropTargetRef.current = { key: found.key, position: isBefore ? 'before' : 'after' };
    };

    const handleDrop = (e: DragEvent) => {
      const sourceKey = draggingKeyRef.current;
      const target = dropTargetRef.current;
      draggingKeyRef.current = null;
      dropTargetRef.current = null;
      setDropLineTop(null);

      if (!sourceKey || !target || sourceKey === target.key) return;
      e.preventDefault();

      editor.update(() => {
        const sourceNode = $getNodeByKey(sourceKey);
        const targetNode = $getNodeByKey(target.key);
        if (!sourceNode || !targetNode) return;
        if (target.position === 'before') {
          targetNode.insertBefore(sourceNode);
        } else {
          targetNode.insertAfter(sourceNode);
        }
      });
    };

    anchorElem.addEventListener('mousemove', handleMouseMove);
    anchorElem.addEventListener('mouseleave', handleMouseLeave);
    anchorElem.addEventListener('dragover', handleDragOver);
    anchorElem.addEventListener('drop', handleDrop);

    return () => {
      anchorElem.removeEventListener('mousemove', handleMouseMove);
      anchorElem.removeEventListener('mouseleave', handleMouseLeave);
      anchorElem.removeEventListener('dragover', handleDragOver);
      anchorElem.removeEventListener('drop', handleDrop);
    };
  }, [anchorElem, editor, enabled, findTopLevelDomBlock]);

  const handleInsertParagraphBelow = useCallback(() => {
    if (!hoveredBlock) return;
    editor.update(() => {
      const node = $getNodeByKey(hoveredBlock.key);
      if (!node) return;
      const p = $createParagraphNode();
      node.insertAfter(p);
      p.selectStart();
    });
  }, [editor, hoveredBlock]);

  if (!enabled || !anchorElem) return null;

  return (
    <>
      {hoveredBlock && (
        <div
          id="lexical-draggable-block-handle"
          style={{
            top: `${hoveredBlock.top}px`,
            left: `${hoveredBlock.left}px`,
          }}
          className="absolute z-20 flex items-center gap-0.5 select-none print:hidden"
        >
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={handleInsertParagraphBelow}
            className="w-4 h-5 rounded flex items-center justify-center text-[var(--text-tertiary)] hover:text-[var(--text-main)] hover:bg-white/[0.06] transition cursor-pointer"
            title="아래에 새 블록 추가"
            aria-label="아래에 새 블록 추가"
          >
            <Plus className="w-3 h-3" />
          </button>
          <div
            draggable
            onDragStart={(e) => {
              draggingKeyRef.current = hoveredBlock.key;
              e.dataTransfer.effectAllowed = 'move';
              try {
                e.dataTransfer.setData('text/plain', hoveredBlock.key);
              } catch {}
            }}
            onDragEnd={() => {
              draggingKeyRef.current = null;
              dropTargetRef.current = null;
              setDropLineTop(null);
            }}
            className="w-4 h-5 rounded flex items-center justify-center text-[var(--text-tertiary)] hover:text-[var(--text-main)] hover:bg-white/[0.06] transition cursor-grab active:cursor-grabbing"
            title="드래그하여 블록 순서 변경"
            aria-label="드래그하여 블록 순서 변경"
          >
            <GripVertical className="w-3 h-3" />
          </div>
        </div>
      )}

      {dropLineTop !== null && (
        <div
          id="lexical-draggable-drop-indicator"
          style={{ top: `${dropLineTop}px` }}
          className="pointer-events-none absolute left-6 right-6 h-0.5 bg-[var(--accent-primary)] rounded-full z-30 shadow-[0_0_8px_rgba(99,102,241,0.7)]"
        />
      )}
    </>
  );
};
