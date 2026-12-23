import React, { useEffect, useRef, useState, useCallback } from 'react';
import { $getRoot } from 'lexical';
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { $isHeadingNode, $isQuoteNode } from '@lexical/rich-text';
import { $isListNode } from '@lexical/list';
import { $isCodeNode } from '@lexical/code';
import { $isTableNode } from '@lexical/table';
import { $isImageNode } from './nodes/ImageNode';
import { $isDiagramNode } from './nodes/DiagramNode';
import { $isChartNode } from './nodes/ChartNode';
import { $isCalloutNode } from './nodes/CalloutNode';
import { $isEquationNode } from './nodes/EquationNode';
import { $isPageBreakNode } from './nodes/PageBreakNode';

export type MinimapBlockKind =
  | 'h1'
  | 'h2'
  | 'h3'
  | 'paragraph'
  | 'list'
  | 'quote'
  | 'code'
  | 'table'
  | 'image'
  | 'diagram'
  | 'chart'
  | 'callout'
  | 'equation'
  | 'pagebreak';

export interface MinimapBlockEntry {
  kind: MinimapBlockKind;
  lineCount: number;
  widthRatio: number;
}

export interface MinimapViewportMetrics {
  sliderTopPx: number;
  sliderHeightPx: number;
}

export function computeMinimapViewportMetrics(params: {
  scrollTop: number;
  scrollHeight: number;
  clientHeight: number;
  railHeight: number;
}): MinimapViewportMetrics {
  const { scrollTop, scrollHeight, clientHeight, railHeight } = params;
  if (railHeight <= 0 || scrollHeight <= 0) {
    return { sliderTopPx: 0, sliderHeightPx: Math.max(24, railHeight) };
  }
  const visibleRatio = Math.min(1, Math.max(0.06, clientHeight / scrollHeight));
  const sliderHeightPx = Math.max(24, Math.round(railHeight * visibleRatio));
  const maxScroll = Math.max(1, scrollHeight - clientHeight);
  const scrollProgress = Math.min(1, Math.max(0, scrollTop / maxScroll));
  const maxSliderTop = Math.max(0, railHeight - sliderHeightPx);
  const sliderTopPx = Math.round(scrollProgress * maxSliderTop);
  return { sliderTopPx, sliderHeightPx };
}

export function computeScrollTopFromMinimapY(params: {
  pointerOffsetY: number;
  railHeight: number;
  sliderHeightPx: number;
  scrollHeight: number;
  clientHeight: number;
}): number {
  const { pointerOffsetY, railHeight, sliderHeightPx, scrollHeight, clientHeight } = params;
  const maxScroll = Math.max(0, scrollHeight - clientHeight);
  if (maxScroll <= 0 || railHeight <= 0) return 0;
  const maxSliderTop = Math.max(1, railHeight - sliderHeightPx);
  const centeredTop = Math.min(maxSliderTop, Math.max(0, pointerOffsetY - sliderHeightPx / 2));
  return Math.round((centeredTop / maxSliderTop) * maxScroll);
}

export interface DocumentMinimapPluginProps {
  isOpen: boolean;
  scrollContainer: HTMLElement | null;
}

export const DocumentMinimapPlugin: React.FC<DocumentMinimapPluginProps> = ({
  isOpen,
  scrollContainer,
}) => {
  const [editor] = useLexicalComposerContext();
  const railRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [blocks, setBlocks] = useState<MinimapBlockEntry[]>([]);
  const [metrics, setMetrics] = useState<MinimapViewportMetrics>({
    sliderTopPx: 0,
    sliderHeightPx: 48,
  });
  const isDraggingRef = useRef(false);

  const extractBlocks = useCallback(() => {
    editor.getEditorState().read(() => {
      const children = $getRoot().getChildren();
      const next: MinimapBlockEntry[] = children.map((node) => {
        if ($isHeadingNode(node)) {
          const tag = node.getTag();
          const kind: MinimapBlockKind = tag === 'h1' ? 'h1' : tag === 'h2' ? 'h2' : 'h3';
          const len = node.getTextContent().trim().length;
          return { kind, lineCount: 1, widthRatio: Math.min(0.95, Math.max(0.28, len / 32)) };
        }
        if ($isTableNode(node)) {
          return { kind: 'table', lineCount: 4, widthRatio: 0.92 };
        }
        if ($isChartNode(node)) {
          return { kind: 'chart', lineCount: 5, widthRatio: 0.9 };
        }
        if ($isDiagramNode(node)) {
          return { kind: 'diagram', lineCount: 5, widthRatio: 0.9 };
        }
        if ($isImageNode(node)) {
          return { kind: 'image', lineCount: 5, widthRatio: 0.78 };
        }
        if ($isCodeNode(node)) {
          const lines = Math.max(2, Math.min(8, node.getTextContent().split('\n').length));
          return { kind: 'code', lineCount: lines, widthRatio: 0.88 };
        }
        if ($isCalloutNode(node)) {
          return { kind: 'callout', lineCount: 3, widthRatio: 0.9 };
        }
        if ($isEquationNode(node)) {
          return { kind: 'equation', lineCount: 2, widthRatio: 0.65 };
        }
        if ($isPageBreakNode(node)) {
          return { kind: 'pagebreak', lineCount: 1, widthRatio: 1 };
        }
        if ($isListNode(node)) {
          const lines = Math.max(2, Math.min(6, node.getTextContent().split('\n').length));
          return { kind: 'list', lineCount: lines, widthRatio: 0.72 };
        }
        if ($isQuoteNode(node)) {
          return { kind: 'quote', lineCount: 2, widthRatio: 0.78 };
        }
        const text = node.getTextContent().trim();
        const estimatedLines = Math.max(1, Math.min(5, Math.ceil(text.length / 65)));
        return {
          kind: 'paragraph',
          lineCount: estimatedLines,
          widthRatio: text.length === 0 ? 0.12 : Math.min(0.92, Math.max(0.25, text.length / 75)),
        };
      });
      setBlocks(next);
    });
  }, [editor]);

  useEffect(() => {
    if (!isOpen) return;
    extractBlocks();
    return editor.registerUpdateListener(() => {
      extractBlocks();
    });
  }, [editor, extractBlocks, isOpen]);

  const syncViewportMetrics = useCallback(() => {
    if (!scrollContainer || !railRef.current) return;
    const railHeight = railRef.current.clientHeight;
    setMetrics(
      computeMinimapViewportMetrics({
        scrollTop: scrollContainer.scrollTop,
        scrollHeight: scrollContainer.scrollHeight,
        clientHeight: scrollContainer.clientHeight,
        railHeight,
      })
    );
  }, [scrollContainer]);

  useEffect(() => {
    if (!isOpen || !scrollContainer) return;
    syncViewportMetrics();
    scrollContainer.addEventListener('scroll', syncViewportMetrics, { passive: true });
    const ro = new ResizeObserver(syncViewportMetrics);
    ro.observe(scrollContainer);
    if (railRef.current) ro.observe(railRef.current);
    return () => {
      scrollContainer.removeEventListener('scroll', syncViewportMetrics);
      ro.disconnect();
    };
  }, [isOpen, scrollContainer, syncViewportMetrics, blocks.length]);

  // Paint HiDPI miniature document overview onto <canvas>
  useEffect(() => {
    if (!isOpen || !canvasRef.current || !railRef.current) return;
    const canvas = canvasRef.current;
    const width = railRef.current.clientWidth || 88;
    const height = railRef.current.clientHeight || 400;
    const dpr = Math.min(2, window.devicePixelRatio || 1);

    canvas.width = width * dpr;
    canvas.height = height * dpr;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, width, height);

    const padX = 10;
    const drawW = Math.max(20, width - padX * 2);
    let y = 10;

    // Fit all blocks proportionally if document is long
    const totalRawUnits = blocks.reduce((acc, b) => acc + b.lineCount * 5 + 4, 0);
    const scaleY = totalRawUnits > height - 20 ? (height - 20) / totalRawUnits : 1;

    for (const block of blocks) {
      if (y > height - 4) break;
      const bw = Math.max(8, drawW * block.widthRatio);

      if (block.kind === 'h1' || block.kind === 'h2' || block.kind === 'h3') {
        ctx.fillStyle = block.kind === 'h1' ? 'rgba(226, 232, 240, 0.85)' : 'rgba(147, 197, 253, 0.68)';
        const h = Math.max(2, (block.kind === 'h1' ? 4 : 3) * scaleY);
        ctx.fillRect(padX, y, bw, h);
        y += (block.lineCount * 5 + 4) * scaleY;
      } else if (block.kind === 'pagebreak') {
        ctx.strokeStyle = 'rgba(99, 102, 241, 0.55)';
        ctx.setLineDash([2, 2]);
        ctx.beginPath();
        ctx.moveTo(padX, y + 2);
        ctx.lineTo(padX + drawW, y + 2);
        ctx.stroke();
        ctx.setLineDash([]);
        y += 6 * scaleY;
      } else if (
        block.kind === 'table' ||
        block.kind === 'chart' ||
        block.kind === 'diagram' ||
        block.kind === 'image' ||
        block.kind === 'code' ||
        block.kind === 'callout' ||
        block.kind === 'equation'
      ) {
        const colorMap: Record<string, string> = {
          table: 'rgba(56, 189, 248, 0.28)',
          chart: 'rgba(99, 102, 241, 0.36)',
          diagram: 'rgba(52, 211, 153, 0.32)',
          image: 'rgba(167, 139, 250, 0.32)',
          code: 'rgba(251, 191, 36, 0.28)',
          callout: 'rgba(56, 189, 248, 0.24)',
          equation: 'rgba(251, 113, 133, 0.3)',
        };
        const boxH = Math.max(4, block.lineCount * 4.2 * scaleY);
        ctx.fillStyle = colorMap[block.kind] || 'rgba(148, 163, 184, 0.22)';
        ctx.fillRect(padX, y, bw, boxH);
        y += (block.lineCount * 5 + 4) * scaleY;
      } else {
        ctx.fillStyle =
          block.kind === 'quote'
            ? 'rgba(148, 163, 184, 0.42)'
            : 'rgba(148, 163, 184, 0.28)';
        for (let i = 0; i < block.lineCount; i++) {
          const lineW = i === block.lineCount - 1 ? bw * 0.72 : bw;
          const lh = Math.max(1.5, 2.2 * scaleY);
          ctx.fillRect(block.kind === 'list' ? padX + 4 : padX, y + i * 4.5 * scaleY, lineW, lh);
        }
        y += (block.lineCount * 5 + 4) * scaleY;
      }
    }
  }, [blocks, isOpen, metrics.sliderHeightPx]);

  const scrollToPointerY = useCallback(
    (clientY: number) => {
      if (!scrollContainer || !railRef.current) return;
      const railRect = railRef.current.getBoundingClientRect();
      const pointerOffsetY = clientY - railRect.top;
      const targetScrollTop = computeScrollTopFromMinimapY({
        pointerOffsetY,
        railHeight: railRect.height,
        sliderHeightPx: metrics.sliderHeightPx,
        scrollHeight: scrollContainer.scrollHeight,
        clientHeight: scrollContainer.clientHeight,
      });
      scrollContainer.scrollTop = targetScrollTop;
    },
    [metrics.sliderHeightPx, scrollContainer]
  );

  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      if (!isDraggingRef.current) return;
      scrollToPointerY(e.clientY);
    };
    const handlePointerUp = () => {
      isDraggingRef.current = false;
    };
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, [scrollToPointerY]);

  if (!isOpen) return null;

  return (
    <div
      ref={railRef}
      id="lexical-document-minimap"
      aria-label="문서 미니맵"
      onPointerDown={(e) => {
        e.preventDefault();
        isDraggingRef.current = true;
        scrollToPointerY(e.clientY);
      }}
      className="relative w-24 shrink-0 h-full border-l border-[var(--border-hairline)] bg-[var(--bg-surface)]/75 select-none cursor-pointer overflow-hidden print:hidden"
    >
      <canvas ref={canvasRef} className="block w-full h-full pointer-events-none" />

      {/* Translucent Draggable Viewport Slider */}
      <div
        id="lexical-minimap-viewport-slider"
        style={{
          top: `${metrics.sliderTopPx}px`,
          height: `${metrics.sliderHeightPx}px`,
        }}
        className="absolute left-0 right-0 bg-white/[0.11] hover:bg-white/[0.17] border-y border-white/[0.18] transition-colors pointer-events-none"
      />
    </div>
  );
};
