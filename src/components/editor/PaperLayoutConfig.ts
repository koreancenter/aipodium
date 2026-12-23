export type PaperSizeId = 'a4' | 'a3' | 'a5' | 'b5' | 'letter' | 'legal';
export type PaperOrientation = 'portrait' | 'landscape';
export type PaperMarginId = 'narrow' | 'normal' | 'wide';
export type EditorSurfaceViewMode = 'continuous' | 'paper';
export type PaperTone = 'dark' | 'light';

export interface PaperSizeSpec {
  id: PaperSizeId;
  label: string;
  cssSize: string;
  widthMm: number;
  heightMm: number;
}

export interface PaperMarginSpec {
  id: PaperMarginId;
  label: string;
  marginMm: number;
}

export interface PaperLayoutSettings {
  viewMode: EditorSurfaceViewMode;
  paperSize: PaperSizeId;
  orientation: PaperOrientation;
  margin: PaperMarginId;
  paperTone: PaperTone;
  zoom: number; // 50 to 200
}

export const PAPER_LAYOUT_STORAGE_KEY = 'aipodium_paper_layout_v1';

export const PAPER_SIZE_SPECS: readonly PaperSizeSpec[] = [
  { id: 'a4', label: 'A4', cssSize: 'A4', widthMm: 210, heightMm: 297 },
  { id: 'a3', label: 'A3', cssSize: 'A3', widthMm: 297, heightMm: 420 },
  { id: 'a5', label: 'A5', cssSize: 'A5', widthMm: 148, heightMm: 210 },
  { id: 'b5', label: 'B5', cssSize: 'B5', widthMm: 176, heightMm: 250 },
  { id: 'letter', label: 'Letter', cssSize: 'letter', widthMm: 215.9, heightMm: 279.4 },
  { id: 'legal', label: 'Legal', cssSize: 'legal', widthMm: 215.9, heightMm: 355.6 },
] as const;

export const PAPER_MARGIN_SPECS: readonly PaperMarginSpec[] = [
  { id: 'narrow', label: '좁게', marginMm: 12 },
  { id: 'normal', label: '표준', marginMm: 20 },
  { id: 'wide', label: '넓게', marginMm: 30 },
] as const;

export const MIN_EDITOR_ZOOM = 50;
export const MAX_EDITOR_ZOOM = 200;
export const MM_TO_PX_96DPI = 96 / 25.4;

export function createDefaultPaperLayout(): PaperLayoutSettings {
  return {
    viewMode: 'continuous',
    paperSize: 'a4',
    orientation: 'portrait',
    margin: 'normal',
    paperTone: 'dark',
    zoom: 100,
  };
}

export function normalizePaperLayout(raw: unknown): PaperLayoutSettings {
  const def = createDefaultPaperLayout();
  if (!raw || typeof raw !== 'object') return def;
  const obj = raw as Record<string, any>;

  const viewMode: EditorSurfaceViewMode = obj.viewMode === 'paper' ? 'paper' : 'continuous';
  const paperSize: PaperSizeId = PAPER_SIZE_SPECS.some((s) => s.id === obj.paperSize)
    ? obj.paperSize
    : 'a4';
  const orientation: PaperOrientation = obj.orientation === 'landscape' ? 'landscape' : 'portrait';
  const margin: PaperMarginId = PAPER_MARGIN_SPECS.some((m) => m.id === obj.margin)
    ? obj.margin
    : 'normal';
  const paperTone: PaperTone = obj.paperTone === 'light' ? 'light' : 'dark';
  const rawZoom = Number(obj.zoom);
  const zoom = Number.isFinite(rawZoom)
    ? Math.max(MIN_EDITOR_ZOOM, Math.min(MAX_EDITOR_ZOOM, Math.round(rawZoom)))
    : 100;

  return { viewMode, paperSize, orientation, margin, paperTone, zoom };
}

export function getPaperSizeSpec(id: PaperSizeId): PaperSizeSpec {
  return PAPER_SIZE_SPECS.find((s) => s.id === id) || PAPER_SIZE_SPECS[0];
}

export function getPaperMarginSpec(id: PaperMarginId): PaperMarginSpec {
  return PAPER_MARGIN_SPECS.find((m) => m.id === id) || PAPER_MARGIN_SPECS[1];
}

export function getEffectivePaperDimensionsMm(settings: PaperLayoutSettings): {
  widthMm: number;
  heightMm: number;
  marginMm: number;
} {
  const spec = getPaperSizeSpec(settings.paperSize);
  const marginSpec = getPaperMarginSpec(settings.margin);
  if (settings.orientation === 'landscape') {
    return {
      widthMm: spec.heightMm,
      heightMm: spec.widthMm,
      marginMm: marginSpec.marginMm,
    };
  }
  return {
    widthMm: spec.widthMm,
    heightMm: spec.heightMm,
    marginMm: marginSpec.marginMm,
  };
}

export function mmToPx(mm: number): number {
  return Math.round(mm * MM_TO_PX_96DPI);
}

export function buildDynamicPrintPageCss(settings: PaperLayoutSettings): string {
  const spec = getPaperSizeSpec(settings.paperSize);
  const marginSpec = getPaperMarginSpec(settings.margin);
  return `@media print { @page { size: ${spec.cssSize} ${settings.orientation}; margin: ${marginSpec.marginMm}mm; } }`;
}

export function loadPaperLayout(): PaperLayoutSettings {
  try {
    if (typeof localStorage === 'undefined') return createDefaultPaperLayout();
    const raw = localStorage.getItem(PAPER_LAYOUT_STORAGE_KEY);
    if (!raw) return createDefaultPaperLayout();
    return normalizePaperLayout(JSON.parse(raw));
  } catch {
    return createDefaultPaperLayout();
  }
}

export function savePaperLayout(settings: PaperLayoutSettings): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(PAPER_LAYOUT_STORAGE_KEY, JSON.stringify(settings));
  } catch {}
}
