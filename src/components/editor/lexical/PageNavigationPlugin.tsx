import React, { useEffect, useRef } from 'react';
import { SELECTION_CHANGE_COMMAND, COMMAND_PRIORITY_LOW } from 'lexical';
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';

export interface PageNavigationPluginProps {
  scrollContainer: HTMLElement | null;
  typewriterScroll: boolean;
}

export const PageNavigationPlugin: React.FC<PageNavigationPluginProps> = ({
  scrollContainer,
  typewriterScroll,
}) => {
  const [editor] = useLexicalComposerContext();
  const isSpaceHeldRef = useRef(false);
  const panStateRef = useRef<{
    startX: number;
    startY: number;
    originScrollLeft: number;
    originScrollTop: number;
  } | null>(null);

  // Hand-Tool Drag Panning (Space + Left-Drag or Middle-Mouse Drag)
  useEffect(() => {
    if (!scrollContainer) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !e.repeat) {
        const active = document.activeElement as HTMLElement | null;
        const isTyping =
          active &&
          (active.tagName === 'INPUT' ||
            active.tagName === 'TEXTAREA' ||
            active.isContentEditable);
        if (!isTyping) {
          isSpaceHeldRef.current = true;
          scrollContainer.style.cursor = 'grab';
        }
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        isSpaceHeldRef.current = false;
        if (!panStateRef.current) {
          scrollContainer.style.cursor = '';
        }
      }
    };

    const handleMouseDown = (e: MouseEvent) => {
      const isMiddleBtn = e.button === 1;
      const isSpacePan = e.button === 0 && isSpaceHeldRef.current;
      if (!isMiddleBtn && !isSpacePan) return;

      e.preventDefault();
      panStateRef.current = {
        startX: e.clientX,
        startY: e.clientY,
        originScrollLeft: scrollContainer.scrollLeft,
        originScrollTop: scrollContainer.scrollTop,
      };
      scrollContainer.style.cursor = 'grabbing';
    };

    const handleMouseMove = (e: MouseEvent) => {
      const pan = panStateRef.current;
      if (!pan) return;
      const dx = e.clientX - pan.startX;
      const dy = e.clientY - pan.startY;
      scrollContainer.scrollLeft = pan.originScrollLeft - dx;
      scrollContainer.scrollTop = pan.originScrollTop - dy;
    };

    const handleMouseUp = () => {
      if (!panStateRef.current) return;
      panStateRef.current = null;
      scrollContainer.style.cursor = isSpaceHeldRef.current ? 'grab' : '';
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    scrollContainer.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      scrollContainer.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
      scrollContainer.style.cursor = '';
    };
  }, [scrollContainer]);

  // Typewriter Scroll Mode: keeps active cursor line vertically centered
  useEffect(() => {
    if (!typewriterScroll || !scrollContainer) return;

    const centerActiveCaret = () => {
      const domSel = window.getSelection();
      if (!domSel || domSel.rangeCount === 0) return;
      const rect = domSel.getRangeAt(0).getBoundingClientRect();
      if (rect.height === 0 && rect.top === 0) return;

      const containerRect = scrollContainer.getBoundingClientRect();
      const targetCenterY = containerRect.top + containerRect.height * 0.45;
      const delta = rect.top - targetCenterY;
      if (Math.abs(delta) > 28) {
        scrollContainer.scrollBy({ top: delta, behavior: 'smooth' });
      }
    };

    return editor.registerCommand(
      SELECTION_CHANGE_COMMAND,
      () => {
        centerActiveCaret();
        return false;
      },
      COMMAND_PRIORITY_LOW
    );
  }, [editor, scrollContainer, typewriterScroll]);

  return null;
};
