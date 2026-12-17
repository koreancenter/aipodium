import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  PenTool,
  Highlighter,
  Eraser,
  Undo2,
  Redo2,
  Trash2,
  Download,
  FileDown,
  X,
  Grid,
  Eye,
  Square,
  Check,
} from 'lucide-react';
import { DOCUMENT_SKY_COLOR } from '../../config/documentColors';
import { useTranslation } from '../../context/LanguageContext';

export interface FreeformDrawingOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  onInsertImageToEditor?: (dataUrl: string) => void;
  onToast: (msg: string, type?: 'info' | 'success' | 'warn' | 'error') => void;
}

export interface StrokePoint {
  x: number;
  y: number;
}

export interface Stroke {
  tool: 'pen' | 'highlighter' | 'eraser';
  color: string;
  size: number;
  points: StrokePoint[];
}

export interface CroppedBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
  offsetX: number;
  offsetY: number;
}

const COLOR_PALETTE = [
  { id: 'sky', value: DOCUMENT_SKY_COLOR },
  { id: 'white', value: '#f8fafc' },
  { id: 'amber', value: '#fbbf24' },
  { id: 'emerald', value: '#34D399' },
  { id: 'rose', value: '#f43f5e' },
  { id: 'violet', value: '#94A3B8' },
] as const;

const SIZE_PRESETS = [
  { id: 'thin', size: 2, dotPx: 4 },
  { id: 'medium', size: 4, dotPx: 7 },
  { id: 'thick', size: 8, dotPx: 11 },
] as const;

/**
 * Computes a tight bounding box across all visible pen and highlighter strokes
 * (accounting for stroke thickness) with uniform padding.
 */
export function computeStrokesBoundingBox(
  strokes: Stroke[],
  padding = 20
): CroppedBounds | null {
  const visibleStrokes = strokes.filter(
    (s): s is Stroke =>
      Boolean(
        s &&
          (s.tool === 'pen' || s.tool === 'highlighter') &&
          s.points &&
          s.points.length > 0
      )
  );

  if (visibleStrokes.length === 0) {
    return null;
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const stroke of visibleStrokes) {
    const lineWidth = stroke.tool === 'highlighter' ? stroke.size * 4 : stroke.size;
    const radius = Math.max(1, lineWidth / 2);

    for (const pt of stroke.points) {
      if (!pt || !Number.isFinite(pt.x) || !Number.isFinite(pt.y)) continue;
      if (pt.x - radius < minX) minX = pt.x - radius;
      if (pt.y - radius < minY) minY = pt.y - radius;
      if (pt.x + radius > maxX) maxX = pt.x + radius;
      if (pt.y + radius > maxY) maxY = pt.y + radius;
    }
  }

  if (!Number.isFinite(minX) || !Number.isFinite(minY)) {
    return null;
  }

  const width = Math.max(1, Math.ceil(maxX - minX + padding * 2));
  const height = Math.max(1, Math.ceil(maxY - minY + padding * 2));

  return {
    minX,
    minY,
    maxX,
    maxY,
    width,
    height,
    offsetX: -minX + padding,
    offsetY: -minY + padding,
  };
}

function replayStrokesToContext(
  ctx: CanvasRenderingContext2D,
  strokes: Stroke[],
  offsetX = 0,
  offsetY = 0
) {
  ctx.save();
  ctx.translate(offsetX, offsetY);

  for (const stroke of strokes) {
    if (!stroke || !stroke.points || stroke.points.length === 0) continue;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (stroke.tool === 'eraser') {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.lineWidth = stroke.size * 5;
    } else if (stroke.tool === 'highlighter') {
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 0.35;
      ctx.strokeStyle = stroke.color;
      ctx.lineWidth = stroke.size * 4;
    } else {
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = stroke.color;
      ctx.lineWidth = stroke.size;
    }

    const points = stroke.points;
    if (points.length === 1) {
      const pt = points[0];
      if (pt) {
        const radius =
          stroke.tool === 'eraser'
            ? (stroke.size * 5) / 2
            : stroke.tool === 'highlighter'
            ? (stroke.size * 4) / 2
            : stroke.size / 2;
        ctx.fillStyle = stroke.tool === 'eraser' ? '#000' : stroke.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, radius, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      const startPt = points[0];
      if (startPt) {
        ctx.beginPath();
        ctx.moveTo(startPt.x, startPt.y);

        for (let i = 1; i < points.length; i++) {
          const prev = points[i - 1];
          const curr = points[i];
          if (!prev || !curr) continue;
          const midX = (prev.x + curr.x) / 2;
          const midY = (prev.y + curr.y) / 2;
          ctx.quadraticCurveTo(prev.x, prev.y, midX, midY);
        }
        const lastPt = points[points.length - 1];
        if (lastPt) {
          ctx.lineTo(lastPt.x, lastPt.y);
        }
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  ctx.restore();
}

function paintCanvasBackground(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  bgMode: 'transparent' | 'grid' | 'dark',
  behindExisting = false
) {
  if (bgMode === 'transparent') return;

  ctx.save();
  if (behindExisting) {
    ctx.globalCompositeOperation = 'destination-over';
  }

  if (bgMode === 'dark') {
    ctx.fillStyle = 'rgba(12, 12, 14, 0.88)';
    ctx.fillRect(0, 0, width, height);
  } else if (bgMode === 'grid') {
    if (behindExisting) {
      // Paint grid dots first under strokes, then base fill behind dots
      ctx.fillStyle = 'rgba(255, 255, 255, 0.15)';
      const gridSize = 24;
      for (let x = gridSize; x < width; x += gridSize) {
        for (let y = gridSize; y < height; y += gridSize) {
          ctx.beginPath();
          ctx.arc(x, y, 1, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.fillStyle = 'rgba(12, 12, 14, 0.45)';
      ctx.fillRect(0, 0, width, height);
    } else {
      ctx.fillStyle = 'rgba(12, 12, 14, 0.45)';
      ctx.fillRect(0, 0, width, height);

      ctx.fillStyle = 'rgba(255, 255, 255, 0.15)';
      const gridSize = 24;
      for (let x = gridSize; x < width; x += gridSize) {
        for (let y = gridSize; y < height; y += gridSize) {
          ctx.beginPath();
          ctx.arc(x, y, 1, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  ctx.restore();
}

export const FreeformDrawingOverlay: React.FC<FreeformDrawingOverlayProps> = ({
  isOpen,
  onClose,
  onInsertImageToEditor,
  onToast,
}) => {
  const { t: { editor: { drawing: t } } } = useTranslation();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Drawing tools state
  const [tool, setTool] = useState<'pen' | 'highlighter' | 'eraser'>('pen');
  const [color, setColor] = useState<string>(DOCUMENT_SKY_COLOR);
  const [size, setSize] = useState<number>(3);
  const [bgMode, setBgMode] = useState<'transparent' | 'grid' | 'dark'>('transparent');

  // Stroke history for pristine Undo & Redo
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [redoStack, setRedoStack] = useState<Stroke[]>([]);

  // Current active drawing stroke ref (for smooth 60fps rendering without React state lag)
  const isDrawingRef = useRef(false);
  const currentStrokeRef = useRef<Stroke | null>(null);

  // Redraw complete canvas buffer
  const redrawCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.scale(dpr, dpr);

    replayStrokesToContext(ctx, strokes, 0, 0);
    paintCanvasBackground(ctx, rect.width, rect.height, bgMode, true);

    ctx.restore();
  }, [strokes, bgMode]);

  // Adjust canvas size to match container with DPI support
  useEffect(() => {
    if (!isOpen) return;

    const updateCanvasSize = () => {
      const canvas = canvasRef.current;
      const container = containerRef.current;
      if (!canvas || !container) return;

      const rect = container.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;

      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;
      canvas.style.width = `${rect.width}px`;
      canvas.style.height = `${rect.height}px`;

      redrawCanvas();
    };

    updateCanvasSize();
    window.addEventListener('resize', updateCanvasSize);
    return () => window.removeEventListener('resize', updateCanvasSize);
  }, [isOpen, redrawCanvas]);

  // Handle pointer down (touch, pen, mouse)
  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture fails
    }
    isDrawingRef.current = true;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const newStroke: Stroke = {
      tool,
      color,
      size,
      points: [{ x, y }],
    };
    currentStrokeRef.current = newStroke;

    // Draw initial dot
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const dpr = window.devicePixelRatio || 1;

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (tool === 'eraser') {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = '#000';
      ctx.beginPath();
      ctx.arc(x, y, (size * 5) / 2, 0, Math.PI * 2);
      ctx.fill();
    } else if (tool === 'highlighter') {
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, (size * 4) / 2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, size / 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  };

  // Handle pointer move
  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !currentStrokeRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const stroke = currentStrokeRef.current;
    if (!stroke || !stroke.points || stroke.points.length === 0) return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const points = stroke.points;
    const prevPoint = points[points.length - 1];
    if (!prevPoint) return;

    points.push({ x, y });

    // Draw active segment directly for maximum responsiveness
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const dpr = window.devicePixelRatio || 1;

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (stroke.tool === 'eraser') {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.lineWidth = stroke.size * 5;
    } else if (stroke.tool === 'highlighter') {
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 0.35;
      ctx.strokeStyle = stroke.color;
      ctx.lineWidth = stroke.size * 4;
    } else {
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = stroke.color;
      ctx.lineWidth = stroke.size;
    }

    ctx.beginPath();
    ctx.moveTo(prevPoint.x, prevPoint.y);
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.restore();
  };

  // Handle pointer up
  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    const canvas = canvasRef.current;
    if (canvas && canvas.hasPointerCapture(e.pointerId)) {
      try {
        canvas.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture was already released
      }
    }
    isDrawingRef.current = false;

    const finishedStroke = currentStrokeRef.current;
    currentStrokeRef.current = null;

    if (finishedStroke && finishedStroke.points && finishedStroke.points.length > 0) {
      setStrokes((prev) => [...prev.filter((s): s is Stroke => Boolean(s && s.points)), finishedStroke]);
      setRedoStack([]);
    }
  };

  // Undo action
  const handleUndo = () => {
    const validStrokes = strokes.filter((s): s is Stroke => Boolean(s && s.points));
    if (validStrokes.length === 0) return;
    const last = validStrokes[validStrokes.length - 1];
    setStrokes(validStrokes.slice(0, validStrokes.length - 1));
    setRedoStack((prev) => [...prev.filter((s): s is Stroke => Boolean(s && s.points)), last]);
  };

  // Redo action
  const handleRedo = () => {
    const validRedo = redoStack.filter((s): s is Stroke => Boolean(s && s.points));
    if (validRedo.length === 0) return;
    const next = validRedo[validRedo.length - 1];
    setRedoStack(validRedo.slice(0, validRedo.length - 1));
    setStrokes((prev) => [...prev.filter((s): s is Stroke => Boolean(s && s.points)), next]);
  };

  // Clear all strokes
  const handleClear = () => {
    setStrokes([]);
    setRedoStack([]);
    currentStrokeRef.current = null;
    isDrawingRef.current = false;
    onToast(t.cleared);
  };

  // Export tight bounding-box auto-cropped PNG data URL around all visible strokes
  const exportCroppedDrawingDataUrl = useCallback((): string | null => {
    const bounds = computeStrokesBoundingBox(strokes, 20);
    if (!bounds) return null;

    const dpr = window.devicePixelRatio || 1;
    const offscreen = document.createElement('canvas');
    offscreen.width = Math.max(1, Math.round(bounds.width * dpr));
    offscreen.height = Math.max(1, Math.round(bounds.height * dpr));

    const ctx = offscreen.getContext('2d');
    if (!ctx) return null;

    ctx.save();
    ctx.scale(dpr, dpr);
    replayStrokesToContext(ctx, strokes, bounds.offsetX, bounds.offsetY);
    paintCanvasBackground(ctx, bounds.width, bounds.height, bgMode, true);
    ctx.restore();

    return offscreen.toDataURL('image/png');
  }, [strokes, bgMode]);

  // Download tightly cropped canvas as PNG image file
  const handleDownloadImage = () => {
    const dataUrl = exportCroppedDrawingDataUrl();
    if (!dataUrl) {
      onToast(t.nothingToSave, 'warn');
      return;
    }

    const link = document.createElement('a');
    link.download = `${t.fileName}_${Date.now()}.png`;
    link.href = dataUrl;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    onToast(t.downloaded, 'success');
  };

  // Insert tightly cropped drawing directly into current editor document and close overlay
  const handleInsertToEditor = () => {
    const dataUrl = exportCroppedDrawingDataUrl();
    if (!dataUrl) {
      onToast(t.nothingToInsert, 'warn');
      return;
    }

    if (onInsertImageToEditor) {
      onInsertImageToEditor(dataUrl);
      onToast(t.inserted, 'success');
      onClose();
    }
  };

  if (!isOpen) return null;

  const hasVisibleStrokes = strokes.some(
    (s) => s && (s.tool === 'pen' || s.tool === 'highlighter') && s.points && s.points.length > 0
  );

  return (
    <div
      ref={containerRef}
      id="freeform-drawing-overlay"
      className="absolute inset-0 z-30 flex flex-col pointer-events-auto select-none overflow-hidden"
    >
      {/* Streamlined Compact Floating Drawing Toolbar */}
      <div
        id="freeform-drawing-toolbar"
        className="absolute top-2.5 left-1/2 -translate-x-1/2 z-40 bg-[var(--bg-elevated)]/95 backdrop-blur-xl border border-white/[0.08] shadow-[0_20px_40px_-15px_rgba(0,0,0,0.85)] rounded-xl px-2 py-1 flex flex-wrap items-center justify-center gap-1.5 max-w-[calc(100%-16px)] transition-all animate-in fade-in slide-in-from-top-2 duration-150"
      >
        {/* Tools: Pen, Highlighter, Eraser */}
        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={() => setTool('pen')}
            className={`w-7 h-7 rounded-lg transition flex items-center justify-center cursor-pointer ${
              tool === 'pen'
                ? 'bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.06]'
            }`}
            title={t.pen}
            aria-label={t.pen}
          >
            <PenTool className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setTool('highlighter')}
            className={`w-7 h-7 rounded-lg transition flex items-center justify-center cursor-pointer ${
              tool === 'highlighter'
                ? 'bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.06]'
            }`}
            title={t.highlighter}
            aria-label={t.highlighter}
          >
            <Highlighter className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setTool('eraser')}
            className={`w-7 h-7 rounded-lg transition flex items-center justify-center cursor-pointer ${
              tool === 'eraser'
                ? 'bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.06]'
            }`}
            title={t.eraser}
            aria-label={t.eraser}
          >
            <Eraser className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Color Palette */}
        <div
          className={`flex items-center gap-1 px-1.5 border-l border-r border-white/[0.07] shrink-0 transition-opacity ${
            tool === 'eraser' ? 'opacity-30 pointer-events-none' : ''
          }`}
        >
          {COLOR_PALETTE.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setColor(c.value)}
              className={`w-3.5 h-3.5 rounded-full transition-transform cursor-pointer relative flex items-center justify-center ${
                color === c.value
                  ? 'scale-120 ring-1.5 ring-offset-1 ring-offset-[var(--bg-elevated)] ring-white'
                  : 'hover:scale-110'
              }`}
              style={{ backgroundColor: c.value }}
              title={t.colors[c.id]}
              aria-label={t.colors[c.id]}
            >
              {color === c.value && <Check className="w-2 h-2 text-black stroke-[3]" />}
            </button>
          ))}
        </div>

        {/* Stroke Size Presets (Compact Circular Dot Buttons) */}
        <div className="flex items-center gap-0.5 pr-1.5 border-r border-white/[0.07] shrink-0">
          {SIZE_PRESETS.map((p) => {
            const isSelected = size === p.size;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setSize(p.size)}
                className={`w-6 h-6 rounded-md transition cursor-pointer flex items-center justify-center ${
                  isSelected
                    ? 'bg-white/[0.09] text-[var(--text-main)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.05]'
                }`}
                title={t.sizes[p.id]}
                aria-label={t.sizes[p.id]}
              >
                <span
                  className={`rounded-full block transition-colors ${
                    isSelected ? 'bg-[var(--text-main)]' : 'bg-current'
                  }`}
                  style={{ width: `${p.dotPx}px`, height: `${p.dotPx}px` }}
                />
              </button>
            );
          })}
        </div>

        {/* Background Overlay Mode Toggle (Compact Icon Button) */}
        <div className="flex items-center pr-1.5 border-r border-white/[0.07] shrink-0">
          <button
            type="button"
            onClick={() =>
              setBgMode((prev) => (prev === 'transparent' ? 'grid' : prev === 'grid' ? 'dark' : 'transparent'))
            }
            className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-white/[0.06] text-[var(--text-muted)] hover:text-[var(--text-main)] transition cursor-pointer"
            title={t.background}
            aria-label={t.background}
          >
            {bgMode === 'transparent' ? (
              <Eye className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
            ) : bgMode === 'grid' ? (
              <Grid className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
            ) : (
              <Square className="w-3.5 h-3.5 text-[var(--accent-primary)] fill-current" />
            )}
          </button>
        </div>

        {/* Undo, Redo, Clear */}
        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={handleUndo}
            disabled={strokes.length === 0}
            className="w-7 h-7 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.06] transition disabled:opacity-30 disabled:pointer-events-none cursor-pointer flex items-center justify-center"
            title={t.undo}
            aria-label={t.undo}
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleRedo}
            disabled={redoStack.length === 0}
            className="w-7 h-7 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.06] transition disabled:opacity-30 disabled:pointer-events-none cursor-pointer flex items-center justify-center"
            title={t.redo}
            aria-label={t.redo}
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleClear}
            disabled={strokes.length === 0}
            className="w-7 h-7 rounded-lg text-[var(--text-muted)] hover:text-rose-400 hover:bg-white/[0.06] transition disabled:opacity-30 disabled:pointer-events-none cursor-pointer flex items-center justify-center"
            title={t.clear}
            aria-label={t.clear}
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Document Insertion, Save, & Close */}
        <div className="flex items-center gap-1 pl-1.5 border-l border-white/[0.07] shrink-0">
          {onInsertImageToEditor && (
            <button
              type="button"
              onClick={handleInsertToEditor}
              disabled={!hasVisibleStrokes}
              className="h-7 flex items-center gap-1 px-2.5 rounded-lg bg-[var(--btn-primary-bg)] hover:bg-white text-[var(--btn-primary-fg)] text-[11px] font-semibold transition disabled:opacity-35 disabled:pointer-events-none cursor-pointer whitespace-nowrap"
              title={t.insertTitle}
            >
              <FileDown className="w-3.5 h-3.5" />
              <span>{t.insert}</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleDownloadImage}
            disabled={!hasVisibleStrokes}
            className="w-7 h-7 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.06] transition disabled:opacity-30 disabled:pointer-events-none cursor-pointer flex items-center justify-center"
            title={t.save}
            aria-label={t.save}
          >
            <Download className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.06] transition cursor-pointer flex items-center justify-center"
            title={t.close}
            aria-label={t.close}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Main Touch & Mouse Interactive Canvas */}
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="w-full h-full flex-1 touch-none cursor-crosshair"
      />
    </div>
  );
};
