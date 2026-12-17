import { getEditorTranslations } from '../../locales/editorLocale';
import type { AppLanguage } from '../../locales/language';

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
