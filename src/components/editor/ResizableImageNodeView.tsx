import React, { useState, useRef, useCallback, useEffect } from 'react';
import { NodeViewWrapper } from '@tiptap/react';
import { AlignLeft, AlignCenter, AlignRight, Trash2 } from 'lucide-react';
import { sanitizeUrl } from '../../utils/securitySanitizer';

export type ImageAlignment = 'left' | 'center' | 'right';
export const IMAGE_WIDTH_PRESETS = ['25%', '50%', '75%', '100%'] as const;
export const IMAGE_MIN_WIDTH_PX = 120;

export function normalizeImageAlign(raw: unknown): ImageAlignment {
  if (raw === 'center' || raw === 'right' || raw === 'left') {
    return raw;
  }
  return 'left';
}

export function normalizeImageWidth(raw: unknown): string | null {
  if (raw === null || raw === undefined || raw === '' || raw === 'auto') {
    return null;
  }
  const str = String(raw).trim().toLowerCase();
  if (!str || str === 'auto') return null;

  const pctMatch = str.match(/^(\d+(?:\.\d+)?)%$/);
  if (pctMatch) {
    const pct = Math.max(10, Math.min(100, Math.round(Number(pctMatch[1]))));
    return `${pct}%`;
  }

  const pxMatch = str.match(/^(\d+(?:\.\d+)?)(?:px)?$/);
  if (pxMatch) {
    const px = Math.max(IMAGE_MIN_WIDTH_PX, Math.round(Number(pxMatch[1])));
    return `${px}px`;
  }

  return null;
}

export const ResizableImageNodeView: React.FC<any> = ({
  node,
  updateAttributes,
  deleteNode,
  selected,
  editor,
  getPos,
}) => {
  const safeSrc = sanitizeUrl(String(node?.attrs?.src || ''));
  const alt = String(node?.attrs?.alt || '');
  const title = node?.attrs?.title ? String(node.attrs.title) : undefined;
  const widthAttr = normalizeImageWidth(node?.attrs?.width);
  const align = normalizeImageAlign(node?.attrs?.align);

  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [dragWidthPx, setDragWidthPx] = useState<number | null>(null);
  const [dragPercentLabel, setDragPercentLabel] = useState<string | null>(null);

  const dragStateRef = useRef<{
    side: 'left' | 'right';
    startClientX: number;
    startWidthPx: number;
    containerWidthPx: number;
    align: ImageAlignment;
    latestWidthCss: string | null;
  } | null>(null);

  const handleSelectNode = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      if (editor && typeof getPos === 'function') {
        const pos = getPos();
        if (typeof pos === 'number') {
          editor.chain().focus().setNodeSelection(pos).run();
        }
      }
    },
    [editor, getPos]
  );

  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      const drag = dragStateRef.current;
      if (!drag) return;

      const dx = e.clientX - drag.startClientX;
      let delta = drag.side === 'right' ? dx : -dx;
      if (drag.align === 'center') {
        delta *= 2;
      }

      const maxPx = Math.max(IMAGE_MIN_WIDTH_PX, drag.containerWidthPx);
      const nextPx = Math.max(IMAGE_MIN_WIDTH_PX, Math.min(maxPx, Math.round(drag.startWidthPx + delta)));

      setDragWidthPx(nextPx);
      if (nextPx >= maxPx - 4) {
        drag.latestWidthCss = '100%';
        setDragPercentLabel('100%');
      } else {
        drag.latestWidthCss = `${nextPx}px`;
        setDragPercentLabel(`${nextPx}px`);
      }
    };

    const handlePointerUp = () => {
      const drag = dragStateRef.current;
      if (!drag) return;
      const finalWidth = drag.latestWidthCss;
      dragStateRef.current = null;
      setIsDragging(false);
      setDragWidthPx(null);
      setDragPercentLabel(null);
      if (finalWidth) {
        updateAttributes({ width: finalWidth });
      }
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [updateAttributes]);

  const startResize = useCallback(
    (side: 'left' | 'right', e: React.PointerEvent) => {
      e.preventDefault();
      e.stopPropagation();

      const frameRect = frameRef.current?.getBoundingClientRect();
      const wrapperRect = wrapperRef.current?.getBoundingClientRect();
      const containerWidthPx = Math.max(
        IMAGE_MIN_WIDTH_PX,
        Math.round(wrapperRect?.width || frameRect?.width || 720)
      );
      const startWidthPx = Math.max(
        IMAGE_MIN_WIDTH_PX,
        Math.round(frameRect?.width || 320)
      );

      dragStateRef.current = {
        side,
        startClientX: e.clientX,
        startWidthPx,
        containerWidthPx,
        align,
        latestWidthCss: `${startWidthPx}px`,
      };
      setIsDragging(true);
      setDragWidthPx(startWidthPx);
      setDragPercentLabel(`${startWidthPx}px`);
    },
    [align]
  );

  const alignWrapperClass =
    align === 'center'
      ? 'justify-center'
      : align === 'right'
      ? 'justify-end'
      : 'justify-start';

  const microBarAlignClass =
    align === 'center'
      ? 'left-1/2 -translate-x-1/2'
      : align === 'right'
      ? 'right-0'
      : 'left-0';

  const activeWidthCss = dragWidthPx !== null ? `${dragWidthPx}px` : widthAttr;

  const frameStyle: React.CSSProperties = activeWidthCss
    ? {
        width: activeWidthCss,
        minWidth: `${IMAGE_MIN_WIDTH_PX}px`,
        maxWidth: '100%',
      }
    : {
        maxWidth: '100%',
      };

  const showSelectionControls = Boolean(selected || isDragging);

  if (!safeSrc) {
    return null;
  }

  return (
    <NodeViewWrapper
      ref={wrapperRef}
      data-resizable-image="true"
      data-align={align}
      className={`vibe-resizable-image-wrapper my-3 flex w-full ${alignWrapperClass}`}
    >
      <div
        ref={frameRef}
        style={frameStyle}
        onMouseDown={handleSelectNode}
        onClick={handleSelectNode}
        className={`relative inline-block group rounded-lg transition-shadow ${
          showSelectionControls
            ? 'ring-1 ring-[var(--accent-primary)]/60'
            : 'hover:ring-1 hover:ring-white/[0.15]'
        }`}
      >
        {/* Compact Floating Micro-Bar above Selected Image/SVG */}
        {showSelectionControls && (
          <div
            id="resizable-image-micro-bar"
            contentEditable={false}
            onMouseDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
            onClick={(e) => e.stopPropagation()}
            className={`absolute bottom-full mb-2 ${microBarAlignClass} z-30 bg-[var(--bg-elevated)]/95 backdrop-blur-xl border border-white/[0.08] rounded-lg px-1.5 py-1 shadow-[0_12px_28px_-8px_rgba(0,0,0,0.85)] flex items-center gap-0.5 whitespace-nowrap select-none text-[11px]`}
          >
            {/* Alignment: 좌측 / 가운데 / 우측 */}
            <button
              type="button"
              onClick={() => updateAttributes({ align: 'left' })}
              title="좌측 정렬"
              aria-label="좌측"
              className={`h-6 px-1.5 rounded-md flex items-center gap-1 transition cursor-pointer ${
                align === 'left'
                  ? 'bg-white/[0.1] text-[var(--accent-primary)] font-medium'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-main)] hover:bg-white/[0.05]'
              }`}
            >
              <AlignLeft className="w-3 h-3" />
              <span>좌측</span>
            </button>
            <button
              type="button"
              onClick={() => updateAttributes({ align: 'center' })}
              title="가운데 정렬"
              aria-label="가운데"
              className={`h-6 px-1.5 rounded-md flex items-center gap-1 transition cursor-pointer ${
                align === 'center'
                  ? 'bg-white/[0.1] text-[var(--accent-primary)] font-medium'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-main)] hover:bg-white/[0.05]'
              }`}
            >
              <AlignCenter className="w-3 h-3" />
              <span>가운데</span>
            </button>
            <button
              type="button"
              onClick={() => updateAttributes({ align: 'right' })}
              title="우측 정렬"
              aria-label="우측"
              className={`h-6 px-1.5 rounded-md flex items-center gap-1 transition cursor-pointer ${
                align === 'right'
                  ? 'bg-white/[0.1] text-[var(--accent-primary)] font-medium'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-main)] hover:bg-white/[0.05]'
              }`}
            >
              <AlignRight className="w-3 h-3" />
              <span>우측</span>
            </button>

            <div className="w-px h-3.5 bg-white/[0.08] mx-0.5 shrink-0" />

            {/* Preset Widths: 25% / 50% / 75% / 100% */}
            {IMAGE_WIDTH_PRESETS.map((preset) => {
              const isActive = widthAttr === preset;
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => updateAttributes({ width: preset })}
                  title={`너비 ${preset}`}
                  aria-label={`너비 ${preset}`}
                  className={`h-6 px-1.5 rounded-md font-mono tabular-nums text-[10.5px] transition cursor-pointer ${
                    isActive
                      ? 'bg-white/[0.1] text-[var(--accent-primary)] font-semibold'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-main)] hover:bg-white/[0.05]'
                  }`}
                >
                  {preset}
                </button>
              );
            })}

            <div className="w-px h-3.5 bg-white/[0.08] mx-0.5 shrink-0" />

            {/* Delete */}
            <button
              type="button"
              onClick={() => deleteNode?.()}
              title="삭제"
              aria-label="삭제"
              className="h-6 w-6 rounded-md flex items-center justify-center text-[var(--text-secondary)] hover:text-rose-400 hover:bg-rose-500/10 transition cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Left Edge Resize Handle */}
        {showSelectionControls && (
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="왼쪽 크기 조절"
            contentEditable={false}
            onMouseDown={(e) => e.stopPropagation()}
            onPointerDown={(e) => startResize('left', e)}
            className="absolute -left-2 top-1/2 -translate-y-1/2 z-20 w-4 h-12 flex items-center justify-center cursor-ew-resize select-none"
          >
            <span className="w-1.5 h-8 rounded-full bg-white border border-[var(--accent-primary)] shadow-sm" />
          </div>
        )}

        {/* Right Edge Resize Handle */}
        {showSelectionControls && (
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="오른쪽 크기 조절"
            contentEditable={false}
            onMouseDown={(e) => e.stopPropagation()}
            onPointerDown={(e) => startResize('right', e)}
            className="absolute -right-2 top-1/2 -translate-y-1/2 z-20 w-4 h-12 flex items-center justify-center cursor-ew-resize select-none"
          >
            <span className="w-1.5 h-8 rounded-full bg-white border border-[var(--accent-primary)] shadow-sm" />
          </div>
        )}

        {/* Live Drag Size Readout */}
        {isDragging && dragPercentLabel && (
          <div
            contentEditable={false}
            className="absolute bottom-2 right-2 z-20 px-1.5 py-0.5 rounded bg-black/75 border border-white/[0.12] text-[10px] font-mono tabular-nums text-[var(--text-main)] pointer-events-none select-none"
          >
            {dragPercentLabel}
          </div>
        )}

        <img
          src={safeSrc}
          alt={alt}
          title={title}
          draggable={false}
          className={`block h-auto max-h-[560px] object-contain rounded-lg border border-white/[0.08] bg-white/[0.02] select-none ${
            activeWidthCss ? 'w-full' : 'max-w-full'
          }`}
        />
      </div>
    </NodeViewWrapper>
  );
};
