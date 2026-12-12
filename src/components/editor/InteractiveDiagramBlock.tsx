import React, { useState, useRef, useCallback, useEffect, useId } from 'react';
import { NodeViewWrapper } from '@tiptap/react';
import { useTranslation } from '../../context/LanguageContext';
import { getEditorTranslations } from '../../locales/editorLocale';
import type { AppLanguage } from '../../locales/language';
import {
  Square,
  Circle,
  Diamond,
  Type,
  MoveUpRight,
  Copy,
  Trash2,
  Grid3X3,
  RotateCcw,
  Eraser,
  BringToFront,
} from 'lucide-react';

export type DiagramShapeType = 'box' | 'circle' | 'diamond' | 'text' | 'arrow';

export interface DiagramShape {
  id: string;
  type: DiagramShapeType;
  x: number;
  y: number;
  width: number;
  height: number;
  x2?: number;
  y2?: number;
  label: string;
  color: string;
}

export interface DiagramPayload {
  height: number;
  showGrid: boolean;
  shapes: DiagramShape[];
}

export const DIAGRAM_CANVAS_WIDTH = 720;
export const DIAGRAM_MIN_HEIGHT = 220;
export const DIAGRAM_MAX_HEIGHT = 600;
export const DIAGRAM_DEFAULT_HEIGHT = 300;

export const DIAGRAM_COLORS = [
  { id: 'sky', value: '#38BDF8' },
  { id: 'emerald', value: '#34D399' },
  { id: 'amber', value: '#FBBF24' },
  { id: 'rose', value: '#FB7185' },
  { id: 'slate', value: '#94A3B8' },
] as const;

export function getDefaultDiagramShapes(language: AppLanguage): DiagramShape[] {
  const t = getEditorTranslations(language).diagram;
  return [
  {
    id: 'shape-start',
    type: 'box',
    x: 110,
    y: 112,
    width: 156,
    height: 64,
    label: t.idea,
    color: '#38BDF8',
  },
  {
    id: 'shape-arrow-1',
    type: 'arrow',
    x: 274,
    y: 144,
    width: 116,
    height: 1,
    x2: 434,
    y2: 144,
    label: '',
    color: '#94A3B8',
  },
  {
    id: 'shape-end',
    type: 'box',
    x: 444,
    y: 112,
    width: 164,
    height: 64,
    label: t.execution,
    color: '#34D399',
  },
  ];
}

export const DEFAULT_DIAGRAM_SHAPES = getDefaultDiagramShapes('ko');

function createShapeId(): string {
  return `shape-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function normalizeDiagramPayload(raw: any): DiagramPayload {
  const rawHeight = Number(raw?.height);
  const height = Number.isFinite(rawHeight)
    ? Math.max(DIAGRAM_MIN_HEIGHT, Math.min(DIAGRAM_MAX_HEIGHT, Math.round(rawHeight)))
    : DIAGRAM_DEFAULT_HEIGHT;
  const showGrid = typeof raw?.showGrid === 'boolean' ? raw.showGrid : true;
  const rawShapes = Array.isArray(raw?.shapes) ? raw.shapes : DEFAULT_DIAGRAM_SHAPES;
  const shapes: DiagramShape[] = rawShapes
    .filter((s: any) => s && typeof s === 'object')
    .map((s: any, idx: number) => {
      const validTypes: DiagramShapeType[] = ['box', 'circle', 'diamond', 'text', 'arrow'];
      const type: DiagramShapeType = validTypes.includes(s.type) ? s.type : 'box';
      const x = Number.isFinite(Number(s.x)) ? Number(s.x) : 80 + idx * 24;
      const y = Number.isFinite(Number(s.y)) ? Number(s.y) : 80 + idx * 16;
      const rawW = s.width ?? s.w;
      const rawH = s.height ?? s.h;
      const width = Number.isFinite(Number(rawW)) ? Math.max(24, Number(rawW)) : 140;
      const heightVal = Number.isFinite(Number(rawH)) ? Math.max(24, Number(rawH)) : 56;
      const shape: DiagramShape = {
        id: typeof s.id === 'string' && s.id ? s.id : `shape-${idx}-${Date.now()}`,
        type,
        x,
        y,
        width,
        height: heightVal,
        label: typeof s.label === 'string' ? s.label : '',
        color: typeof s.color === 'string' && s.color ? s.color : '#38BDF8',
      };
      if (type === 'arrow') {
        shape.x2 = Number.isFinite(Number(s.x2)) ? Number(s.x2) : x + 120;
        shape.y2 = Number.isFinite(Number(s.y2)) ? Number(s.y2) : y;
      }
      return shape;
    });

  return { height, showGrid, shapes };
}

type DragInteraction =
  | {
      kind: 'move';
      shapeId: string;
      pointerId?: number;
      startClientX: number;
      startClientY: number;
      originShape: DiagramShape;
    }
  | {
      kind: 'resize';
      shapeId: string;
      handle: 'nw' | 'ne' | 'sw' | 'se';
      pointerId?: number;
      startClientX: number;
      startClientY: number;
      originShape: DiagramShape;
    }
  | {
      kind: 'endpoint';
      shapeId: string;
      endpoint: 'start' | 'end';
      pointerId?: number;
      startClientX: number;
      startClientY: number;
      originShape: DiagramShape;
    }
  | {
      kind: 'canvas-height';
      pointerId?: number;
      startClientY: number;
      originHeight: number;
    };

export const InteractiveDiagramBlock: React.FC<any> = ({ node, updateAttributes, selected }) => {
  const { t: { editor: { diagram: t } }, language } = useTranslation();
  const markerPrefix = useId().replace(/:/g, '');
  const canvasHeight: number = Number.isFinite(Number(node?.attrs?.height))
    ? Math.max(DIAGRAM_MIN_HEIGHT, Math.min(DIAGRAM_MAX_HEIGHT, Number(node.attrs.height)))
    : DIAGRAM_DEFAULT_HEIGHT;
  const showGrid: boolean = typeof node?.attrs?.showGrid === 'boolean' ? node.attrs.showGrid : true;
  const shapes: DiagramShape[] = Array.isArray(node?.attrs?.shapes)
    ? node.attrs.shapes
    : DEFAULT_DIAGRAM_SHAPES;

  const [selectedShapeId, setSelectedShapeId] = useState<string | null>(null);
  const [editingShapeId, setEditingShapeId] = useState<string | null>(null);
  const [editingValue, setEditingValue] = useState<string>('');
  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragRef = useRef<DragInteraction | null>(null);
  const lastMoveCoordRef = useRef<{ x: number; y: number } | null>(null);
  const shapesRef = useRef<DiagramShape[]>(shapes);
  shapesRef.current = shapes;
  const heightRef = useRef<number>(canvasHeight);
  heightRef.current = canvasHeight;

  const selectedShape = shapes.find((s) => s.id === selectedShapeId) || null;
  const editingShape = shapes.find((s) => s.id === editingShapeId) || null;

  const commitShapes = useCallback(
    (nextShapes: DiagramShape[]) => {
      updateAttributes({ shapes: nextShapes });
    },
    [updateAttributes]
  );

  const getScaleFactors = useCallback(() => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) {
      return { scaleX: 1, scaleY: 1 };
    }
    return {
      scaleX: DIAGRAM_CANVAS_WIDTH / rect.width,
      scaleY: heightRef.current / rect.height,
    };
  }, []);

  const beginPointerCapture = useCallback((target: EventTarget | null, pointerId: number) => {
    try {
      const el = target as Element | null;
      if (el && typeof el.setPointerCapture === 'function') {
        el.setPointerCapture(pointerId);
      }
    } catch {}
  }, []);

  const applyPointerMove = useCallback(
    (clientX: number, clientY: number, pointerId?: number) => {
      const drag = dragRef.current;
      if (!drag) return;
      if (drag.pointerId !== undefined && pointerId !== undefined && drag.pointerId !== pointerId) {
        return;
      }
      if (
        lastMoveCoordRef.current &&
        lastMoveCoordRef.current.x === clientX &&
        lastMoveCoordRef.current.y === clientY
      ) {
        return;
      }
      lastMoveCoordRef.current = { x: clientX, y: clientY };

      if (drag.kind === 'canvas-height') {
        const dy = clientY - drag.startClientY;
        const nextHeight = Math.max(
          DIAGRAM_MIN_HEIGHT,
          Math.min(DIAGRAM_MAX_HEIGHT, Math.round(drag.originHeight + dy))
        );
        updateAttributes({ height: nextHeight });
        return;
      }

      const { scaleX, scaleY } = getScaleFactors();
      const dx = (clientX - drag.startClientX) * scaleX;
      const dy = (clientY - drag.startClientY) * scaleY;
      const snap = (val: number) => (showGrid ? Math.round(val / 4) * 4 : Math.round(val));
      const orig = drag.originShape;

      const updated = shapesRef.current.map((s) => {
        if (s.id !== drag.shapeId) return s;

        if (drag.kind === 'move') {
          if (s.type === 'arrow') {
            const ox2 = orig.x2 ?? orig.x + 120;
            const oy2 = orig.y2 ?? orig.y;
            const sdx = snap(dx);
            const sdy = snap(dy);
            return {
              ...s,
              x: Math.max(12, Math.min(DIAGRAM_CANVAS_WIDTH - 12, orig.x + sdx)),
              y: Math.max(12, Math.min(heightRef.current - 12, orig.y + sdy)),
              x2: Math.max(12, Math.min(DIAGRAM_CANVAS_WIDTH - 12, ox2 + sdx)),
              y2: Math.max(12, Math.min(heightRef.current - 12, oy2 + sdy)),
            };
          }
          return {
            ...s,
            x: Math.max(8, Math.min(DIAGRAM_CANVAS_WIDTH - s.width - 8, snap(orig.x + dx))),
            y: Math.max(8, Math.min(heightRef.current - s.height - 8, snap(orig.y + dy))),
          };
        }

        if (drag.kind === 'endpoint') {
          if (drag.endpoint === 'start') {
            return {
              ...s,
              x: Math.max(12, Math.min(DIAGRAM_CANVAS_WIDTH - 12, snap(orig.x + dx))),
              y: Math.max(12, Math.min(heightRef.current - 12, snap(orig.y + dy))),
            };
          }
          const ox2 = orig.x2 ?? orig.x + 120;
          const oy2 = orig.y2 ?? orig.y;
          return {
            ...s,
            x2: Math.max(12, Math.min(DIAGRAM_CANVAS_WIDTH - 12, snap(ox2 + dx))),
            y2: Math.max(12, Math.min(heightRef.current - 12, snap(oy2 + dy))),
          };
        }

        if (drag.kind === 'resize') {
          const minW = s.type === 'text' ? 56 : 64;
          const minH = s.type === 'text' ? 28 : 40;
          let nextX = orig.x;
          let nextY = orig.y;
          let nextW = orig.width;
          let nextH = orig.height;

          if (drag.handle.includes('e')) {
            nextW = Math.max(minW, snap(orig.width + dx));
          }
          if (drag.handle.includes('s')) {
            nextH = Math.max(minH, snap(orig.height + dy));
          }
          if (drag.handle.includes('w')) {
            const clampedDx = Math.min(orig.width - minW, snap(dx));
            nextX = Math.max(8, orig.x + clampedDx);
            nextW = Math.max(minW, orig.width - (nextX - orig.x));
          }
          if (drag.handle.includes('n')) {
            const clampedDy = Math.min(orig.height - minH, snap(dy));
            nextY = Math.max(8, orig.y + clampedDy);
            nextH = Math.max(minH, orig.height - (nextY - orig.y));
          }

          nextW = Math.min(nextW, DIAGRAM_CANVAS_WIDTH - nextX - 8);
          nextH = Math.min(nextH, heightRef.current - nextY - 8);
          return { ...s, x: nextX, y: nextY, width: nextW, height: nextH };
        }

        return s;
      });

      commitShapes(updated);
    },
    [commitShapes, getScaleFactors, showGrid, updateAttributes]
  );

  const endPointerDrag = useCallback((pointerId?: number) => {
    const drag = dragRef.current;
    if (!drag) return;
    if (drag.pointerId !== undefined && pointerId !== undefined && drag.pointerId !== pointerId) {
      return;
    }
    dragRef.current = null;
    lastMoveCoordRef.current = null;
  }, []);

  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      applyPointerMove(e.clientX, e.clientY, e.pointerId);
    };

    const handlePointerUp = (e: PointerEvent) => {
      endPointerDrag(e.pointerId);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [applyPointerMove, endPointerDrag]);

  const handleAddShape = useCallback(
    (type: DiagramShapeType) => {
      const offset = (shapes.length % 5) * 20;
      const centerX = Math.round(DIAGRAM_CANVAS_WIDTH / 2 - 70 + offset);
      const centerY = Math.round(canvasHeight / 2 - 32 + offset);

      let newShape: DiagramShape;
      if (type === 'arrow') {
        newShape = {
          id: createShapeId(),
          type: 'arrow',
          x: Math.max(24, centerX - 30),
          y: Math.max(24, centerY + 24),
          width: 140,
          height: 1,
          x2: Math.min(DIAGRAM_CANVAS_WIDTH - 24, centerX + 110),
          y2: Math.max(24, centerY + 24),
          label: '',
          color: '#94A3B8',
        };
      } else if (type === 'circle') {
        newShape = {
          id: createShapeId(),
          type: 'circle',
          x: centerX,
          y: centerY,
          width: 112,
          height: 76,
          label: t.step,
          color: '#34D399',
        };
      } else if (type === 'diamond') {
        newShape = {
          id: createShapeId(),
          type: 'diamond',
          x: centerX,
          y: centerY - 6,
          width: 132,
          height: 80,
          label: t.decision,
          color: '#FBBF24',
        };
      } else if (type === 'text') {
        newShape = {
          id: createShapeId(),
          type: 'text',
          x: centerX,
          y: centerY + 8,
          width: 120,
          height: 36,
          label: t.annotation,
          color: '#E2E8F0',
        };
      } else {
        newShape = {
          id: createShapeId(),
          type: 'box',
          x: centerX,
          y: centerY,
          width: 148,
          height: 60,
          label: t.newItem,
          color: '#38BDF8',
        };
      }

      commitShapes([...shapes, newShape]);
      setSelectedShapeId(newShape.id);
      setEditingShapeId(null);
    },
    [shapes, canvasHeight, commitShapes, t]
  );

  const handleDeleteSelected = useCallback(() => {
    if (!selectedShapeId) return;
    commitShapes(shapes.filter((s) => s.id !== selectedShapeId));
    setSelectedShapeId(null);
    setEditingShapeId(null);
  }, [selectedShapeId, shapes, commitShapes]);

  const handleDuplicateSelected = useCallback(() => {
    if (!selectedShape) return;
    const copy: DiagramShape = {
      ...selectedShape,
      id: createShapeId(),
      x: Math.min(DIAGRAM_CANVAS_WIDTH - 40, selectedShape.x + 24),
      y: Math.min(canvasHeight - 40, selectedShape.y + 24),
      ...(selectedShape.type === 'arrow'
        ? {
            x2: Math.min(DIAGRAM_CANVAS_WIDTH - 24, (selectedShape.x2 ?? selectedShape.x + 120) + 24),
            y2: Math.min(canvasHeight - 24, (selectedShape.y2 ?? selectedShape.y) + 24),
          }
        : {}),
    };
    commitShapes([...shapes, copy]);
    setSelectedShapeId(copy.id);
  }, [selectedShape, shapes, canvasHeight, commitShapes]);

  const handleBringForward = useCallback(() => {
    if (!selectedShapeId) return;
    const idx = shapes.findIndex((s) => s.id === selectedShapeId);
    if (idx < 0 || idx >= shapes.length - 1) return;
    const next = [...shapes];
    const [item] = next.splice(idx, 1);
    next.splice(idx + 1, 0, item);
    commitShapes(next);
  }, [selectedShapeId, shapes, commitShapes]);

  const handleColorSelected = useCallback(
    (color: string) => {
      if (!selectedShapeId) return;
      commitShapes(shapes.map((s) => (s.id === selectedShapeId ? { ...s, color } : s)));
    },
    [selectedShapeId, shapes, commitShapes]
  );

  const beginLabelEdit = useCallback((shape: DiagramShape) => {
    setSelectedShapeId(shape.id);
    setEditingShapeId(shape.id);
    setEditingValue(shape.label || '');
  }, []);

  const commitLabelEdit = useCallback(() => {
    if (!editingShapeId) return;
    commitShapes(
      shapes.map((s) => (s.id === editingShapeId ? { ...s, label: editingValue } : s))
    );
    setEditingShapeId(null);
  }, [editingShapeId, editingValue, shapes, commitShapes]);

  const handleCanvasKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (editingShapeId) return;
      if (!selectedShapeId) return;

      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        e.stopPropagation();
        handleDeleteSelected();
        return;
      }

      const step = e.shiftKey ? 16 : 4;
      let dx = 0;
      let dy = 0;
      if (e.key === 'ArrowLeft') dx = -step;
      else if (e.key === 'ArrowRight') dx = step;
      else if (e.key === 'ArrowUp') dy = -step;
      else if (e.key === 'ArrowDown') dy = step;
      else return;

      e.preventDefault();
      e.stopPropagation();
      commitShapes(
        shapes.map((s) => {
          if (s.id !== selectedShapeId) return s;
          if (s.type === 'arrow') {
            return {
              ...s,
              x: s.x + dx,
              y: s.y + dy,
              x2: (s.x2 ?? s.x + 120) + dx,
              y2: (s.y2 ?? s.y) + dy,
            };
          }
          return {
            ...s,
            x: Math.max(8, Math.min(DIAGRAM_CANVAS_WIDTH - s.width - 8, s.x + dx)),
            y: Math.max(8, Math.min(canvasHeight - s.height - 8, s.y + dy)),
          };
        })
      );
    },
    [editingShapeId, selectedShapeId, handleDeleteSelected, commitShapes, shapes, canvasHeight]
  );

  const computeEditInputStyle = (shape: DiagramShape): React.CSSProperties => {
    if (shape.type === 'arrow') {
      const mx = (shape.x + (shape.x2 ?? shape.x + 120)) / 2;
      const my = (shape.y + (shape.y2 ?? shape.y)) / 2;
      return {
        left: `${((mx - 64) / DIAGRAM_CANVAS_WIDTH) * 100}%`,
        top: `${((my - 14) / canvasHeight) * 100}%`,
        width: `${(128 / DIAGRAM_CANVAS_WIDTH) * 100}%`,
        height: `${(28 / canvasHeight) * 100}%`,
      };
    }
    return {
      left: `${((shape.x + 8) / DIAGRAM_CANVAS_WIDTH) * 100}%`,
      top: `${((shape.y + shape.height / 2 - 14) / canvasHeight) * 100}%`,
      width: `${(Math.max(48, shape.width - 16) / DIAGRAM_CANVAS_WIDTH) * 100}%`,
      height: '28px',
    };
  };

  return (
    <NodeViewWrapper
      data-diagram-block="true"
      className={`vibe-diagram-block my-4 rounded-xl border bg-[var(--bg-surface)]/80 overflow-hidden select-none transition-colors ${
        selected ? 'border-[var(--accent-primary)]/50' : 'border-white/[0.08]'
      }`}
      onMouseDown={(e: React.MouseEvent) => e.stopPropagation()}
      onPointerDown={(e: React.PointerEvent) => e.stopPropagation()}
      onClick={(e: React.MouseEvent) => e.stopPropagation()}
    >
      {/* Slim Editorial Diagram Toolbar */}
      <div
        contentEditable={false}
        className="h-8 px-2.5 border-b border-white/[0.06] bg-[var(--bg-elevated)]/65 flex items-center justify-between gap-2 text-xs overflow-x-auto scrollbar-none flex-nowrap"
      >
        <div className="flex items-center gap-0.5 shrink-0 flex-nowrap">
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => handleAddShape('box')}
            className="h-6 px-2 rounded-md text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-main)] hover:bg-white/[0.06] flex items-center gap-1 transition cursor-pointer shrink-0"
            title={t.addBox}
            aria-label={t.addBox}
          >
            <Square className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
            <span>{t.box}</span>
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => handleAddShape('circle')}
            className="h-6 px-2 rounded-md text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-main)] hover:bg-white/[0.06] flex items-center gap-1 transition cursor-pointer shrink-0"
            title={t.addCircle}
            aria-label={t.addCircle}
          >
            <Circle className="w-3.5 h-3.5 text-emerald-400" />
            <span>{t.circle}</span>
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => handleAddShape('diamond')}
            className="h-6 px-2 rounded-md text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-main)] hover:bg-white/[0.06] flex items-center gap-1 transition cursor-pointer shrink-0"
            title={t.addDiamond}
            aria-label={t.addDiamond}
          >
            <Diamond className="w-3.5 h-3.5 text-amber-400" />
            <span>{t.diamond}</span>
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => handleAddShape('text')}
            className="h-6 px-2 rounded-md text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-main)] hover:bg-white/[0.06] flex items-center gap-1 transition cursor-pointer shrink-0"
            title={t.addText}
            aria-label={t.addText}
          >
            <Type className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
            <span>{t.text}</span>
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => handleAddShape('arrow')}
            className="h-6 px-2 rounded-md text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-main)] hover:bg-white/[0.06] flex items-center gap-1 transition cursor-pointer shrink-0"
            title={t.addArrow}
            aria-label={t.addArrow}
          >
            <MoveUpRight className="w-3.5 h-3.5 text-slate-400" />
            <span>{t.arrow}</span>
          </button>
        </div>

        {/* Selected Object Controls & Canvas Utilities */}
        <div className="flex items-center gap-1 shrink-0">
          {selectedShape && (
            <>
              <div className="flex items-center gap-1 mr-1">
                {DIAGRAM_COLORS.map((swatch) => {
                  const isActive = selectedShape.color.toLowerCase() === swatch.value.toLowerCase();
                  return (
                    <button
                      key={swatch.id}
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => handleColorSelected(swatch.value)}
                      className={`w-3.5 h-3.5 rounded-full transition cursor-pointer ${
                        isActive ? 'ring-2 ring-white/80 ring-offset-1 ring-offset-[var(--bg-elevated)]' : 'opacity-75 hover:opacity-100'
                      }`}
                      style={{ backgroundColor: swatch.value }}
                      title={t.colors[swatch.id]}
                      aria-label={t.colors[swatch.id]}
                    />
                  );
                })}
              </div>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={handleBringForward}
                className="w-6 h-6 rounded-md text-[var(--text-tertiary)] hover:text-[var(--text-main)] hover:bg-white/[0.06] flex items-center justify-center transition cursor-pointer"
                title={t.bringForward}
                aria-label={t.bringForward}
              >
                <BringToFront className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={handleDuplicateSelected}
                className="w-6 h-6 rounded-md text-[var(--text-tertiary)] hover:text-[var(--text-main)] hover:bg-white/[0.06] flex items-center justify-center transition cursor-pointer"
                title={t.duplicate}
                aria-label={t.duplicate}
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={handleDeleteSelected}
                className="w-6 h-6 rounded-md text-[var(--text-tertiary)] hover:text-rose-400 hover:bg-white/[0.06] flex items-center justify-center transition cursor-pointer"
                title={t.delete}
                aria-label={t.delete}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
              <div className="h-3.5 w-px bg-white/[0.07] mx-0.5" />
            </>
          )}

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => updateAttributes({ showGrid: !showGrid })}
            className={`w-6 h-6 rounded-md flex items-center justify-center transition cursor-pointer ${
              showGrid
                ? 'bg-white/[0.08] text-[var(--accent-primary)]'
                : 'text-[var(--text-tertiary)] hover:text-[var(--text-main)] hover:bg-white/[0.06]'
            }`}
            title={t.grid}
            aria-label={t.grid}
          >
            <Grid3X3 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              commitShapes(getDefaultDiagramShapes(language));
              setSelectedShapeId(null);
              setEditingShapeId(null);
            }}
            className="w-6 h-6 rounded-md text-[var(--text-tertiary)] hover:text-[var(--text-main)] hover:bg-white/[0.06] flex items-center justify-center transition cursor-pointer"
            title={t.reset}
            aria-label={t.reset}
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              commitShapes([]);
              setSelectedShapeId(null);
              setEditingShapeId(null);
            }}
            className="w-6 h-6 rounded-md text-[var(--text-tertiary)] hover:text-rose-400 hover:bg-white/[0.06] flex items-center justify-center transition cursor-pointer"
            title={t.clear}
            aria-label={t.clear}
          >
            <Eraser className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Interactive SVG Canvas */}
      <div
        tabIndex={0}
        onKeyDown={handleCanvasKeyDown}
        onPointerMove={(e) => applyPointerMove(e.clientX, e.clientY, e.pointerId)}
        onPointerUp={(e) => endPointerDrag(e.pointerId)}
        onPointerCancel={(e) => endPointerDrag(e.pointerId)}
        className="relative w-full min-h-[220px] focus:outline-none touch-none"
        style={{
          height: `${canvasHeight}px`,
          backgroundImage: showGrid
            ? 'radial-gradient(circle, rgba(255, 255, 255, 0.085) 1px, transparent 1px)'
            : undefined,
          backgroundSize: showGrid ? '18px 18px' : undefined,
        }}
      >
        <svg
          ref={svgRef}
          viewBox={`0 0 ${DIAGRAM_CANVAS_WIDTH} ${canvasHeight}`}
          preserveAspectRatio="none"
          className="w-full h-full block touch-none"
          onPointerDown={(e) => {
            if (e.target === svgRef.current) {
              setSelectedShapeId(null);
              commitLabelEdit();
            }
          }}
        >
          <defs>
            {shapes
              .filter((s) => s.type === 'arrow')
              .map((s) => (
                <marker
                  key={`marker-${s.id}`}
                  id={`${markerPrefix}-arrow-${s.id}`}
                  viewBox="0 0 10 10"
                  refX="8.5"
                  refY="5"
                  markerWidth="6.5"
                  markerHeight="6.5"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill={s.color || '#94A3B8'} />
                </marker>
              ))}
          </defs>

          {shapes.map((shape) => {
            const isSelected = shape.id === selectedShapeId;
            const strokeColor = shape.color || '#38BDF8';
            const fillTint = `${strokeColor}1A`;

            if (shape.type === 'arrow') {
              const x2 = shape.x2 ?? shape.x + 120;
              const y2 = shape.y2 ?? shape.y;
              const mx = (shape.x + x2) / 2;
              const my = (shape.y + y2) / 2;
              return (
                <g
                  key={shape.id}
                  className="cursor-move touch-none"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    beginPointerCapture(e.currentTarget, e.pointerId);
                    lastMoveCoordRef.current = { x: e.clientX, y: e.clientY };
                    setSelectedShapeId(shape.id);
                    dragRef.current = {
                      kind: 'move',
                      shapeId: shape.id,
                      pointerId: e.pointerId,
                      startClientX: e.clientX,
                      startClientY: e.clientY,
                      originShape: shape,
                    };
                  }}
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    beginLabelEdit(shape);
                  }}
                >
                  {/* Wide hit target for effortless clicking */}
                  <line
                    x1={shape.x}
                    y1={shape.y}
                    x2={x2}
                    y2={y2}
                    stroke="transparent"
                    strokeWidth={16}
                  />
                  <line
                    x1={shape.x}
                    y1={shape.y}
                    x2={x2}
                    y2={y2}
                    stroke={strokeColor}
                    strokeWidth={isSelected ? 2.4 : 1.8}
                    markerEnd={`url(#${markerPrefix}-arrow-${shape.id})`}
                  />
                  {shape.label && editingShapeId !== shape.id && (
                    <g>
                      <rect
                        x={mx - Math.max(28, shape.label.length * 6 + 12) / 2}
                        y={my - 11}
                        width={Math.max(28, shape.label.length * 6 + 12)}
                        height={22}
                        rx={6}
                        fill="var(--bg-surface, #11141B)"
                        stroke="rgba(255,255,255,0.12)"
                        strokeWidth={1}
                      />
                      <text
                        x={mx}
                        y={my + 4}
                        textAnchor="middle"
                        fill="var(--text-main, #F8FAFC)"
                        fontSize="11"
                        fontWeight="500"
                      >
                        {shape.label}
                      </text>
                    </g>
                  )}
                  {isSelected && (
                    <>
                      <circle
                        cx={shape.x}
                        cy={shape.y}
                        r={5}
                        fill="var(--bg-main, #0D0F14)"
                        stroke="var(--accent-primary, #38BDF8)"
                        strokeWidth={2}
                        className="cursor-crosshair touch-none"
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          beginPointerCapture(e.currentTarget, e.pointerId);
                          lastMoveCoordRef.current = { x: e.clientX, y: e.clientY };
                          dragRef.current = {
                            kind: 'endpoint',
                            shapeId: shape.id,
                            endpoint: 'start',
                            pointerId: e.pointerId,
                            startClientX: e.clientX,
                            startClientY: e.clientY,
                            originShape: shape,
                          };
                        }}
                      />
                      <circle
                        cx={x2}
                        cy={y2}
                        r={5}
                        fill="var(--bg-main, #0D0F14)"
                        stroke="var(--accent-primary, #38BDF8)"
                        strokeWidth={2}
                        className="cursor-crosshair touch-none"
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          beginPointerCapture(e.currentTarget, e.pointerId);
                          lastMoveCoordRef.current = { x: e.clientX, y: e.clientY };
                          dragRef.current = {
                            kind: 'endpoint',
                            shapeId: shape.id,
                            endpoint: 'end',
                            pointerId: e.pointerId,
                            startClientX: e.clientX,
                            startClientY: e.clientY,
                            originShape: shape,
                          };
                        }}
                      />
                    </>
                  )}
                </g>
              );
            }

            const cx = shape.x + shape.width / 2;
            const cy = shape.y + shape.height / 2;

            return (
              <g
                key={shape.id}
                className="cursor-move touch-none"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  beginPointerCapture(e.currentTarget, e.pointerId);
                  lastMoveCoordRef.current = { x: e.clientX, y: e.clientY };
                  setSelectedShapeId(shape.id);
                  dragRef.current = {
                    kind: 'move',
                    shapeId: shape.id,
                    pointerId: e.pointerId,
                    startClientX: e.clientX,
                    startClientY: e.clientY,
                    originShape: shape,
                  };
                }}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  beginLabelEdit(shape);
                }}
              >
                {shape.type === 'box' && (
                  <rect
                    x={shape.x}
                    y={shape.y}
                    width={shape.width}
                    height={shape.height}
                    rx={10}
                    fill={fillTint}
                    stroke={strokeColor}
                    strokeWidth={isSelected ? 2 : 1.4}
                  />
                )}
                {shape.type === 'circle' && (
                  <ellipse
                    cx={cx}
                    cy={cy}
                    rx={shape.width / 2}
                    ry={shape.height / 2}
                    fill={fillTint}
                    stroke={strokeColor}
                    strokeWidth={isSelected ? 2 : 1.4}
                  />
                )}
                {shape.type === 'diamond' && (
                  <polygon
                    points={`${cx},${shape.y} ${shape.x + shape.width},${cy} ${cx},${shape.y + shape.height} ${shape.x},${cy}`}
                    fill={fillTint}
                    stroke={strokeColor}
                    strokeWidth={isSelected ? 2 : 1.4}
                  />
                )}
                {shape.type === 'text' && (
                  <rect
                    x={shape.x}
                    y={shape.y}
                    width={shape.width}
                    height={shape.height}
                    rx={6}
                    fill={isSelected ? 'rgba(255,255,255,0.03)' : 'transparent'}
                    stroke={isSelected ? 'rgba(255,255,255,0.22)' : 'transparent'}
                    strokeDasharray={isSelected ? '3 3' : undefined}
                    strokeWidth={1}
                  />
                )}

                {editingShapeId !== shape.id && (
                  <text
                    x={cx}
                    y={cy + 4}
                    textAnchor="middle"
                    fill={shape.type === 'text' ? strokeColor : 'var(--text-main, #F8FAFC)'}
                    fontSize={shape.type === 'text' ? '13' : '12.5'}
                    fontWeight="500"
                    className="pointer-events-none select-none"
                  >
                    {shape.label || ''}
                  </text>
                )}

                {isSelected && (
                  <rect
                    x={shape.x - 2}
                    y={shape.y - 2}
                    width={shape.width + 4}
                    height={shape.height + 4}
                    rx={4}
                    fill="none"
                    stroke="rgba(56, 189, 248, 0.4)"
                    strokeDasharray="3 3"
                    strokeWidth={1}
                    className="pointer-events-none"
                  />
                )}
              </g>
            );
          })}
        </svg>

        {/* Crisp 4 Corner Resize Handles for Selected Non-Arrow Shape */}
        {selectedShape && selectedShape.type !== 'arrow' && (
          <div className="pointer-events-none absolute inset-0">
            {(
              [
                { handle: 'nw', hx: selectedShape.x, hy: selectedShape.y, cursor: 'nwse-resize' },
                { handle: 'ne', hx: selectedShape.x + selectedShape.width, hy: selectedShape.y, cursor: 'nesw-resize' },
                { handle: 'sw', hx: selectedShape.x, hy: selectedShape.y + selectedShape.height, cursor: 'nesw-resize' },
                { handle: 'se', hx: selectedShape.x + selectedShape.width, hy: selectedShape.y + selectedShape.height, cursor: 'nwse-resize' },
              ] as const
            ).map((corner) => (
              <div
                key={corner.handle}
                role="slider"
                aria-label={t.resize(corner.handle)}
                aria-valuenow={Math.round(selectedShape.width)}
                style={{
                  left: `${(corner.hx / DIAGRAM_CANVAS_WIDTH) * 100}%`,
                  top: `${(corner.hy / canvasHeight) * 100}%`,
                  cursor: corner.cursor,
                }}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  beginPointerCapture(e.currentTarget, e.pointerId);
                  lastMoveCoordRef.current = { x: e.clientX, y: e.clientY };
                  dragRef.current = {
                    kind: 'resize',
                    shapeId: selectedShape.id,
                    handle: corner.handle,
                    pointerId: e.pointerId,
                    startClientX: e.clientX,
                    startClientY: e.clientY,
                    originShape: selectedShape,
                  };
                }}
                className="pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 w-2 h-2 bg-white border border-[var(--accent-primary)] rounded-[1px] shadow-xs touch-none"
              />
            ))}
          </div>
        )}

        {/* Empty Canvas Subtle Prompt */}
        {shapes.length === 0 && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-[11px] text-[var(--text-tertiary)]">
            {t.empty}
          </div>
        )}

        {/* Inline Double-Click Label Editor */}
        {editingShape && (
          <input
            type="text"
            autoFocus
            value={editingValue}
            style={computeEditInputStyle(editingShape)}
            onChange={(e) => setEditingValue(e.target.value)}
            onBlur={commitLabelEdit}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === 'Enter') {
                e.preventDefault();
                commitLabelEdit();
              } else if (e.key === 'Escape') {
                e.preventDefault();
                setEditingShapeId(null);
              }
            }}
            className="absolute z-20 px-2 text-center text-xs font-medium rounded-md bg-[var(--bg-elevated)] text-[var(--text-main)] border border-[var(--accent-primary)] focus:outline-none shadow-lg"
            placeholder={t.placeholder}
          />
        )}
      </div>

      {/* Subtle Bottom Canvas Height Resize Handle */}
      <div
        contentEditable={false}
        title={t.resizeCanvas}
        onPointerDown={(e) => {
          e.preventDefault();
          e.stopPropagation();
          beginPointerCapture(e.currentTarget, e.pointerId);
          lastMoveCoordRef.current = { x: e.clientX, y: e.clientY };
          dragRef.current = {
            kind: 'canvas-height',
            pointerId: e.pointerId,
            startClientY: e.clientY,
            originHeight: canvasHeight,
          };
        }}
        onPointerMove={(e) => applyPointerMove(e.clientX, e.clientY, e.pointerId)}
        onPointerUp={(e) => endPointerDrag(e.pointerId)}
        onPointerCancel={(e) => endPointerDrag(e.pointerId)}
        className="h-2.5 border-t border-white/[0.04] flex items-center justify-center cursor-ns-resize hover:bg-white/[0.04] transition touch-none"
      >
        <span className="w-8 h-0.5 rounded-full bg-white/[0.16]" />
      </div>
    </NodeViewWrapper>
  );
};
