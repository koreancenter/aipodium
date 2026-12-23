/**
 * Consolidates Lexical Memo Editor ('대화 에디터'), Vibe Canvas ('바이브 캔버스'),
 * Table helpers, and Freeform drawing overlay into a single controlled component.
 */

import React, { useState, useCallback, useRef, useEffect, useMemo, Suspense } from 'react';
import {
  Undo2,
  Redo2,
  Heading1,
  Heading2,
  Heading3,
  Bold,
  Italic,
  Strikethrough,
  Code,
  List,
  ListOrdered,
  CheckSquare,
  Quote,
  Table as TableIcon,
  Minus,
  Bot,
  MoveHorizontal,
  PenLine,
  BookOpen,
  PenTool,
  Maximize2,
  Minimize2,
  ChevronDown,
  Check,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  IndentIncrease,
  IndentDecrease,
  Highlighter,
  Shapes,
  ImagePlus,
  Info,
  Sigma,
  Scissors,
  BarChart3,
  GripVertical,
  ExternalLink,
  RotateCcw,
  FileText,
  ZoomIn,
  ZoomOut,
  ListTree,
  Map as MapIcon,
  AlignVerticalSpaceAround,
  Type,
  ALargeSmall,
  SlidersHorizontal,
  LayoutGrid,
  Search,
  Pin,
  PinOff
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useOptionalEditorEventBus } from '../../context/EditorEventBusContext';
import { getEditorTranslations } from '../../locales/editorLocale';
import { FreeformDrawingOverlay } from './FreeformDrawingOverlay';
import { TableGridPicker } from './TableGridPicker';
import { FloatingToolbarWindow } from './FloatingToolbarWindow';
import {
  type PaperLayoutSettings,
  PAPER_SIZE_SPECS,
  PAPER_MARGIN_SPECS,
  MIN_EDITOR_ZOOM,
  MAX_EDITOR_ZOOM,
  getPaperSizeSpec,
  buildDynamicPrintPageCss,
  loadPaperLayout,
  savePaperLayout,
} from './PaperLayoutConfig';
import {
  type ToolbarGroupId,
  type ToolbarLayoutState,
  DEFAULT_TOOLBAR_ORDER,
  TOOLBAR_GROUP_LABELS,
  createDefaultToolbarLayout,
  loadToolbarLayout,
  saveToolbarLayout,
  reorderToolbarGroups,
} from './ToolbarModuleManager';
import type { LexicalEditorRef, ActiveEditorFormats } from './LexicalEditorEngine';
import type { EditorLocationInfo } from './lexical/LineGutterPlugin';
import type { QuickJumpMode } from './lexical/QuickJumpPlugin';
import { getDefaultDiagramShapes, DIAGRAM_DEFAULT_HEIGHT } from './diagramDefaults';
import { renderMarkdownToHtml as defaultRenderMarkdownToHtml } from '../../utils/markdownParser';
import { ACCEPTED_IMAGE_INPUT_ACCEPT, processImageOrSvgFile } from '../../utils/imageUploadHelper';
import type { EditorSelectionContext } from '../../types';
import { DOCUMENT_SKY_COLOR } from '../../config/documentColors';

const OptimizedEditor = React.lazy(() =>
  import('./OptimizedEditor').then((module) => ({ default: module.OptimizedEditor }))
);

export type VibeFontFamilyId =
  | 'sans'
  | 'serif'
  | 'noto-sans-kr'
  | 'gowun-batang'
  | 'ibm-plex-kr'
  | 'inter'
  | 'merriweather'
  | 'playfair'
  | 'lora'
  | 'source-sans'
  | 'noto-sans-jp'
  | 'noto-serif-jp'
  | 'noto-sans-sc'
  | 'noto-serif-sc'
  | 'noto-sans-tc'
  | 'mono'
  | 'fira-code'
  | 'ibm-plex-mono';

export type VibeFontCategory = 'ko' | 'en' | 'cjk' | 'mono';

export interface VibeFontPreset {
  id: VibeFontFamilyId;
  label: string;
  category: VibeFontCategory;
  sample: string;
  stack: string;
  googleFontHref?: string;
}

export const VIBE_FONT_CATEGORIES: readonly { id: VibeFontCategory; label: string }[] = [
  { id: 'ko', label: '한국어' },
  { id: 'en', label: '영문' },
  { id: 'cjk', label: '일본어 · 중국어' },
  { id: 'mono', label: '고정폭' },
] as const;

export const VIBE_FONT_PRESETS: VibeFontPreset[] = [
  // 한국어
  {
    id: 'sans',
    label: '산세리프',
    category: 'ko',
    sample: '가',
    stack: "'Pretendard', -apple-system, BlinkMacSystemFont, sans-serif",
  },
  {
    id: 'serif',
    label: '명조',
    category: 'ko',
    sample: '가',
    stack: "'Noto Serif KR', 'Batang', Georgia, serif",
    googleFontHref: 'https://fonts.googleapis.com/css2?family=Noto+Serif+KR:wght@400;600;700&display=swap',
  },
  {
    id: 'noto-sans-kr',
    label: '노토 산스',
    category: 'ko',
    sample: '가',
    stack: "'Noto Sans KR', 'Pretendard', sans-serif",
    googleFontHref: 'https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;500;700&display=swap',
  },
  {
    id: 'gowun-batang',
    label: '고운 바탕',
    category: 'ko',
    sample: '가',
    stack: "'Gowun Batang', 'Noto Serif KR', serif",
    googleFontHref: 'https://fonts.googleapis.com/css2?family=Gowun+Batang:wght@400;700&display=swap',
  },
  {
    id: 'ibm-plex-kr',
    label: 'IBM 플렉스 산스',
    category: 'ko',
    sample: '가',
    stack: "'IBM Plex Sans KR', 'Pretendard', sans-serif",
    googleFontHref: 'https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+KR:wght@400;500;600;700&display=swap',
  },

  // 영문
  {
    id: 'inter',
    label: 'Inter',
    category: 'en',
    sample: 'Aa',
    stack: "'Inter', 'Pretendard', -apple-system, sans-serif",
  },
  {
    id: 'source-sans',
    label: 'Source Sans 3',
    category: 'en',
    sample: 'Aa',
    stack: "'Source Sans 3', 'Pretendard', sans-serif",
    googleFontHref: 'https://fonts.googleapis.com/css2?family=Source+Sans+3:wght@400;500;600;700&display=swap',
  },
  {
    id: 'merriweather',
    label: 'Merriweather',
    category: 'en',
    sample: 'Aa',
    stack: "'Merriweather', 'Noto Serif KR', Georgia, serif",
    googleFontHref: 'https://fonts.googleapis.com/css2?family=Merriweather:wght@400;700&display=swap',
  },
  {
    id: 'lora',
    label: 'Lora',
    category: 'en',
    sample: 'Aa',
    stack: "'Lora', 'Noto Serif KR', Georgia, serif",
    googleFontHref: 'https://fonts.googleapis.com/css2?family=Lora:wght@400;500;600;700&display=swap',
  },
  {
    id: 'playfair',
    label: 'Playfair Display',
    category: 'en',
    sample: 'Aa',
    stack: "'Playfair Display', 'Noto Serif KR', Georgia, serif",
    googleFontHref: 'https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;600;700&display=swap',
  },

  // 일본어 · 중국어 (CJK)
  {
    id: 'noto-sans-jp',
    label: '일본어 고딕',
    category: 'cjk',
    sample: 'あ',
    stack: "'Noto Sans JP', 'Hiragino Sans', 'Yu Gothic', sans-serif",
    googleFontHref: 'https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@400;500;700&display=swap',
  },
  {
    id: 'noto-serif-jp',
    label: '일본어 명조',
    category: 'cjk',
    sample: 'あ',
    stack: "'Noto Serif JP', 'Hiragino Mincho ProN', serif",
    googleFontHref: 'https://fonts.googleapis.com/css2?family=Noto+Serif+JP:wght@400;600;700&display=swap',
  },
  {
    id: 'noto-sans-sc',
    label: '중국어 간체 고딕',
    category: 'cjk',
    sample: '汉',
    stack: "'Noto Sans SC', 'PingFang SC', 'Microsoft YaHei', sans-serif",
    googleFontHref: 'https://fonts.googleapis.com/css2?family=Noto+Sans+SC:wght@400;500;700&display=swap',
  },
  {
    id: 'noto-serif-sc',
    label: '중국어 간체 명조',
    category: 'cjk',
    sample: '汉',
    stack: "'Noto Serif SC', 'Songti SC', serif",
    googleFontHref: 'https://fonts.googleapis.com/css2?family=Noto+Serif+SC:wght@400;600;700&display=swap',
  },
  {
    id: 'noto-sans-tc',
    label: '중국어 번체 고딕',
    category: 'cjk',
    sample: '漢',
    stack: "'Noto Sans TC', 'PingFang TC', 'Microsoft JhengHei', sans-serif",
    googleFontHref: 'https://fonts.googleapis.com/css2?family=Noto+Sans+TC:wght@400;500;700&display=swap',
  },

  // 고정폭
  {
    id: 'mono',
    label: '모노',
    category: 'mono',
    sample: '</>',
    stack: "'JetBrains Mono', 'Fira Code', monospace",
  },
  {
    id: 'fira-code',
    label: 'Fira Code',
    category: 'mono',
    sample: '</>',
    stack: "'Fira Code', 'JetBrains Mono', monospace",
    googleFontHref: 'https://fonts.googleapis.com/css2?family=Fira+Code:wght@400;500;600&display=swap',
  },
  {
    id: 'ibm-plex-mono',
    label: 'IBM Plex Mono',
    category: 'mono',
    sample: '</>',
    stack: "'IBM Plex Mono', 'JetBrains Mono', monospace",
    googleFontHref: 'https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;600&display=swap',
  },
];

export const VIBE_FONT_SIZES = [13, 14, 16, 18, 20] as const;

export const VIBE_LINE_HEIGHT_PRESETS = [
  { value: 1.45, label: '조밀' },
  { value: 1.7, label: '표준' },
  { value: 1.95, label: '여유' },
] as const;

export const VIBE_FONT_FAMILY_STORAGE_KEY = 'aipodium_vibe_font_family';
export const VIBE_FONT_SIZE_STORAGE_KEY = 'aipodium_vibe_font_size';
export const VIBE_LINE_HEIGHT_STORAGE_KEY = 'aipodium_vibe_line_height';

export interface VibeColorSwatch {
  id: string;
  label: string;
  value: string;
}

export const VIBE_TEXT_COLORS: VibeColorSwatch[] = [
  { id: 'default', label: '기본', value: 'inherit' },
  { id: 'slate', label: '슬레이트', value: '#94A3B8' },
  { id: 'sky', label: '스카이', value: DOCUMENT_SKY_COLOR },
  { id: 'emerald', label: '에메랄드', value: '#34D399' },
  { id: 'amber', label: '앰버', value: '#FBBF24' },
  { id: 'rose', label: '로즈', value: '#FB7185' },
];

export const VIBE_TEXT_HIGHLIGHTS: VibeColorSwatch[] = [
  { id: 'none', label: '없음', value: 'none' },
  { id: 'soft-blue', label: '소프트 블루', value: 'rgba(56, 189, 248, 0.18)' },
  { id: 'mint', label: '민트', value: 'rgba(52, 211, 153, 0.18)' },
  { id: 'warm-amber', label: '웜 앰버', value: 'rgba(251, 191, 36, 0.20)' },
  { id: 'rose', label: '로즈', value: 'rgba(251, 113, 133, 0.18)' },
];

function normalizeCssColorForCompare(raw: string | null | undefined): string {
  if (!raw) return '';
  const cleaned = raw.trim().toLowerCase().replace(/\s+/g, '');
  const hexMap: Record<string, string> = {
    '#94a3b8': 'rgb(148,163,184)',
    [DOCUMENT_SKY_COLOR.toLowerCase()]: 'rgb(56,189,248)',
    '#34d399': 'rgb(52,211,153)',
    '#fbbf24': 'rgb(251,191,36)',
    '#fb7185': 'rgb(251,113,133)',
  };
  return hexMap[cleaned] || cleaned;
}

export interface DocumentTextStats {
  charWithSpaces: number;
  charWithoutSpaces: number;
  wordCount: number;
  readingMinutes: number;
}

export function computeDocumentTextStats(rawValue: string | null | undefined): DocumentTextStats {
  if (!rawValue) {
    return { charWithSpaces: 0, charWithoutSpaces: 0, wordCount: 0, readingMinutes: 1 };
  }

  let text = String(rawValue).replace(/\r\n?/g, '\n');

  // Remove embedded images (including base64 drawings & resized <img> tags), diagram JSON fences, and page-break markers
  text = text.replace(/```(?:vibe-)?diagram\n[\s\S]*?```/gi, '');
  text = text.replace(/!\[[^\]]*\]\([^)]*\)/g, '');
  text = text.replace(/<img\b[^>]*>/gi, '');
  text = text.replace(/<div\b[^>]*class=["'][^"']*\bvibe-page-break\b[^"']*["'][^>]*>\s*<\/div>/gi, '');

  // Strip HTML tags while preserving inner prose text
  text = text.replace(/<br\s*\/?>/gi, '\n');
  text = text.replace(/<\/?(?:p|div|h[1-6]|li|blockquote|span|mark|strong|em|del|ins|sub|sup|kbd|a|code|pre|table|thead|tbody|tr|th|td)\b[^>]*>/gi, '');

  // Keep link labels, strip URLs
  text = text.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1');

  // Strip fenced code block delimiters and block-level Markdown syntax prefixes
  text = text.replace(/^```[^\n]*$/gm, '');
  text = text.replace(/^\s{0,3}#{1,6}\s+/gm, '');
  text = text.replace(/^\s*>\s*(?:\[!(?:NOTE|TIP|WARNING|IMPORTANT|CAUTION)\]\s*)?/gim, '');
  text = text.replace(/^\s*[-*+]\s+(?:\[[ xX]\]\s+)?/gm, '');
  text = text.replace(/^\s*\d+[.)]\s+/gm, '');
  text = text.replace(/^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/gm, '');

  // Strip inline emphasis/code/highlight markers
  text = text.replace(/(\*\*|__|~~|==|`)/g, '');
  text = text.replace(/(^|[\s(])\*([^*\n]+)\*([\s).,!?]|$)/g, '$1$2$3');

  const trimmed = text.trim();
  if (!trimmed) {
    return { charWithSpaces: 0, charWithoutSpaces: 0, wordCount: 0, readingMinutes: 1 };
  }

  const charWithSpaces = trimmed.replace(/\n+/g, '').length;
  const charWithoutSpaces = trimmed.replace(/\s+/g, '').length;
  const wordCount = trimmed.split(/\s+/).filter(Boolean).length;
  const readingMinutes = Math.max(1, Math.ceil(charWithoutSpaces / 500));

  return {
    charWithSpaces,
    charWithoutSpaces,
    wordCount,
    readingMinutes,
  };
}

export type EditorViewMode = 'wysiwyg' | 'vibe-canvas' | 'edit';

export function normalizeUnifiedEditorMode(rawMode: string | null | undefined): string {
  if (!rawMode) return 'wysiwyg';
  if (rawMode === 'vibe' || rawMode === 'vibe-canvas') return 'vibe-canvas';
  if (rawMode === 'edit') return 'edit';
  if (rawMode === 'preview') return 'preview';
  return 'wysiwyg';
}

export interface UnifiedEditorRef {
  applyFormat: (action: string) => void;
  focus?: () => void;
  getMode?: () => string;
  setMode?: (mode: string) => void;
}

export interface UnifiedEditorProps {
  value: string;
  onChange: (newValue: string) => void;
  mode: 'wysiwyg' | 'vibe-canvas' | 'markdown' | string;
  onModeChange?: (mode: 'wysiwyg' | 'vibe-canvas' | 'markdown' | string) => void;
  readOnly?: boolean;
  fontSize?: number;
  theme?: string;
  onSave?: (content: string) => void;
  onCursorActivity?: (meta: { line: number; col: number; wordCount: number }) => void;

  // Extended optional properties for rich IDE workspace integration
  placeholder?: string;
  renderMarkdownToHtml?: (md: string) => string;
  onFocus?: () => void;
  onSelectionChange?: (selection: EditorSelectionContext | null) => void;
  editorRef?: React.RefObject<HTMLTextAreaElement | null>;
  tiptapRef?: React.Ref<LexicalEditorRef>;
  ref?: React.Ref<UnifiedEditorRef>;
  apiRef?: React.Ref<UnifiedEditorRef>;
  isDrawingOpen?: boolean;
  onToggleDrawing?: () => void;
  onCloseDrawing?: () => void;
  showTablePicker?: boolean;
  onCloseTablePicker?: () => void;
  tableAnchorRef?: React.RefObject<HTMLElement | null>;
  onInsertTable?: (rows: number, cols: number) => void;
  onToast?: (message: string, type?: 'info' | 'warn' | 'error' | 'success') => void;
  className?: string;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
  showLineNumbers?: boolean;
  showIndentGuides?: boolean;
  showStickyScroll?: boolean;
  quickJumpRequest?: { mode: QuickJumpMode; nonce: number } | null;

  // AI Settings props for client-side direct AI features
  activeProvider?: 'cloud' | 'local-pc' | 'local-server' | 'webllm';
  localEndpoint?: string;
  selectedModel?: string;
  onOpenInlineModelSettings?: () => void;
  cloudApiKey?: string;
  apiKeys?: Record<string, string>;
}

export const UnifiedEditor: React.FC<UnifiedEditorProps> = (props) => {
  const { language } = useLanguage();
  const et = getEditorTranslations(language);
  const eventBus = useOptionalEditorEventBus();
  const {
    value,
    onChange,
    mode,
    onModeChange,
    readOnly = false,
    fontSize = 13,
    theme,
    onSave,
    onCursorActivity,
    placeholder = et.defaultPlaceholder || "내용을 입력하거나 '/'를 눌러 블록을 추가하세요...",
    renderMarkdownToHtml = defaultRenderMarkdownToHtml,
    onFocus,
    onSelectionChange,
    editorRef,
    tiptapRef,
    ref,
    apiRef,
    isDrawingOpen = false,
    onToggleDrawing,
    onCloseDrawing,
    showTablePicker = false,
    onCloseTablePicker,
    tableAnchorRef,
    onInsertTable,
    onToast,
    className = '',
    isFullscreen = false,
    onToggleFullscreen,
    showLineNumbers: externalShowLineNumbers,
    showIndentGuides: externalShowIndentGuides,
    showStickyScroll: externalShowStickyScroll,
    quickJumpRequest,
    activeProvider,
    localEndpoint,
    selectedModel,
    onOpenInlineModelSettings,
    cloudApiKey,
    apiKeys,
  } = props;
  const [internalMode, setInternalMode] = useState<string>(() => normalizeUnifiedEditorMode(mode));
  const isRichTextMode = internalMode === 'wysiwyg' || internalMode === 'vibe-canvas';
  const isVibeCanvasMode = internalMode === 'vibe-canvas';
  const [canvasWidth, setCanvasWidth] = useState<'standard' | 'wide' | 'full'>('wide');
  const [toolbarLayout, setToolbarLayout] = useState<ToolbarLayoutState>(() => loadToolbarLayout());
  const [draggingGroupId, setDraggingGroupId] = useState<ToolbarGroupId | null>(null);
  const [paperLayout, setPaperLayout] = useState<PaperLayoutSettings>(() => loadPaperLayout());
  const [paperPopoverOpen, setPaperPopoverOpen] = useState(false);
  const [paperPopoverPos, setPaperPopoverPos] = useState<{ top: number; left: number }>({ top: 40, left: 240 });
  const [showOutline, setShowOutline] = useState<boolean>(() => {
    try {
      return localStorage.getItem('aipodium_editor_outline_open') === 'true';
    } catch {
      return false;
    }
  });
  const [showMinimap, setShowMinimap] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('aipodium_editor_minimap_open');
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });
  const [typewriterScroll, setTypewriterScroll] = useState<boolean>(() => {
    try {
      return localStorage.getItem('aipodium_editor_typewriter_scroll') === 'true';
    } catch {
      return false;
    }
  });
  const [isFindReplaceOpen, setIsFindReplaceOpen] = useState(false);
  const [internalShowLineNumbers] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('aipodium_editor_line_numbers');
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });
  const effectiveShowLineNumbers =
    externalShowLineNumbers !== undefined ? externalShowLineNumbers : internalShowLineNumbers;
  const effectiveShowIndentGuides =
    externalShowIndentGuides !== undefined ? externalShowIndentGuides : true;
  const effectiveShowStickyScroll =
    externalShowStickyScroll !== undefined ? externalShowStickyScroll : true;
  const [quickJumpMode, setQuickJumpMode] = useState<QuickJumpMode | null>(null);
  const [locationInfo, setLocationInfo] = useState<EditorLocationInfo>({
    currentLine: 1,
    totalLines: 1,
    currentPage: 1,
    totalPages: 1,
  });

  useEffect(() => {
    if (quickJumpRequest) {
      setQuickJumpMode(quickJumpRequest.mode);
    }
  }, [quickJumpRequest]);
  const [modulesPopoverOpen, setModulesPopoverOpen] = useState(false);
  const [modulesPopoverPos, setModulesPopoverPos] = useState<{ top: number; left: number }>({ top: 40, left: 260 });
  const modulesTriggerRef = useRef<HTMLButtonElement | null>(null);
  const modulesPopoverRef = useRef<HTMLDivElement | null>(null);
  const paperTriggerRef = useRef<HTMLButtonElement | null>(null);
  const paperPopoverRef = useRef<HTMLDivElement | null>(null);
  const [vibeFontFamily, setVibeFontFamily] = useState<VibeFontFamilyId>(() => {
    try {
      const saved = localStorage.getItem(VIBE_FONT_FAMILY_STORAGE_KEY);
      if (saved && VIBE_FONT_PRESETS.some((p) => p.id === saved)) {
        return saved as VibeFontFamilyId;
      }
    } catch {}
    return 'sans';
  });
  const [vibeFontSize, setVibeFontSize] = useState<number>(() => {
    try {
      const migrated = localStorage.getItem('aipodium_vibe_font_size_migrated');
      const saved = localStorage.getItem(VIBE_FONT_SIZE_STORAGE_KEY);
      if (migrated !== '13') {
        localStorage.setItem('aipodium_vibe_font_size_migrated', '13');
        if (!saved || Number(saved) === 16) {
          localStorage.setItem(VIBE_FONT_SIZE_STORAGE_KEY, '13');
          return 13;
        }
      }
      if (saved) {
        const parsed = Number(saved);
        if (parsed === 13 || parsed === 14 || parsed === 16 || parsed === 18 || parsed === 20) {
          return parsed;
        }
      }
    } catch {}
    return 13;
  });
  const [vibeLineHeight, setVibeLineHeight] = useState<number>(() => {
    try {
      const saved = localStorage.getItem(VIBE_LINE_HEIGHT_STORAGE_KEY);
      if (saved) {
        const parsed = Number(saved);
        if (parsed === 1.45 || parsed === 1.7 || parsed === 1.95) {
          return parsed;
        }
        if (parsed === 1.55) return 1.45;
        if (parsed === 1.85) return 1.95;
      }
    } catch {}
    return 1.7;
  });
  const [openTypographyMenu, setOpenTypographyMenu] = useState<'font' | 'size' | 'lineHeight' | null>(null);
  const [typographyPopoverPos, setTypographyPopoverPos] = useState<{ top: number; left: number }>({ top: 40, left: 12 });
  const [colorPopoverOpen, setColorPopoverOpen] = useState<boolean>(false);
  const [colorPopoverPos, setColorPopoverPos] = useState<{ top: number; left: number }>({ top: 40, left: 160 });
  const typographyMenuRef = useRef<HTMLDivElement | null>(null);
  const typographyPopoverRef = useRef<HTMLDivElement | null>(null);
  const fontTriggerRef = useRef<HTMLButtonElement | null>(null);
  const sizeTriggerRef = useRef<HTMLButtonElement | null>(null);
  const lineHeightTriggerRef = useRef<HTMLButtonElement | null>(null);
  const colorButtonRef = useRef<HTMLButtonElement | null>(null);
  const colorPopoverRef = useRef<HTMLDivElement | null>(null);
  const prevPropFontSizeRef = useRef<number>(fontSize);
  const [internalDrawingOpen, setInternalDrawingOpen] = useState<boolean>(isDrawingOpen);
  const [internalFullscreen, setInternalFullscreen] = useState<boolean>(isFullscreen);
  const [activeFormats, setActiveFormats] = useState<ActiveEditorFormats>({
    h1: false,
    h2: false,
    h3: false,
    bold: false,
    italic: false,
    strike: false,
    code: false,
    bullet: false,
    number: false,
    task: false,
    quote: false,
    table: false,
    textAlign: 'left',
    indentLevel: 0,
    textColor: null,
    textHighlight: null,
    canUndo: false,
    canRedo: false,
  });
  const internalEditorRef = useRef<HTMLTextAreaElement | null>(null);
  const internalTiptapRef = useRef<LexicalEditorRef | null>(null);
  const markdownImageInputRef = useRef<HTMLInputElement | null>(null);
  const editorContainerRef = useRef<HTMLDivElement | null>(null);
  const docStats = useMemo(() => computeDocumentTextStats(value), [value]);

  const activeEditorRef = editorRef || internalEditorRef;

  const handleSelectionUpdate = useCallback(
    (rawSel: EditorSelectionContext | null) => {
      const sel: EditorSelectionContext | null = rawSel
        ? {
            ...rawSel,
            from: rawSel.from ?? rawSel.startOffset,
            to: rawSel.to ?? rawSel.endOffset,
            startOffset: rawSel.startOffset ?? rawSel.from,
            endOffset: rawSel.endOffset ?? rawSel.to,
            blockType: rawSel.blockType || 'paragraph',
          }
        : null;
      eventBus?.publishSelection(sel);
      onSelectionChange?.(sel);
    },
    [onSelectionChange, eventBus]
  );

  // Sync internal drawing state with incoming props
  useEffect(() => {
    setInternalDrawingOpen(isDrawingOpen);
  }, [isDrawingOpen]);

  // Sync internal fullscreen state with incoming props
  useEffect(() => {
    setInternalFullscreen(isFullscreen);
  }, [isFullscreen]);

  const activeDrawing = onToggleDrawing ? isDrawingOpen : internalDrawingOpen;
  const activeFullscreen = onToggleFullscreen ? isFullscreen : internalFullscreen;

  const handleToggleDrawing = useCallback(() => {
    if (onToggleDrawing) {
      onToggleDrawing();
    } else {
      setInternalDrawingOpen((prev) => !prev);
    }
  }, [onToggleDrawing]);

  const handleToggleFullscreen = useCallback(() => {
    if (onToggleFullscreen) {
      onToggleFullscreen();
    } else {
      setInternalFullscreen((prev) => !prev);
    }
  }, [onToggleFullscreen]);

  const handleToggleCanvasWidth = useCallback(() => {
    setCanvasWidth((prev) => (prev === 'wide' ? 'full' : prev === 'full' ? 'standard' : 'wide'));
  }, []);

  useEffect(() => {
    saveToolbarLayout(toolbarLayout);
  }, [toolbarLayout]);

  useEffect(() => {
    savePaperLayout(paperLayout);
    if (typeof document !== 'undefined') {
      const styleId = 'vibe-dynamic-page-style';
      let styleEl = document.getElementById(styleId) as HTMLStyleElement | null;
      if (!styleEl) {
        styleEl = document.createElement('style');
        styleEl.id = styleId;
        document.head.appendChild(styleEl);
      }
      styleEl.textContent = buildDynamicPrintPageCss(paperLayout);
    }
  }, [paperLayout]);

  useEffect(() => {
    if (!paperPopoverOpen && !modulesPopoverOpen) return;
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as globalThis.Node;
      if (
        paperPopoverOpen &&
        paperPopoverRef.current &&
        !paperPopoverRef.current.contains(target) &&
        (!paperTriggerRef.current || !paperTriggerRef.current.contains(target))
      ) {
        setPaperPopoverOpen(false);
      }
      if (
        modulesPopoverOpen &&
        modulesPopoverRef.current &&
        !modulesPopoverRef.current.contains(target) &&
        (!modulesTriggerRef.current || !modulesTriggerRef.current.contains(target))
      ) {
        setModulesPopoverOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPaperPopoverOpen(false);
        setModulesPopoverOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [paperPopoverOpen, modulesPopoverOpen]);

  const handleToggleModulesPopover = useCallback(() => {
    setOpenTypographyMenu(null);
    setColorPopoverOpen(false);
    setPaperPopoverOpen(false);
    setModulesPopoverOpen((prev) => {
      const next = !prev;
      if (next && modulesTriggerRef.current && editorContainerRef.current) {
        const btnRect = modulesTriggerRef.current.getBoundingClientRect();
        const containerRect = editorContainerRef.current.getBoundingClientRect();
        const popoverWidth = 208;
        const maxLeft = Math.max(8, containerRect.width - popoverWidth - 8);
        const left = Math.min(Math.max(8, btnRect.left - containerRect.left), maxLeft);
        const top = Math.max(36, btnRect.bottom - containerRect.top + 4);
        setModulesPopoverPos({ top, left });
      }
      return next;
    });
  }, []);

  const handleTogglePaperViewMode = useCallback(() => {
    setPaperPopoverOpen(false);
    setPaperLayout((prev) => ({
      ...prev,
      viewMode: prev.viewMode === 'paper' ? 'continuous' : 'paper',
    }));
  }, []);

  const handleTogglePaperPopover = useCallback(() => {
    setOpenTypographyMenu(null);
    setColorPopoverOpen(false);
    setPaperPopoverOpen((prev) => {
      const next = !prev;
      if (next && paperTriggerRef.current && editorContainerRef.current) {
        const btnRect = paperTriggerRef.current.getBoundingClientRect();
        const containerRect = editorContainerRef.current.getBoundingClientRect();
        const popoverWidth = 256;
        const maxLeft = Math.max(8, containerRect.width - popoverWidth - 8);
        const left = Math.min(Math.max(8, btnRect.left - containerRect.left), maxLeft);
        const top = Math.max(36, btnRect.bottom - containerRect.top + 4);
        setPaperPopoverPos({ top, left });
      }
      return next;
    });
  }, []);

  const handleAdjustZoom = useCallback((delta: number) => {
    setPaperLayout((prev) => ({
      ...prev,
      zoom: Math.max(MIN_EDITOR_ZOOM, Math.min(MAX_EDITOR_ZOOM, prev.zoom + delta)),
    }));
  }, []);

  const handleToggleOutline = useCallback(() => {
    setShowOutline((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('aipodium_editor_outline_open', String(next));
      } catch {}
      return next;
    });
  }, []);

  const handleToggleMinimap = useCallback(() => {
    setShowMinimap((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('aipodium_editor_minimap_open', String(next));
      } catch {}
      return next;
    });
  }, []);

  const handleToggleTypewriterScroll = useCallback(() => {
    setTypewriterScroll((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('aipodium_editor_typewriter_scroll', String(next));
      } catch {}
      return next;
    });
  }, []);

  const handleUndockGroup = useCallback((groupId: ToolbarGroupId, anchorRect?: DOMRect) => {
    const x = anchorRect ? Math.max(16, Math.min(window.innerWidth - 280, Math.round(anchorRect.left))) : 120;
    const y = anchorRect ? Math.max(84, Math.round(anchorRect.bottom + 14)) : 120;
    setToolbarLayout((prev) => ({
      ...prev,
      floating: {
        ...prev.floating,
        [groupId]: { x, y, collapsed: false },
      },
    }));
  }, []);

  const handleDockGroup = useCallback((groupId: ToolbarGroupId) => {
    setToolbarLayout((prev) => {
      const nextFloating = { ...prev.floating };
      delete nextFloating[groupId];
      return { ...prev, floating: nextFloating };
    });
  }, []);

  const handleMoveFloatingGroup = useCallback((groupId: ToolbarGroupId, pos: { x: number; y: number }) => {
    setToolbarLayout((prev) => ({
      ...prev,
      floating: {
        ...prev.floating,
        [groupId]: {
          ...(prev.floating[groupId] || {}),
          x: pos.x,
          y: pos.y,
        },
      },
    }));
  }, []);

  const handleToggleFloatingCollapse = useCallback((groupId: ToolbarGroupId) => {
    setToolbarLayout((prev) => {
      const current = prev.floating[groupId];
      if (!current) return prev;
      return {
        ...prev,
        floating: {
          ...prev.floating,
          [groupId]: { ...current, collapsed: !current.collapsed },
        },
      };
    });
  }, []);

  const handleResetToolbarLayout = useCallback(() => {
    setToolbarLayout(createDefaultToolbarLayout());
  }, []);

  const isToolbarCustomized =
    Object.keys(toolbarLayout.floating).length > 0 ||
    toolbarLayout.order.some((id, idx) => id !== DEFAULT_TOOLBAR_ORDER[idx]);

  const canvasMaxWidthClass =
    canvasWidth === 'full' ? 'max-w-none' : canvasWidth === 'wide' ? 'max-w-5xl' : 'max-w-3xl';

  // Keep internal mode in sync with incoming mode prop
  useEffect(() => {
    const normalized = normalizeUnifiedEditorMode(mode);
    if (normalized !== internalMode) {
      setInternalMode(normalized);
      if (normalized !== 'vibe-canvas') {
        setOpenTypographyMenu(null);
        setColorPopoverOpen(false);
      }
    }
  }, [mode, internalMode]);

  // Persist editorial typography presets and keep global menu changes synced if adjusted
  useEffect(() => {
    if (prevPropFontSizeRef.current !== fontSize) {
      prevPropFontSizeRef.current = fontSize;
      if (fontSize >= 12 && fontSize <= 22) {
        setVibeFontSize(fontSize);
      }
    }
  }, [fontSize]);

  useEffect(() => {
    try {
      localStorage.setItem(VIBE_FONT_FAMILY_STORAGE_KEY, vibeFontFamily);
    } catch {}
    if (typeof document !== 'undefined') {
      const preset = VIBE_FONT_PRESETS.find((p) => p.id === vibeFontFamily);
      if (preset?.googleFontHref) {
        const linkId = `vibe-google-font-${preset.id}`;
        if (!document.getElementById(linkId)) {
          const link = document.createElement('link');
          link.id = linkId;
          link.rel = 'stylesheet';
          link.href = preset.googleFontHref;
          document.head.appendChild(link);
        }
      }
    }
  }, [vibeFontFamily]);

  useEffect(() => {
    try {
      localStorage.setItem(VIBE_FONT_SIZE_STORAGE_KEY, String(vibeFontSize));
    } catch {}
  }, [vibeFontSize]);

  useEffect(() => {
    try {
      localStorage.setItem(VIBE_LINE_HEIGHT_STORAGE_KEY, String(vibeLineHeight));
    } catch {}
  }, [vibeLineHeight]);

  useEffect(() => {
    if (!openTypographyMenu && !colorPopoverOpen) return;
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as globalThis.Node;
      if (
        openTypographyMenu &&
        (!typographyMenuRef.current || !typographyMenuRef.current.contains(target)) &&
        (!typographyPopoverRef.current || !typographyPopoverRef.current.contains(target))
      ) {
        setOpenTypographyMenu(null);
      }
      if (
        colorPopoverOpen &&
        colorPopoverRef.current &&
        !colorPopoverRef.current.contains(target) &&
        (!colorButtonRef.current || !colorButtonRef.current.contains(target))
      ) {
        setColorPopoverOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenTypographyMenu(null);
        setColorPopoverOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [openTypographyMenu, colorPopoverOpen]);

  const handleToggleTypographyMenu = useCallback((menu: 'font' | 'size' | 'lineHeight') => {
    setColorPopoverOpen(false);
    setOpenTypographyMenu((prev) => {
      const next = prev === menu ? null : menu;
      if (next && editorContainerRef.current) {
        const triggerEl =
          next === 'font'
            ? fontTriggerRef.current
            : next === 'size'
            ? sizeTriggerRef.current
            : lineHeightTriggerRef.current;
        if (triggerEl) {
          const btnRect = triggerEl.getBoundingClientRect();
          const containerRect = editorContainerRef.current.getBoundingClientRect();
          const popoverWidth = next === 'font' ? 224 : 144;
          const maxLeft = Math.max(8, containerRect.width - popoverWidth - 8);
          const left = Math.min(Math.max(8, btnRect.left - containerRect.left), maxLeft);
          const top = Math.max(36, btnRect.bottom - containerRect.top + 4);
          setTypographyPopoverPos({ top, left });
        }
      }
      return next;
    });
  }, []);

  const handleToggleColorPopover = useCallback(() => {
    setOpenTypographyMenu(null);
    setColorPopoverOpen((prev) => {
      const next = !prev;
      if (next && colorButtonRef.current && editorContainerRef.current) {
        const btnRect = colorButtonRef.current.getBoundingClientRect();
        const containerRect = editorContainerRef.current.getBoundingClientRect();
        const popoverWidth = 224;
        const maxLeft = Math.max(8, containerRect.width - popoverWidth - 8);
        const left = Math.min(Math.max(8, btnRect.left - containerRect.left), maxLeft);
        const top = Math.max(36, btnRect.bottom - containerRect.top + 4);
        setColorPopoverPos({ top, left });
      }
      return next;
    });
  }, []);

  const activeFontPreset =
    VIBE_FONT_PRESETS.find((preset) => preset.id === vibeFontFamily) || VIBE_FONT_PRESETS[0];

  const handleModeSelect = useCallback(
    (newMode: 'wysiwyg' | 'vibe-canvas' | 'markdown' | 'split') => {
      const normalized = normalizeUnifiedEditorMode(newMode);
      setInternalMode(normalized);
      if (normalized !== 'vibe-canvas') {
        setOpenTypographyMenu(null);
        setColorPopoverOpen(false);
      }
      onModeChange?.(normalized);
    },
    [onModeChange]
  );

  const handleTiptapRef = useCallback(
    (instance: LexicalEditorRef | null) => {
      internalTiptapRef.current = instance;
      if (typeof tiptapRef === 'function') {
        tiptapRef(instance);
      } else if (tiptapRef && 'current' in tiptapRef) {
        (tiptapRef as any).current = instance;
      }
    },
    [tiptapRef]
  );

  // Map UnifiedEditor mode to underlying tab
  const mappedEditorTab: 'wysiwyg' | 'vibe-canvas' | 'edit' | 'preview' =
    internalMode === 'vibe-canvas'
      ? 'vibe-canvas'
      : internalMode === 'edit'
      ? 'edit'
      : internalMode === 'preview'
      ? 'preview'
      : 'wysiwyg';

  // Lexical & Code formatting handler
  const applyFormat = useCallback(
    (action: string, options?: { rows?: number; cols?: number }) => {
      const isWysiwyg = isRichTextMode;

      if (isWysiwyg) {
        const lexical = internalTiptapRef.current;
        if (lexical) {
          if (action === 'undo') {
            lexical.undo?.();
            return;
          }
          if (action === 'redo') {
            lexical.redo?.();
            return;
          }
          if (action === 'table') {
            lexical.insertTable?.(options?.rows || 3, options?.cols || 3);
            return;
          }
          lexical.executeCommand(action);
        }
        return;
      }

      if (action === 'undo' || action === 'redo') {
        const textarea = activeEditorRef.current;
        if (textarea) {
          textarea.focus();
          try {
            document.execCommand(action);
          } catch {}
        }
        return;
      }

      // Markdown mode: OptimizedEditor / textarea is active
      const textarea = activeEditorRef.current;
      const currentVal = textarea ? textarea.value : (value || '');
      const start = textarea ? textarea.selectionStart : 0;
      const end = textarea ? textarea.selectionEnd : 0;
      const selectedText = currentVal.slice(start, end);

      let newText = currentVal;
      let newStart = start;
      let newEnd = end;

      if (action === 'bold') {
        if (selectedText.startsWith('**') && selectedText.endsWith('**') && selectedText.length >= 4) {
          const unwrapped = selectedText.slice(2, -2);
          newText = currentVal.slice(0, start) + unwrapped + currentVal.slice(end);
          newStart = start;
          newEnd = start + unwrapped.length;
        } else {
          const inner = selectedText || et.bold;
          const wrapped = `**${inner}**`;
          newText = currentVal.slice(0, start) + wrapped + currentVal.slice(end);
          newStart = start + 2;
          newEnd = start + 2 + inner.length;
        }
      } else if (action === 'italic') {
        if (selectedText.startsWith('*') && selectedText.endsWith('*') && selectedText.length >= 2) {
          const unwrapped = selectedText.slice(1, -1);
          newText = currentVal.slice(0, start) + unwrapped + currentVal.slice(end);
          newStart = start;
          newEnd = start + unwrapped.length;
        } else {
          const inner = selectedText || et.italic;
          const wrapped = `*${inner}*`;
          newText = currentVal.slice(0, start) + wrapped + currentVal.slice(end);
          newStart = start + 1;
          newEnd = start + 1 + inner.length;
        }
      } else if (action === 'h1' || action === 'h2' || action === 'h3') {
        const level = action === 'h1' ? 1 : action === 'h2' ? 2 : 3;
        const prefix = '#'.repeat(level) + ' ';
        const lineStart = currentVal.lastIndexOf('\n', start - 1) + 1;
        let lineEnd = currentVal.indexOf('\n', start);
        if (lineEnd === -1) lineEnd = currentVal.length;

        const currentLine = currentVal.slice(lineStart, lineEnd);
        const headingPrefixRegex = /^#{1,6}\s+/;
        const cleaned = currentLine.replace(headingPrefixRegex, '');
        const newLine = `${prefix}${cleaned || et.heading}`;

        newText = currentVal.slice(0, lineStart) + newLine + currentVal.slice(lineEnd);
        newStart = lineStart + prefix.length;
        newEnd = lineStart + newLine.length;
      } else if (action === 'quote' || action === 'blockquote') {
        const lineStart = currentVal.lastIndexOf('\n', start - 1) + 1;
        let lineEnd = currentVal.indexOf('\n', start);
        if (lineEnd === -1) lineEnd = currentVal.length;

        const currentLine = currentVal.slice(lineStart, lineEnd);
        const quotePrefixRegex = /^>\s+/;
        const cleaned = currentLine.replace(quotePrefixRegex, '');
        const newLine = `> ${cleaned || et.quote}`;

        newText = currentVal.slice(0, lineStart) + newLine + currentVal.slice(lineEnd);
        newStart = lineStart + 2;
        newEnd = lineStart + newLine.length;
      } else if (action === 'code') {
        if (selectedText.includes('\n')) {
          const inner = selectedText || et.codeHint;
          const wrapped = `\`\`\`\n${inner}\n\`\`\`\n`;
          newText = currentVal.slice(0, start) + wrapped + currentVal.slice(end);
          newStart = start + 4;
          newEnd = start + 4 + inner.length;
        } else {
          if (selectedText.startsWith('`') && selectedText.endsWith('`') && selectedText.length >= 2) {
            const unwrapped = selectedText.slice(1, -1);
            newText = currentVal.slice(0, start) + unwrapped + currentVal.slice(end);
            newStart = start;
            newEnd = start + unwrapped.length;
          } else {
            const inner = selectedText || et.code;
            const wrapped = `\`${inner}\``;
            newText = currentVal.slice(0, start) + wrapped + currentVal.slice(end);
            newStart = start + 1;
            newEnd = start + 1 + inner.length;
          }
        }
      } else if (action === 'codeblock' || action === 'codeBlock') {
        const inner = selectedText || et.codeHint;
        const wrapped = `\`\`\`\n${inner}\n\`\`\`\n`;
        newText = currentVal.slice(0, start) + wrapped + currentVal.slice(end);
        newStart = start + 4;
        newEnd = start + 4 + inner.length;
      } else if (action === 'bullet' || action === 'bulletList') {
        const lineStart = currentVal.lastIndexOf('\n', start - 1) + 1;
        let lineEnd = currentVal.indexOf('\n', end);
        if (lineEnd === -1) lineEnd = currentVal.length;

        const lines = currentVal.slice(lineStart, lineEnd).split('\n');
        const newLines = lines.map((line) => {
          const cleaned = line.replace(/^(\s*)[-*+]\s+/, '$1');
          if (line.trim().startsWith('- ')) return cleaned;
          return `- ${line || et.listItem}`;
        });
        const replaced = newLines.join('\n');
        newText = currentVal.slice(0, lineStart) + replaced + currentVal.slice(lineEnd);
        newStart = lineStart;
        newEnd = lineStart + replaced.length;
      } else if (action === 'number' || action === 'orderedList') {
        const lineStart = currentVal.lastIndexOf('\n', start - 1) + 1;
        let lineEnd = currentVal.indexOf('\n', end);
        if (lineEnd === -1) lineEnd = currentVal.length;

        const lines = currentVal.slice(lineStart, lineEnd).split('\n');
        let counter = 1;
        const newLines = lines.map((line) => {
          const cleaned = line.replace(/^(\s*)\d+[.)]\s+/, '$1');
          if (/^\s*\d+[.)]\s+/.test(line)) return cleaned;
          const res = `${counter}. ${line || et.listItem}`;
          counter++;
          return res;
        });
        const replaced = newLines.join('\n');
        newText = currentVal.slice(0, lineStart) + replaced + currentVal.slice(lineEnd);
        newStart = lineStart;
        newEnd = lineStart + replaced.length;
      } else if (action === 'task' || action === 'taskList') {
        const lineStart = currentVal.lastIndexOf('\n', start - 1) + 1;
        let lineEnd = currentVal.indexOf('\n', end);
        if (lineEnd === -1) lineEnd = currentVal.length;

        const lines = currentVal.slice(lineStart, lineEnd).split('\n');
        const newLines = lines.map((line) => {
          const cleaned = line.replace(/^(\s*)[-*+]\s+\[[ xX]\]\s+/, '$1');
          if (/^\s*[-*+]\s+\[[ xX]\]\s+/.test(line)) return cleaned;
          return `- [ ] ${line || et.taskItem}`;
        });
        const replaced = newLines.join('\n');
        newText = currentVal.slice(0, lineStart) + replaced + currentVal.slice(lineEnd);
        newStart = lineStart;
        newEnd = lineStart + replaced.length;
      } else if (action === 'rule' || action === 'horizontalRule') {
        const replacement = '\n---\n';
        newText = currentVal.slice(0, start) + replacement + currentVal.slice(end);
        newStart = start + replacement.length;
        newEnd = start + replacement.length;
      } else if (action === 'strike' || action === 'strikethrough') {
        if (selectedText.startsWith('~~') && selectedText.endsWith('~~') && selectedText.length >= 4) {
          const unwrapped = selectedText.slice(2, -2);
          newText = currentVal.slice(0, start) + unwrapped + currentVal.slice(end);
          newStart = start;
          newEnd = start + unwrapped.length;
        } else {
          const inner = selectedText || et.strike;
          const wrapped = `~~${inner}~~`;
          newText = currentVal.slice(0, start) + wrapped + currentVal.slice(end);
          newStart = start + 2;
          newEnd = start + 2 + inner.length;
        }
      } else if (action === 'link') {
        const inner = selectedText || et.linkText;
        const wrapped = `[${inner}](https://)`;
        newText = currentVal.slice(0, start) + wrapped + currentVal.slice(end);
        newStart = start + 1;
        newEnd = start + 1 + inner.length;
      } else if (action === 'image') {
        const inner = selectedText || et.imageAlt;
        const wrapped = `![${inner}](https://)`;
        newText = currentVal.slice(0, start) + wrapped + currentVal.slice(end);
        newStart = start + 2;
        newEnd = start + 2 + inner.length;
      } else if (action === 'table') {
        const r = options?.rows || 3;
        const c = options?.cols || 3;
        const headers = Array.from({ length: c }, (_, i) => et.tableHeader(i + 1)).join(' | ');
        const separator = Array.from({ length: c }, () => '---').join(' | ');
        let body = '';
        for (let ri = 0; ri < r; ri++) {
          body += '| ' + Array.from({ length: c }, (_, ci) => et.tableCell(ri + 1, ci + 1)).join(' | ') + ' |\n';
        }
        const tableBlock = `\n| ${headers} |\n| ${separator} |\n${body}\n`;
        newText = currentVal.slice(0, start) + tableBlock + currentVal.slice(end);
        newStart = start + tableBlock.length;
        newEnd = start + tableBlock.length;
      } else if (action === 'alignLeft' || action === 'alignCenter' || action === 'alignRight') {
        const align = action === 'alignCenter' ? 'center' : action === 'alignRight' ? 'right' : 'left';
        const lineStart = currentVal.lastIndexOf('\n', start - 1) + 1;
        let lineEnd = currentVal.indexOf('\n', start);
        if (lineEnd === -1) lineEnd = currentVal.length;
        const currentLine = currentVal.slice(lineStart, lineEnd);
        const unwrapped = currentLine
          .replace(/^<(p|h[1-6])\s+style="text-align:\s*(?:left|center|right);?"\s*>([\s\S]*)<\/\1>$/i, '$2')
          .trim();
        const headingMatch = unwrapped.match(/^(#{1,6})\s+(.*)$/);
        let newLine = unwrapped;
        if (align !== 'left') {
          if (headingMatch) {
            const level = headingMatch[1].length;
            newLine = `<h${level} style="text-align: ${align};">${headingMatch[2]}</h${level}>`;
          } else {
            newLine = `<p style="text-align: ${align};">${unwrapped}</p>`;
          }
        }
        newText = currentVal.slice(0, lineStart) + newLine + currentVal.slice(lineEnd);
        newStart = lineStart;
        newEnd = lineStart + newLine.length;
      } else if (action === 'indent' || action === 'outdent') {
        const delta = action === 'indent' ? 1 : -1;
        const lineStart = currentVal.lastIndexOf('\n', start - 1) + 1;
        let lineEnd = currentVal.indexOf('\n', start);
        if (lineEnd === -1) lineEnd = currentVal.length;
        const currentLine = currentVal.slice(lineStart, lineEnd);
        const wrappedMatch = currentLine.match(/^<(p|h[1-6])([^>]*)>([\s\S]*)<\/\1>$/i);
        let newLine = currentLine;
        if (wrappedMatch) {
          const tag = wrappedMatch[1];
          const rawAttrs = wrappedMatch[2] || '';
          const inner = wrappedMatch[3];
          const mlMatch = rawAttrs.match(/margin-left:\s*([\d.]+)rem/i);
          const curLevel = mlMatch ? Math.round(Number.parseFloat(mlMatch[1]) / 2) : 0;
          const nextLevel = Math.max(0, Math.min(6, curLevel + delta));
          const cleanedAttrs = rawAttrs
            .replace(/\s*margin-left:\s*[\d.]+rem;?/gi, '')
            .replace(/\s*style="\s*"/gi, '')
            .trim();
          if (nextLevel > 0) {
            if (/style="/i.test(cleanedAttrs)) {
              const updatedAttrs = cleanedAttrs.replace(
                /style="([^"]*)"/i,
                (_m, st) => `style="${st.trim().replace(/;?$/, ';')} margin-left: ${nextLevel * 2}rem"`
              );
              newLine = `<${tag} ${updatedAttrs}>${inner}</${tag}>`;
            } else {
              newLine = `<${tag}${cleanedAttrs ? ' ' + cleanedAttrs : ''} style="margin-left: ${nextLevel * 2}rem">${inner}</${tag}>`;
            }
          } else {
            newLine = cleanedAttrs ? `<${tag} ${cleanedAttrs}>${inner}</${tag}>` : inner;
          }
        } else if (delta > 0) {
          const headingMatch = currentLine.match(/^(#{1,6})\s+(.*)$/);
          if (headingMatch) {
            newLine = `<h${headingMatch[1].length} style="margin-left: 2rem">${headingMatch[2]}</h${headingMatch[1].length}>`;
          } else {
            newLine = `<p style="margin-left: 2rem">${currentLine}</p>`;
          }
        }
        newText = currentVal.slice(0, lineStart) + newLine + currentVal.slice(lineEnd);
        newStart = lineStart;
        newEnd = lineStart + newLine.length;
      } else if (action.startsWith('textColor:')) {
        const colorVal = action.slice('textColor:'.length);
        const stripped = selectedText.replace(/^<span\s+style="color:[^"]+">([\s\S]*)<\/span>$/i, '$1');
        if (colorVal === 'inherit') {
          newText = currentVal.slice(0, start) + stripped + currentVal.slice(end);
          newStart = start;
          newEnd = start + stripped.length;
        } else {
          const inner = stripped || '텍스트';
          const wrapped = `<span style="color: ${colorVal}">${inner}</span>`;
          newText = currentVal.slice(0, start) + wrapped + currentVal.slice(end);
          newStart = start;
          newEnd = start + wrapped.length;
        }
      } else if (action.startsWith('textHighlight:')) {
        const bgVal = action.slice('textHighlight:'.length);
        const stripped = selectedText.replace(/^<mark\b[^>]*>([\s\S]*)<\/mark>$/i, '$1');
        if (bgVal === 'none') {
          newText = currentVal.slice(0, start) + stripped + currentVal.slice(end);
          newStart = start;
          newEnd = start + stripped.length;
        } else {
          const inner = stripped || '강조';
          const wrapped = `<mark style="background-color: ${bgVal}" class="vibe-highlight-mark">${inner}</mark>`;
          newText = currentVal.slice(0, start) + wrapped + currentVal.slice(end);
          newStart = start;
          newEnd = start + wrapped.length;
        }
      } else if (action === 'diagram' || action === 'diagramBlock') {
        const defaultPayload = JSON.stringify({
          height: DIAGRAM_DEFAULT_HEIGHT,
          showGrid: true,
          shapes: getDefaultDiagramShapes(language),
        });
        const diagramBlockMd = `\n\`\`\`diagram\n${defaultPayload}\n\`\`\`\n`;
        newText = currentVal.slice(0, start) + diagramBlockMd + currentVal.slice(end);
        newStart = start + diagramBlockMd.length;
        newEnd = start + diagramBlockMd.length;
      }

      // Immediately trigger onChange
      onChange(newText);

      // Restore updated cursor/selection
      if (textarea) {
        textarea.value = newText;
        textarea.focus();
        textarea.setSelectionRange(newStart, newEnd);
      }
      setTimeout(() => {
        if (activeEditorRef.current) {
          activeEditorRef.current.focus();
          activeEditorRef.current.setSelectionRange(newStart, newEnd);
        }
      }, 10);
    },
    [isRichTextMode, internalTiptapRef, activeEditorRef, value, onChange, et, language]
  );

  const handleApplyFormat = applyFormat;

  const handleRequestAiDraft = useCallback(() => {
    let cursorContext = '';
    if (isRichTextMode) {
      cursorContext = (value || '').slice(-600).trim();
    } else if (activeEditorRef.current) {
      const pos = activeEditorRef.current.selectionStart || 0;
      cursorContext = (value || '').slice(Math.max(0, pos - 600), pos).trim();
    }
    const payload = {
      cursorContext,
      surroundingText: cursorContext,
      mode: mappedEditorTab,
      createdAt: Date.now(),
    };
    eventBus?.emit('editor:request-ai-draft', payload);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('editor:request-ai-draft', { detail: payload }));
    }
  }, [isRichTextMode, activeEditorRef, value, mappedEditorTab, eventBus]);

  // Expose imperative API through ref or apiRef prop
  useEffect(() => {
    const effectiveRef = ref || apiRef;
    if (!effectiveRef) return;
    const api: UnifiedEditorRef = {
      applyFormat,
      focus: () => {
        if (isRichTextMode && internalTiptapRef.current) {
          internalTiptapRef.current.focus?.();
        } else if (activeEditorRef.current) {
          activeEditorRef.current.focus?.();
        }
      },
      getMode: () => internalMode,
      setMode: (m) => handleModeSelect(m as any)
    };
    if (typeof effectiveRef === 'function') {
      effectiveRef(api);
    } else if (effectiveRef && 'current' in effectiveRef) {
      (effectiveRef as any).current = api;
    }
  }, [ref, apiRef, applyFormat, internalMode, isRichTextMode, handleModeSelect, activeEditorRef]);

  // Compute cursor metadata and fire onCursorActivity
  const handleCursorActivity = useCallback(() => {
    if (!onCursorActivity) return;
    const text = value || '';
    const wordCount = text.trim() ? text.trim().split(/\s+/).filter(Boolean).length : 0;

    let line = 1;
    let col = 1;

    if (activeEditorRef.current) {
      const pos = activeEditorRef.current.selectionStart || 0;
      const textBefore = text.slice(0, pos);
      const lines = textBefore.split('\n');
      line = lines.length;
      col = (lines[lines.length - 1]?.length || 0) + 1;
    }

    onCursorActivity({ line, col, wordCount });
  }, [value, activeEditorRef, onCursorActivity]);

  useEffect(() => {
    handleCursorActivity();
  }, [value, handleCursorActivity]);

  // Handle drawing insertion directly into editor (WYSIWYG or Markdown)
  const handleInsertDrawing = useCallback(
    (dataUrl: string) => {
      const imageMd = `\n\n![${et.sketchNote}](${dataUrl})\n\n`;
      if (isRichTextMode && internalTiptapRef.current) {
        internalTiptapRef.current.insertFormattedMarkdown(imageMd);
      } else {
        onChange(value ? `${value}${imageMd}` : imageMd);
      }
      if (onCloseDrawing) {
        onCloseDrawing();
      }
      setInternalDrawingOpen(false);
    },
    [isRichTextMode, value, onChange, onCloseDrawing, et]
  );

  const handleOpenExternalImagePicker = useCallback(() => {
    if (isRichTextMode && internalTiptapRef.current?.openImagePicker) {
      internalTiptapRef.current.openImagePicker();
      return;
    }
    markdownImageInputRef.current?.click();
  }, [isRichTextMode]);

  const handleMarkdownImageFileChange = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = e.target.files ? Array.from(e.target.files) : [];
      e.target.value = '';
      if (!files.length) return;

      const blocks: string[] = [];
      for (const file of files) {
        try {
          const asset = await processImageOrSvgFile(file);
          if (asset.defaultWidth) {
            blocks.push(
              `<img src="${asset.src}" alt="${asset.alt.replace(/"/g, '&quot;')}" width="${asset.defaultWidth}" align="left" style="width: ${asset.defaultWidth}; display: block; margin-right: auto;" />`
            );
          } else {
            blocks.push(`![${asset.alt}](${asset.src})`);
          }
        } catch (err: any) {
          onToast?.(err?.message || '이미지를 삽입하지 못했습니다.', 'error');
        }
      }

      if (blocks.length === 0) return;
      const insertedMd = `\n\n${blocks.join('\n\n')}\n\n`;
      const textarea = activeEditorRef.current;
      if (textarea) {
        const currentVal = textarea.value || '';
        const start = textarea.selectionStart ?? currentVal.length;
        const end = textarea.selectionEnd ?? currentVal.length;
        const nextVal = currentVal.slice(0, start) + insertedMd + currentVal.slice(end);
        onChange(nextVal);
      } else {
        onChange(value ? `${value}${insertedMd}` : insertedMd.trim());
      }
    },
    [activeEditorRef, onChange, onToast, value]
  );

  // Global Ctrl+S handler when inside editor
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault();
        onSave?.(value);
      }
    },
    [onSave, value]
  );

  const shouldUseOverlayFullscreen = !onToggleFullscreen && internalFullscreen;

  const renderToolbarGroupContent = (groupId: ToolbarGroupId): React.ReactNode => {
    if (groupId === 'typography') {
      if (!isVibeCanvasMode) return null;
      return (
        <div ref={typographyMenuRef} className="flex items-center gap-1 shrink-0">
          <div className="relative shrink-0" id="vibe-font-family-dropdown">
            <button
              ref={fontTriggerRef}
              id="vibe-font-family-trigger"
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => handleToggleTypographyMenu('font')}
              className={`h-6 px-2 rounded-md border transition flex items-center gap-1.5 max-w-[120px] cursor-pointer select-none shrink-0 ${
                openTypographyMenu === 'font'
                  ? 'bg-white/[0.08] border-[var(--accent-primary)]/50 text-[var(--accent-primary)]'
                  : 'bg-white/[0.03] border-white/[0.08] text-[var(--text-secondary)] hover:text-[var(--text-main)] hover:bg-white/[0.06]'
              }`}
              title={`문서 서체 선택: ${activeFontPreset.label}`}
              aria-label="문서 서체 선택"
              aria-expanded={openTypographyMenu === 'font'}
            >
              <Type className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span className="text-[11px] font-medium truncate">{activeFontPreset.label}</span>
              <ChevronDown className="w-3 h-3 shrink-0 opacity-60" strokeWidth={1.75} />
            </button>
          </div>
          <div className="relative shrink-0" id="vibe-font-size-control">
            <button
              ref={sizeTriggerRef}
              id="vibe-font-size-trigger"
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => handleToggleTypographyMenu('size')}
              className={`h-6 px-1.5 rounded-md border transition flex items-center gap-1 cursor-pointer select-none shrink-0 ${
                openTypographyMenu === 'size'
                  ? 'bg-white/[0.08] border-[var(--accent-primary)]/50 text-[var(--accent-primary)]'
                  : 'bg-white/[0.03] border-white/[0.08] text-[var(--text-secondary)] hover:text-[var(--text-main)] hover:bg-white/[0.06]'
              }`}
              title={`글자 크기: ${vibeFontSize}px`}
              aria-label="글자 크기"
              aria-expanded={openTypographyMenu === 'size'}
            >
              <ALargeSmall className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span className="text-[11px] font-mono tabular-nums">{vibeFontSize}px</span>
              <ChevronDown className="w-3 h-3 shrink-0 opacity-60" strokeWidth={1.75} />
            </button>
          </div>
          <div className="relative shrink-0" id="vibe-line-height-control">
            <button
              ref={lineHeightTriggerRef}
              id="vibe-line-height-trigger"
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => handleToggleTypographyMenu('lineHeight')}
              className={`h-6 w-6 rounded-md transition flex items-center justify-center cursor-pointer select-none shrink-0 ${
                openTypographyMenu === 'lineHeight'
                  ? 'bg-white/[0.08] text-[var(--accent-primary)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.05]'
              }`}
              title={`줄간격 (${vibeLineHeight})`}
              aria-label="줄간격"
              aria-expanded={openTypographyMenu === 'lineHeight'}
            >
              <AlignJustify className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>
          </div>
        </div>
      );
    }

    if (groupId === 'history') {
      return (
        <>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => handleApplyFormat('undo')}
            disabled={isRichTextMode && !activeFormats.canUndo}
            className={`h-6 w-6 rounded-md transition flex items-center justify-center select-none shrink-0 ${
              isRichTextMode && !activeFormats.canUndo
                ? 'text-[var(--text-tertiary)]/40 cursor-not-allowed'
                : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.05] cursor-pointer'
            }`}
            title="실행 취소"
            aria-label="Undo"
          >
            <Undo2 className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => handleApplyFormat('redo')}
            disabled={isRichTextMode && !activeFormats.canRedo}
            className={`h-6 w-6 rounded-md transition flex items-center justify-center select-none shrink-0 ${
              isRichTextMode && !activeFormats.canRedo
                ? 'text-[var(--text-tertiary)]/40 cursor-not-allowed'
                : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.05] cursor-pointer'
            }`}
            title="다시 실행"
            aria-label="Redo"
          >
            <Redo2 className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>
        </>
      );
    }

    if (groupId === 'formatting') {
      return (
        <>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => handleApplyFormat('h1')}
            className={`h-6 w-6 rounded-md transition flex items-center justify-center cursor-pointer select-none shrink-0 ${
              isRichTextMode && activeFormats.h1
                ? 'bg-white/[0.08] text-[var(--accent-primary)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.05]'
            }`}
            title={et.h1}
            aria-label="Heading 1"
          >
            <Heading1 className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => handleApplyFormat('h2')}
            className={`h-6 w-6 rounded-md transition flex items-center justify-center cursor-pointer select-none shrink-0 ${
              isRichTextMode && activeFormats.h2
                ? 'bg-white/[0.08] text-[var(--accent-primary)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.05]'
            }`}
            title={et.h2}
            aria-label="Heading 2"
          >
            <Heading2 className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => handleApplyFormat('h3')}
            className={`h-6 w-6 rounded-md transition flex items-center justify-center cursor-pointer select-none shrink-0 ${
              isRichTextMode && activeFormats.h3
                ? 'bg-white/[0.08] text-[var(--accent-primary)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.05]'
            }`}
            title={et.h3}
            aria-label="Heading 3"
          >
            <Heading3 className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => handleApplyFormat('bold')}
            className={`h-6 w-6 rounded-md transition flex items-center justify-center cursor-pointer select-none shrink-0 ${
              isRichTextMode && activeFormats.bold
                ? 'bg-white/[0.08] text-[var(--accent-primary)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.05]'
            }`}
            title={et.boldTitle}
            aria-label="Bold"
          >
            <Bold className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => handleApplyFormat('italic')}
            className={`h-6 w-6 rounded-md transition flex items-center justify-center cursor-pointer select-none shrink-0 ${
              isRichTextMode && activeFormats.italic
                ? 'bg-white/[0.08] text-[var(--accent-primary)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.05]'
            }`}
            title={et.italicTitle}
            aria-label="Italic"
          >
            <Italic className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => handleApplyFormat('strike')}
            className={`h-6 w-6 rounded-md transition flex items-center justify-center cursor-pointer select-none shrink-0 ${
              isRichTextMode && activeFormats.strike
                ? 'bg-white/[0.08] text-[var(--accent-primary)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.05]'
            }`}
            title={et.bubble.strike}
            aria-label="Strikethrough"
          >
            <Strikethrough className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => handleApplyFormat('code')}
            className={`h-6 w-6 rounded-md transition flex items-center justify-center cursor-pointer select-none shrink-0 ${
              isRichTextMode && activeFormats.code
                ? 'bg-white/[0.08] text-[var(--accent-primary)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.05]'
            }`}
            title={et.codeTitle}
            aria-label="Code"
          >
            <Code className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>
          {isVibeCanvasMode && (
            <button
              ref={colorButtonRef}
              id="vibe-color-highlight-trigger"
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={handleToggleColorPopover}
              className={`relative h-6 w-6 rounded-md transition flex items-center justify-center cursor-pointer select-none shrink-0 ${
                colorPopoverOpen || (isRichTextMode && (activeFormats.textColor || activeFormats.textHighlight))
                  ? 'bg-white/[0.08] text-[var(--accent-primary)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.05]'
              }`}
              title="글자 색상 및 배경 강조"
              aria-label="글자 색상 및 배경 강조"
              aria-expanded={colorPopoverOpen}
            >
              <Highlighter className="w-3.5 h-3.5" strokeWidth={1.75} />
              {(activeFormats.textColor || activeFormats.textHighlight) && (
                <span
                  className="absolute bottom-0.5 left-1.5 right-1.5 h-[2px] rounded-full"
                  style={{
                    backgroundColor: activeFormats.textColor || activeFormats.textHighlight || 'var(--accent-primary)',
                  }}
                />
              )}
            </button>
          )}
        </>
      );
    }

    if (groupId === 'paragraph') {
      return (
        <>
          {isVibeCanvasMode && (
            <>
              <button
                id="vibe-align-left-btn"
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => handleApplyFormat('alignLeft')}
                className={`h-6 w-6 rounded-md transition flex items-center justify-center cursor-pointer select-none shrink-0 ${
                  isRichTextMode && activeFormats.textAlign === 'left'
                    ? 'bg-white/[0.08] text-[var(--accent-primary)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.05]'
                }`}
                title="왼쪽 정렬"
                aria-label="왼쪽 정렬"
              >
                <AlignLeft className="w-3.5 h-3.5" strokeWidth={1.75} />
              </button>
              <button
                id="vibe-align-center-btn"
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => handleApplyFormat('alignCenter')}
                className={`h-6 w-6 rounded-md transition flex items-center justify-center cursor-pointer select-none shrink-0 ${
                  isRichTextMode && activeFormats.textAlign === 'center'
                    ? 'bg-white/[0.08] text-[var(--accent-primary)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.05]'
                }`}
                title="가운데 정렬"
                aria-label="가운데 정렬"
              >
                <AlignCenter className="w-3.5 h-3.5" strokeWidth={1.75} />
              </button>
              <button
                id="vibe-align-right-btn"
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => handleApplyFormat('alignRight')}
                className={`h-6 w-6 rounded-md transition flex items-center justify-center cursor-pointer select-none shrink-0 ${
                  isRichTextMode && activeFormats.textAlign === 'right'
                    ? 'bg-white/[0.08] text-[var(--accent-primary)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.05]'
                }`}
                title="오른쪽 정렬"
                aria-label="오른쪽 정렬"
              >
                <AlignRight className="w-3.5 h-3.5" strokeWidth={1.75} />
              </button>
              <button
                id="vibe-indent-decrease-btn"
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => handleApplyFormat('outdent')}
                disabled={isRichTextMode && activeFormats.indentLevel <= 0}
                className={`h-6 w-6 rounded-md transition flex items-center justify-center select-none shrink-0 ${
                  isRichTextMode && activeFormats.indentLevel <= 0
                    ? 'text-[var(--text-muted)]/60 cursor-not-allowed'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.05] cursor-pointer'
                }`}
                title="내어쓰기"
                aria-label="내어쓰기"
              >
                <IndentDecrease className="w-3.5 h-3.5" strokeWidth={1.75} />
              </button>
              <button
                id="vibe-indent-increase-btn"
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => handleApplyFormat('indent')}
                disabled={isRichTextMode && activeFormats.indentLevel >= 6}
                className={`h-6 w-6 rounded-md transition flex items-center justify-center select-none shrink-0 ${
                  isRichTextMode && activeFormats.indentLevel >= 6
                    ? 'text-[var(--text-muted)]/60 cursor-not-allowed'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.05] cursor-pointer'
                }`}
                title="들여쓰기"
                aria-label="들여쓰기"
              >
                <IndentIncrease className="w-3.5 h-3.5" strokeWidth={1.75} />
              </button>
            </>
          )}
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => handleApplyFormat('bullet')}
            className={`h-6 w-6 rounded-md transition flex items-center justify-center cursor-pointer select-none shrink-0 ${
              isRichTextMode && activeFormats.bullet
                ? 'bg-white/[0.08] text-[var(--accent-primary)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.05]'
            }`}
            title={et.bullet}
            aria-label="Bullet list"
          >
            <List className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => handleApplyFormat('number')}
            className={`h-6 w-6 rounded-md transition flex items-center justify-center cursor-pointer select-none shrink-0 ${
              isRichTextMode && activeFormats.number
                ? 'bg-white/[0.08] text-[var(--accent-primary)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.05]'
            }`}
            title={et.numbered}
            aria-label="Numbered list"
          >
            <ListOrdered className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => handleApplyFormat('task')}
            className={`h-6 w-6 rounded-md transition flex items-center justify-center cursor-pointer select-none shrink-0 ${
              isRichTextMode && activeFormats.task
                ? 'bg-white/[0.08] text-[var(--accent-primary)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.05]'
            }`}
            title={et.task}
            aria-label="Task list"
          >
            <CheckSquare className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => handleApplyFormat('quote')}
            className={`h-6 w-6 rounded-md transition flex items-center justify-center cursor-pointer select-none shrink-0 ${
              isRichTextMode && activeFormats.quote
                ? 'bg-white/[0.08] text-[var(--accent-primary)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.05]'
            }`}
            title={et.quoteTitle}
            aria-label="Blockquote"
          >
            <Quote className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>
        </>
      );
    }

    if (groupId === 'insert') {
      if (!isVibeCanvasMode) return null;
      return (
        <>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => handleApplyFormat('table')}
            className={`h-6 w-6 rounded-md transition flex items-center justify-center cursor-pointer select-none shrink-0 ${
              isRichTextMode && activeFormats.table
                ? 'bg-white/[0.08] text-[var(--accent-primary)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.05]'
            }`}
            title={et.table}
            aria-label="Table"
          >
            <TableIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => handleApplyFormat('rule')}
            className="h-6 w-6 rounded-md text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.05] transition flex items-center justify-center cursor-pointer select-none shrink-0"
            title="구분선"
            aria-label="Horizontal rule"
          >
            <Minus className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>
          <button
            id="vibe-insert-callout-btn"
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => handleApplyFormat('callout')}
            className="h-6 w-6 rounded-md text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.05] transition flex items-center justify-center cursor-pointer select-none shrink-0"
            title="콜아웃 박스 삽입"
            aria-label="콜아웃 박스 삽입"
          >
            <Info className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>
          <button
            id="vibe-insert-equation-btn"
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => handleApplyFormat('equation')}
            className="h-6 w-6 rounded-md text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.05] transition flex items-center justify-center cursor-pointer select-none shrink-0"
            title="수식 블록 삽입"
            aria-label="수식 블록 삽입"
          >
            <Sigma className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>
          <button
            id="vibe-insert-pagebreak-btn"
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => handleApplyFormat('pagebreak')}
            className="h-6 w-6 rounded-md text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.05] transition flex items-center justify-center cursor-pointer select-none shrink-0"
            title="페이지 나누기 삽입"
            aria-label="페이지 나누기 삽입"
          >
            <Scissors className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>
          <button
            id="vibe-insert-chart-btn"
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => handleApplyFormat('chart')}
            className="h-6 w-6 rounded-md text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.05] transition flex items-center justify-center cursor-pointer select-none shrink-0"
            title="차트 삽입"
            aria-label="차트 삽입"
          >
            <BarChart3 className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>
          <button
            id="vibe-insert-diagram-btn"
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => handleApplyFormat('diagramBlock')}
            className="h-6 w-6 rounded-md text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.05] transition flex items-center justify-center cursor-pointer select-none shrink-0"
            title="도형 캔버스 삽입"
            aria-label="도형 캔버스 삽입"
          >
            <Shapes className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>
          <button
            id="vibe-insert-image-btn"
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={handleOpenExternalImagePicker}
            className="h-6 w-6 rounded-md text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.05] transition flex items-center justify-center cursor-pointer select-none shrink-0"
            title="이미지 / 외부 SVG 삽입"
            aria-label="이미지 / 외부 SVG 삽입"
          >
            <ImagePlus className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={handleRequestAiDraft}
            className="h-6 w-6 rounded-md text-[var(--text-muted)] hover:text-[var(--accent-primary)] hover:bg-white/[0.05] transition flex items-center justify-center cursor-pointer select-none shrink-0"
            title="AI 초안 작성 (/)"
            aria-label="AI Draft"
          >
            <Bot className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>
        </>
      );
    }

    return null;
  };

  return (
    <div
      ref={editorContainerRef}
      spellCheck={false}
      className={`${
        shouldUseOverlayFullscreen
          ? 'fixed inset-0 z-[var(--z-floating-menu)] bg-[var(--bg-editor)] season-shell flex flex-col'
          : 'relative w-full h-full flex flex-col flex-1 overflow-hidden'
      } ${className}`}
      style={{
        '--editor-font-size': `${vibeFontSize}px`,
        '--vibe-font-family': activeFontPreset.stack,
        '--vibe-line-height': String(vibeLineHeight),
      } as React.CSSProperties}
      onKeyDown={handleKeyDown}
      onKeyUp={handleCursorActivity}
      onClick={handleCursorActivity}
    >
      {/* Top Toolbar: Aligned 1:1 with Editor Canvas Axis + Modular Draggable/Undockable Groups */}
      <div
        id="unified-editor-top-toolbar"
        className="shrink-0 h-9 bg-[var(--bg-editor)] season-shell border-b border-[var(--border-hairline)] flex items-center select-none z-10 text-xs overflow-x-auto scrollbar-none flex-nowrap"
      >
        <div
          className={
            isVibeCanvasMode
              ? 'mx-auto w-fit min-w-0 px-4 sm:px-6 flex items-center justify-center gap-2 flex-nowrap'
              : `mx-auto w-full ${canvasMaxWidthClass} px-6 sm:px-10 flex items-center justify-between gap-2 flex-nowrap`
          }
        >
          {/* Left Section: Modular Functional Groups (Reorderable & Undockable) */}
          <div className="flex items-center gap-1.5 shrink-0 flex-nowrap">
            {toolbarLayout.order.map((groupId) => {
              if (toolbarLayout.floating[groupId]) return null;
              const content = renderToolbarGroupContent(groupId);
              if (!content) return null;
              return (
                <div
                  key={groupId}
                  data-toolbar-group={groupId}
                  draggable
                  onDragStart={(e) => {
                    setDraggingGroupId(groupId);
                    e.dataTransfer.effectAllowed = 'move';
                    try {
                      e.dataTransfer.setData('text/plain', groupId);
                    } catch {}
                  }}
                  onDragOver={(e) => {
                    if (draggingGroupId && draggingGroupId !== groupId) {
                      e.preventDefault();
                    }
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (draggingGroupId && draggingGroupId !== groupId) {
                      setToolbarLayout((prev) => ({
                        ...prev,
                        order: reorderToolbarGroups(prev.order, draggingGroupId, groupId),
                      }));
                    }
                    setDraggingGroupId(null);
                  }}
                  onDragEnd={(e) => {
                    const toolbarEl = document.getElementById('unified-editor-top-toolbar');
                    const toolbarBottom = toolbarEl?.getBoundingClientRect().bottom ?? 90;
                    if (draggingGroupId === groupId && e.clientY > toolbarBottom + 36) {
                      handleUndockGroup(
                        groupId,
                        new DOMRect(e.clientX - 40, e.clientY - 12, 80, 24)
                      );
                    }
                    setDraggingGroupId(null);
                  }}
                  className={`group/tb flex items-center gap-0.5 pr-1.5 border-r border-white/[0.07] last:border-r-0 shrink-0 rounded-md transition-colors ${
                    draggingGroupId === groupId ? 'opacity-50' : ''
                  }`}
                >
                  <span
                    className="w-3.5 h-5 flex items-center justify-center text-[var(--text-tertiary)]/50 group-hover/tb:text-[var(--text-muted)] cursor-grab active:cursor-grabbing shrink-0"
                    title={`${TOOLBAR_GROUP_LABELS[groupId]} 그룹 드래그 이동 또는 아래로 끌어 분리`}
                  >
                    <GripVertical className="w-3 h-3" />
                  </span>
                  {content}
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={(e) => {
                      const rect = (e.currentTarget.parentElement || e.currentTarget).getBoundingClientRect();
                      handleUndockGroup(groupId, rect);
                    }}
                    className="w-4 h-5 rounded flex items-center justify-center text-[var(--text-tertiary)] opacity-0 group-hover/tb:opacity-100 hover:text-[var(--accent-primary)] hover:bg-white/[0.06] transition cursor-pointer shrink-0"
                    title={`${TOOLBAR_GROUP_LABELS[groupId]} 플로팅 창으로 분리`}
                    aria-label={`${TOOLBAR_GROUP_LABELS[groupId]} 플로팅 창으로 분리`}
                  >
                    <ExternalLink className="w-2.5 h-2.5" />
                  </button>
                </div>
              );
            })}
          </div>

          {/* Right Section: Canvas Controls */}
          <div
            className={`flex items-center gap-1.5 shrink-0 flex-nowrap ${
              isVibeCanvasMode ? 'border-l border-white/[0.07] pl-2' : ''
            }`}
          >
            {isToolbarCustomized && (
              <button
                id="toolbar-layout-reset-btn"
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={handleResetToolbarLayout}
                className="h-6 w-6 rounded-md text-[var(--text-muted)] hover:text-[var(--accent-primary)] hover:bg-white/[0.05] transition flex items-center justify-center cursor-pointer select-none shrink-0"
                title="툴바 배치 초기화"
                aria-label="툴바 배치 초기화"
              >
                <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} />
              </button>
            )}

            {/* Document Outline (TOC) Toggle */}
            <button
              id="editor-outline-toggle"
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={handleToggleOutline}
              className={`h-6 w-6 rounded-md transition flex items-center justify-center cursor-pointer select-none shrink-0 ${
                showOutline
                  ? 'bg-white/[0.08] text-[var(--accent-primary)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.05]'
              }`}
              title={showOutline ? '문서 목차 닫기' : '문서 목차 열기'}
              aria-label="문서 목차 전환"
              aria-pressed={showOutline}
            >
              <ListTree className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>

            {/* VS Code-Style Document Minimap Toggle */}
            <button
              id="editor-minimap-toggle"
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={handleToggleMinimap}
              className={`h-6 w-6 rounded-md transition flex items-center justify-center cursor-pointer select-none shrink-0 ${
                showMinimap
                  ? 'bg-white/[0.08] text-[var(--accent-primary)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.05]'
              }`}
              title={showMinimap ? '문서 미니맵 숨기기' : '문서 미니맵 보기'}
              aria-label="문서 미니맵 전환"
              aria-pressed={showMinimap}
            >
              <MapIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>

            {/* Typewriter Scroll Toggle */}
            <button
              id="editor-typewriter-toggle"
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={handleToggleTypewriterScroll}
              className={`h-6 w-6 rounded-md transition flex items-center justify-center cursor-pointer select-none shrink-0 ${
                typewriterScroll
                  ? 'bg-white/[0.08] text-[var(--accent-primary)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.05]'
              }`}
              title={typewriterScroll ? '타자기 스크롤 끄기' : '타자기 스크롤 켜기'}
              aria-label="타자기 스크롤 전환"
              aria-pressed={typewriterScroll}
            >
              <AlignVerticalSpaceAround className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>

            {/* Find & Replace Toggle */}
            <button
              id="editor-find-replace-toggle"
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => setIsFindReplaceOpen((prev) => !prev)}
              className={`h-6 w-6 rounded-md transition flex items-center justify-center cursor-pointer select-none shrink-0 ${
                isFindReplaceOpen
                  ? 'bg-white/[0.08] text-[var(--accent-primary)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.05]'
              }`}
              title="찾기 및 바꾸기 (Ctrl+F)"
              aria-label="찾기 및 바꾸기"
              aria-pressed={isFindReplaceOpen}
            >
              <Search className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>

            {/* Toolbar Modules Dock / Float Manager */}
            <button
              ref={modulesTriggerRef}
              id="toolbar-modules-trigger"
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={handleToggleModulesPopover}
              className={`h-6 w-6 rounded-md transition flex items-center justify-center cursor-pointer select-none shrink-0 ${
                modulesPopoverOpen || Object.keys(toolbarLayout.floating).length > 0
                  ? 'bg-white/[0.08] text-[var(--accent-primary)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.05]'
              }`}
              title="툴바 그룹 플로팅 분리 및 도킹 관리"
              aria-label="툴바 그룹 관리"
              aria-expanded={modulesPopoverOpen}
            >
              <LayoutGrid className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>

            {/* Continuous Edit View vs Paged Paper View Toggle (Icon-Only) */}
            <button
              id="editor-paper-view-toggle"
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={handleTogglePaperViewMode}
              className={`h-6 w-6 rounded-md transition flex items-center justify-center cursor-pointer select-none shrink-0 ${
                paperLayout.viewMode === 'paper'
                  ? 'bg-white/[0.09] text-[var(--accent-primary)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.05]'
              }`}
              title={paperLayout.viewMode === 'paper' ? '편집 화면으로 전환' : '용지 화면으로 전환'}
              aria-label="편집 화면과 용지 화면 전환"
              aria-pressed={paperLayout.viewMode === 'paper'}
            >
              <FileText className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
            </button>

            {/* Paper Size / Orientation / Margin Settings Trigger (Icon-Only, visible in Paper View) */}
            {paperLayout.viewMode === 'paper' && (
              <button
                ref={paperTriggerRef}
                id="vibe-paper-settings-trigger"
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={handleTogglePaperPopover}
                className={`h-6 w-6 rounded-md transition flex items-center justify-center cursor-pointer select-none shrink-0 ${
                  paperPopoverOpen
                    ? 'bg-white/[0.09] text-[var(--accent-primary)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.05]'
                }`}
                title={`인쇄 용지 설정 (${getPaperSizeSpec(paperLayout.paperSize).label} ${
                  paperLayout.orientation === 'landscape' ? '가로' : '세로'
                })`}
                aria-label="인쇄 용지 크기 및 여백 설정"
                aria-expanded={paperPopoverOpen}
              >
                <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
              </button>
            )}

            {/* Document Width Cycle: Wide (1024px) -> Full -> Standard (768px) */}
            <button
              id="editor-canvas-width-toggle"
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={handleToggleCanvasWidth}
              className={`h-6 w-6 rounded-md transition flex items-center justify-center cursor-pointer select-none shrink-0 ${
                canvasWidth !== 'standard'
                  ? 'bg-white/[0.08] text-[var(--accent-primary)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.05]'
              }`}
              title={
                canvasWidth === 'wide'
                  ? '전체 폭으로 전환'
                  : canvasWidth === 'full'
                  ? '표준 폭으로 전환'
                  : '넓은 폭으로 전환'
              }
              aria-label="Document width toggle"
              aria-pressed={canvasWidth !== 'standard'}
            >
              <MoveHorizontal className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>

          {/* View Mode Switcher: Icon-Only 2-mode segmented control ('대화 에디터' vs '바이브 캔버스') */}
          <div
            id="editor-mode-switcher"
            role="group"
            aria-label="편집 모드 전환"
            className="bg-white/[0.03] border border-white/[0.07] rounded-lg p-0.5 flex items-center gap-0.5 shrink-0"
          >
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => handleModeSelect('wysiwyg')}
              className={`w-6 h-6 rounded-md transition flex items-center justify-center cursor-pointer select-none ${
                internalMode === 'wysiwyg'
                  ? 'bg-white/[0.09] text-[var(--text-main)] shadow-sm'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
              }`}
              title={et.wysiwyg}
              aria-label={et.wysiwyg}
              aria-pressed={internalMode === 'wysiwyg'}
            >
              <PenLine className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => handleModeSelect('vibe-canvas')}
              className={`w-6 h-6 rounded-md transition flex items-center justify-center cursor-pointer select-none ${
                internalMode === 'vibe-canvas'
                  ? 'bg-white/[0.09] text-[var(--accent-primary)] shadow-sm'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
              }`}
              title="바이브 캔버스"
              aria-label="바이브 캔버스"
              aria-pressed={internalMode === 'vibe-canvas'}
            >
              <BookOpen className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>
          </div>

          {/* Drawing Canvas Toggle (PenTool icon) */}
          <button
            id="editor-freeform-memo-toggle"
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={handleToggleDrawing}
            className={`h-6 w-6 rounded-md transition flex items-center justify-center cursor-pointer select-none shrink-0 ${
              activeDrawing
                ? 'bg-white/[0.08] text-[var(--accent-primary)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.05]'
            }`}
            title={activeDrawing ? et.drawingClose : et.drawingOpen}
            aria-label="Drawing canvas"
          >
            <PenTool className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>

          {/* Fullscreen Focus Toggle */}
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={handleToggleFullscreen}
            className={`h-6 w-6 rounded-md transition flex items-center justify-center cursor-pointer select-none shrink-0 ${
              activeFullscreen
                ? 'bg-white/[0.08] text-[var(--accent-primary)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.05]'
            }`}
            title={activeFullscreen ? et.fullscreenExit : et.fullscreen}
            aria-label="Fullscreen toggle"
          >
            {activeFullscreen ? (
              <Minimize2 className="w-3.5 h-3.5" strokeWidth={1.75} />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" strokeWidth={1.75} />
            )}
          </button>
        </div>
        </div>
      </div>

      {/* Undocked Floating Toolbar Windows */}
      {toolbarLayout.order.map((groupId) => {
        const floatingPos = toolbarLayout.floating[groupId];
        if (!floatingPos) return null;
        const content = renderToolbarGroupContent(groupId);
        if (!content) return null;
        return (
          <FloatingToolbarWindow
            key={`floating-${groupId}`}
            groupId={groupId}
            title={TOOLBAR_GROUP_LABELS[groupId]}
            position={floatingPos}
            onMove={handleMoveFloatingGroup}
            onToggleCollapse={handleToggleFloatingCollapse}
            onDock={handleDockGroup}
          >
            {content}
          </FloatingToolbarWindow>
        );
      })}

      {/* Typography Dropdown Popovers (Anchored outside overflow-x-auto strip, Vibe Canvas only) */}
      {isVibeCanvasMode && openTypographyMenu === 'font' && (
        <div
          ref={typographyPopoverRef}
          id="vibe-font-family-popover"
          style={{ top: `${typographyPopoverPos.top}px`, left: `${typographyPopoverPos.left}px` }}
          onMouseDown={(e) => e.preventDefault()}
          className="absolute z-[var(--z-floating-menu)] w-56 max-h-[340px] overflow-y-auto custom-scrollbar rounded-lg bg-[var(--bg-elevated)] border border-white/[0.08] shadow-[0_16px_36px_-10px_rgba(0,0,0,0.85)] p-1.5 space-y-2 select-none"
          role="menu"
        >
          {VIBE_FONT_CATEGORIES.map((cat) => {
            const presets = VIBE_FONT_PRESETS.filter((p) => p.category === cat.id);
            return (
              <div key={cat.id} className="space-y-0.5">
                <div className="px-2 py-0.5 text-[10px] font-medium text-[var(--text-tertiary)]">
                  {cat.label}
                </div>
                {presets.map((preset) => {
                  const isSelected = preset.id === vibeFontFamily;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        setVibeFontFamily(preset.id);
                        setOpenTypographyMenu(null);
                      }}
                      className={`w-full h-7 px-2 rounded-lg flex items-center justify-between text-[11px] transition cursor-pointer ${
                        isSelected
                          ? 'bg-white/[0.08] text-[var(--text-main)] font-medium'
                          : 'text-[var(--text-secondary)] hover:bg-white/[0.04] hover:text-[var(--text-main)]'
                      }`}
                      role="menuitemradio"
                      aria-checked={isSelected}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <span
                          className="text-xs w-6 text-center text-[var(--text-tertiary)] shrink-0"
                          style={{ fontFamily: preset.stack }}
                        >
                          {preset.sample}
                        </span>
                        <span className="truncate" style={{ fontFamily: preset.stack }}>
                          {preset.label}
                        </span>
                      </span>
                      {isSelected && <Check className="w-3 h-3 text-[var(--accent-primary)] shrink-0" />}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
      )}

      {isVibeCanvasMode && openTypographyMenu === 'size' && (
        <div
          ref={typographyPopoverRef}
          id="vibe-font-size-popover"
          style={{ top: `${typographyPopoverPos.top}px`, left: `${typographyPopoverPos.left}px` }}
          onMouseDown={(e) => e.preventDefault()}
          className="absolute z-[var(--z-floating-menu)] w-36 rounded-lg bg-[var(--bg-elevated)] border border-white/[0.08] shadow-[0_16px_36px_-10px_rgba(0,0,0,0.85)] p-1 space-y-0.5 select-none"
          role="menu"
        >
          {VIBE_FONT_SIZES.map((sz) => {
            const isSelected = vibeFontSize === sz;
            return (
              <button
                key={sz}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  setVibeFontSize(sz);
                  setOpenTypographyMenu(null);
                }}
                className={`w-full h-7 px-2 rounded-lg flex items-center justify-between text-[11px] font-mono tabular-nums transition cursor-pointer ${
                  isSelected
                    ? 'bg-white/[0.08] text-[var(--text-main)] font-medium'
                    : 'text-[var(--text-secondary)] hover:bg-white/[0.04] hover:text-[var(--text-main)]'
                }`}
                role="menuitemradio"
                aria-checked={isSelected}
              >
                <span>{sz}px</span>
                {isSelected && <Check className="w-3 h-3 text-[var(--accent-primary)] shrink-0" />}
              </button>
            );
          })}
        </div>
      )}

      {isVibeCanvasMode && openTypographyMenu === 'lineHeight' && (
        <div
          ref={typographyPopoverRef}
          id="vibe-line-height-popover"
          style={{ top: `${typographyPopoverPos.top}px`, left: `${typographyPopoverPos.left}px` }}
          onMouseDown={(e) => e.preventDefault()}
          className="absolute z-[var(--z-floating-menu)] w-36 rounded-lg bg-[var(--bg-elevated)] border border-white/[0.08] shadow-[0_16px_36px_-10px_rgba(0,0,0,0.85)] p-1 space-y-0.5 select-none"
          role="menu"
        >
          {VIBE_LINE_HEIGHT_PRESETS.map((lh) => {
            const isSelected = vibeLineHeight === lh.value;
            return (
              <button
                key={lh.value}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  setVibeLineHeight(lh.value);
                  setOpenTypographyMenu(null);
                }}
                className={`w-full h-7 px-2 rounded-lg flex items-center justify-between text-[11px] transition cursor-pointer ${
                  isSelected
                    ? 'bg-white/[0.08] text-[var(--text-main)] font-medium'
                    : 'text-[var(--text-secondary)] hover:bg-white/[0.04] hover:text-[var(--text-main)]'
                }`}
                role="menuitemradio"
                aria-checked={isSelected}
              >
                <span>{lh.label}</span>
                <span className="flex items-center gap-1.5 font-mono text-[10px] text-[var(--text-tertiary)]">
                  <span>{lh.value}</span>
                  {isSelected && <Check className="w-3 h-3 text-[var(--accent-primary)] shrink-0" />}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Matte Text Color & Editorial Highlight Popover (Anchored outside overflow-x-auto strip, Vibe Canvas only) */}
      {isVibeCanvasMode && colorPopoverOpen && (
        <div
          ref={colorPopoverRef}
          id="vibe-color-highlight-popover"
          style={{ top: `${colorPopoverPos.top}px`, left: `${colorPopoverPos.left}px` }}
          onMouseDown={(e) => e.preventDefault()}
          className="absolute z-[var(--z-floating-menu)] w-56 bg-[var(--bg-elevated)] border border-[var(--border-hairline)] rounded-lg p-2.5 space-y-2.5 select-none"
          role="dialog"
          aria-label="글자 색상 및 배경 강조"
        >
          <div>
            <div className="text-[10px] font-medium text-[var(--text-tertiary)] mb-1.5">글자 색상</div>
            <div className="flex items-center gap-1.5">
              {VIBE_TEXT_COLORS.map((swatch) => {
                const isDefault = swatch.value === 'inherit';
                const isActive = isDefault
                  ? !activeFormats.textColor
                  : normalizeCssColorForCompare(activeFormats.textColor) ===
                    normalizeCssColorForCompare(swatch.value);
                return (
                  <button
                    key={swatch.id}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      handleApplyFormat(`textColor:${swatch.value}`);
                      setColorPopoverOpen(false);
                    }}
                    className={`w-6 h-6 rounded-lg flex items-center justify-center transition cursor-pointer border ${
                      isActive
                        ? 'border-[var(--accent-primary)] bg-white/[0.08]'
                        : 'border-white/[0.08] hover:border-white/[0.2] hover:bg-white/[0.05]'
                    }`}
                    title={swatch.label}
                    aria-label={swatch.label}
                  >
                    <span
                      className="text-xs font-semibold leading-none"
                      style={{ color: isDefault ? 'var(--text-main)' : swatch.value }}
                    >
                      가
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="border-t border-white/[0.07] pt-2">
            <div className="text-[10px] font-medium text-[var(--text-tertiary)] mb-1.5">배경 강조</div>
            <div className="flex items-center gap-1.5">
              {VIBE_TEXT_HIGHLIGHTS.map((swatch) => {
                const isNone = swatch.value === 'none';
                const isActive = isNone
                  ? !activeFormats.textHighlight
                  : normalizeCssColorForCompare(activeFormats.textHighlight) ===
                    normalizeCssColorForCompare(swatch.value);
                return (
                  <button
                    key={swatch.id}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      handleApplyFormat(`textHighlight:${swatch.value}`);
                      setColorPopoverOpen(false);
                    }}
                    className={`w-6 h-6 rounded-lg flex items-center justify-center transition cursor-pointer border ${
                      isActive
                        ? 'border-[var(--accent-primary)] ring-1 ring-[var(--accent-primary)]/40'
                        : 'border-white/[0.1] hover:border-white/[0.25]'
                    }`}
                    style={{
                      backgroundColor: isNone ? 'transparent' : swatch.value,
                    }}
                    title={swatch.label}
                    aria-label={swatch.label}
                  >
                    {isNone ? (
                      <span className="w-3.5 h-[1.5px] bg-[var(--text-tertiary)] -rotate-45 block rounded-full" />
                    ) : isActive ? (
                      <Check className="w-3 h-3 text-[var(--text-main)]" />
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Toolbar Group Dock / Float Manager Popover */}
      {modulesPopoverOpen && (
        <div
          ref={modulesPopoverRef}
          id="toolbar-modules-popover"
          style={{ top: `${modulesPopoverPos.top}px`, left: `${modulesPopoverPos.left}px` }}
          onMouseDown={(e) => e.preventDefault()}
          className="absolute z-[var(--z-floating-menu)] w-52 rounded-xl bg-[var(--bg-elevated)] border border-white/[0.09] shadow-[0_18px_40px_-10px_rgba(0,0,0,0.85)] p-2 space-y-1.5 select-none"
          role="dialog"
          aria-label="툴바 그룹 관리"
        >
          <div className="px-1.5 py-0.5 flex items-center justify-between">
            <span className="text-[10px] font-medium text-[var(--text-tertiary)]">
              툴바 그룹 분리 · 도킹
            </span>
            {isToolbarCustomized && (
              <button
                type="button"
                onClick={handleResetToolbarLayout}
                className="text-[10px] text-[var(--accent-primary)] hover:underline cursor-pointer"
              >
                모두 도킹
              </button>
            )}
          </div>
          {toolbarLayout.order.map((groupId) => {
            if ((groupId === 'typography' || groupId === 'insert') && !isVibeCanvasMode) return null;
            const isFloating = Boolean(toolbarLayout.floating[groupId]);
            return (
              <button
                key={groupId}
                type="button"
                onClick={() => {
                  if (isFloating) {
                    handleDockGroup(groupId);
                  } else {
                    const offsetIdx = Object.keys(toolbarLayout.floating).length;
                    handleUndockGroup(
                      groupId,
                      new DOMRect(120 + offsetIdx * 36, 92 + offsetIdx * 42, 80, 24)
                    );
                  }
                }}
                className="w-full h-7 px-2 rounded-lg flex items-center justify-between text-[11px] text-[var(--text-secondary)] hover:bg-white/[0.05] hover:text-[var(--text-main)] transition cursor-pointer"
              >
                <span>{TOOLBAR_GROUP_LABELS[groupId]}</span>
                <span className="flex items-center gap-1 text-[10px] text-[var(--text-tertiary)]">
                  {isFloating ? (
                    <>
                      <Pin className="w-3 h-3 text-[var(--accent-primary)]" />
                      <span className="text-[var(--accent-primary)]">플로팅</span>
                    </>
                  ) : (
                    <>
                      <PinOff className="w-3 h-3" />
                      <span>도킹</span>
                    </>
                  )}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Paper Size, Orientation, Margin & Tone Popover */}
      {paperLayout.viewMode === 'paper' && paperPopoverOpen && (
        <div
          ref={paperPopoverRef}
          id="vibe-paper-settings-popover"
          style={{ top: `${paperPopoverPos.top}px`, left: `${paperPopoverPos.left}px` }}
          onMouseDown={(e) => e.preventDefault()}
          className="absolute z-[var(--z-floating-menu)] w-64 rounded-xl bg-[var(--bg-elevated)] border border-white/[0.09] shadow-[0_18px_40px_-10px_rgba(0,0,0,0.85)] p-3 space-y-3 select-none"
          role="dialog"
          aria-label="인쇄 용지 설정"
        >
          {/* Paper Sizes */}
          <div>
            <div className="text-[10px] font-medium text-[var(--text-tertiary)] mb-1.5">용지 크기</div>
            <div className="grid grid-cols-3 gap-1">
              {PAPER_SIZE_SPECS.map((spec) => {
                const isSelected = paperLayout.paperSize === spec.id;
                return (
                  <button
                    key={spec.id}
                    type="button"
                    onClick={() => setPaperLayout((prev) => ({ ...prev, paperSize: spec.id }))}
                    className={`h-7 px-2 rounded-lg text-[11px] font-mono transition cursor-pointer border ${
                      isSelected
                        ? 'bg-[var(--accent-primary)]/18 border-[var(--accent-primary)]/50 text-[var(--text-main)] font-semibold'
                        : 'bg-white/[0.02] border-white/[0.07] text-[var(--text-secondary)] hover:bg-white/[0.05] hover:text-[var(--text-main)]'
                    }`}
                  >
                    {spec.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Orientation */}
          <div>
            <div className="text-[10px] font-medium text-[var(--text-tertiary)] mb-1.5">용지 방향</div>
            <div className="grid grid-cols-2 gap-1">
              {(
                [
                  { id: 'portrait', label: '세로' },
                  { id: 'landscape', label: '가로' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setPaperLayout((prev) => ({ ...prev, orientation: opt.id }))}
                  className={`h-7 rounded-lg text-[11px] transition cursor-pointer border ${
                    paperLayout.orientation === opt.id
                      ? 'bg-[var(--accent-primary)]/18 border-[var(--accent-primary)]/50 text-[var(--text-main)] font-medium'
                      : 'bg-white/[0.02] border-white/[0.07] text-[var(--text-secondary)] hover:bg-white/[0.05]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Margin */}
          <div>
            <div className="text-[10px] font-medium text-[var(--text-tertiary)] mb-1.5">용지 여백</div>
            <div className="grid grid-cols-3 gap-1">
              {PAPER_MARGIN_SPECS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setPaperLayout((prev) => ({ ...prev, margin: m.id }))}
                  className={`h-7 rounded-lg text-[11px] transition cursor-pointer border ${
                    paperLayout.margin === m.id
                      ? 'bg-[var(--accent-primary)]/18 border-[var(--accent-primary)]/50 text-[var(--text-main)] font-medium'
                      : 'bg-white/[0.02] border-white/[0.07] text-[var(--text-secondary)] hover:bg-white/[0.05]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {/* Paper Surface Tone */}
          <div>
            <div className="text-[10px] font-medium text-[var(--text-tertiary)] mb-1.5">용지 배경</div>
            <div className="grid grid-cols-2 gap-1">
              {(
                [
                  { id: 'dark', label: '다크 용지' },
                  { id: 'light', label: '인쇄 용지' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setPaperLayout((prev) => ({ ...prev, paperTone: opt.id }))}
                  className={`h-7 rounded-lg text-[11px] transition cursor-pointer border ${
                    paperLayout.paperTone === opt.id
                      ? 'bg-[var(--accent-primary)]/18 border-[var(--accent-primary)]/50 text-[var(--text-main)] font-medium'
                      : 'bg-white/[0.02] border-white/[0.07] text-[var(--text-secondary)] hover:bg-white/[0.05]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
        <Suspense
          fallback={
            <div className="flex-1 min-h-0 flex items-center justify-center text-xs text-[var(--text-tertiary)]">
              편집기 불러오는 중...
            </div>
          }
        >
          <OptimizedEditor
            value={value}
            onChange={(val) => {
              if (!readOnly) {
                onChange(val);
              }
            }}
            onFocus={() => {
              onFocus?.();
              handleCursorActivity();
            }}
            onSelectionChange={handleSelectionUpdate}
            onActiveFormatsChange={setActiveFormats}
            editorRef={activeEditorRef}
            tiptapRef={handleTiptapRef}
            placeholder={placeholder}
            editorTab={mappedEditorTab}
            renderMarkdownToHtml={renderMarkdownToHtml}
            fontSize={vibeFontSize}
            fontFamily={activeFontPreset.stack}
            lineHeight={vibeLineHeight}
            canvasWidth={canvasWidth}
            paperLayout={paperLayout}
            showOutline={showOutline}
            onCloseOutline={() => {
              setShowOutline(false);
              try {
                localStorage.setItem('aipodium_editor_outline_open', 'false');
              } catch {}
            }}
            showMinimap={showMinimap}
            typewriterScroll={typewriterScroll}
            isFindReplaceOpen={isFindReplaceOpen}
            onOpenFindReplace={() => setIsFindReplaceOpen(true)}
            onCloseFindReplace={() => setIsFindReplaceOpen(false)}
            showLineNumbers={effectiveShowLineNumbers}
            showIndentGuides={effectiveShowIndentGuides}
            showStickyScroll={effectiveShowStickyScroll}
            quickJumpMode={quickJumpMode}
            onOpenQuickJump={(m) => setQuickJumpMode(m)}
            onCloseQuickJump={() => setQuickJumpMode(null)}
            onLocationChange={setLocationInfo}
            onToast={onToast}
            activeProvider={activeProvider}
            localEndpoint={localEndpoint}
            selectedModel={selectedModel}
            onOpenInlineModelSettings={onOpenInlineModelSettings}
            cloudApiKey={cloudApiKey}
            apiKeys={apiKeys}
          />
        </Suspense>
      </div>

      {/* Whisper-quiet Live Character & Word Counter + Zoom Footer (Vibe Canvas mode only) */}
      {isVibeCanvasMode && (
        <footer
          id="vibe-canvas-status-footer"
          aria-label="문서 글자 수 및 읽기 시간"
          className="shrink-0 h-6 px-4 border-t border-white/[0.05] flex items-center justify-between gap-4 text-[11px] font-mono text-[var(--text-tertiary)] select-none tabular-nums print:hidden"
        >
          {/* Left: Zoom Controls & Active Paper Spec */}
          <div className="flex items-center gap-1.5">
            <button
              id="editor-zoom-out-btn"
              type="button"
              onClick={() => handleAdjustZoom(-10)}
              disabled={paperLayout.zoom <= MIN_EDITOR_ZOOM}
              className="w-5 h-5 rounded flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.06] disabled:opacity-35 transition cursor-pointer"
              title="화면 축소"
              aria-label="화면 축소"
            >
              <ZoomOut className="w-3 h-3" />
            </button>
            <button
              id="editor-zoom-reset-btn"
              type="button"
              onClick={() => setPaperLayout((prev) => ({ ...prev, zoom: 100 }))}
              className="px-1.5 h-5 rounded text-[10.5px] text-[var(--text-secondary)] hover:bg-white/[0.06] transition cursor-pointer"
              title="100% 기본 배율로 복원"
            >
              {paperLayout.zoom}%
            </button>
            <button
              id="editor-zoom-in-btn"
              type="button"
              onClick={() => handleAdjustZoom(10)}
              disabled={paperLayout.zoom >= MAX_EDITOR_ZOOM}
              className="w-5 h-5 rounded flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.06] disabled:opacity-35 transition cursor-pointer"
              title="화면 확대"
              aria-label="화면 확대"
            >
              <ZoomIn className="w-3 h-3" />
            </button>
            {paperLayout.viewMode === 'paper' && (
              <span className="ml-2 text-[10.5px] text-[var(--text-tertiary)]">
                {getPaperSizeSpec(paperLayout.paperSize).label} · {paperLayout.orientation === 'landscape' ? '가로' : '세로'}
              </span>
            )}
            <span className="h-3 w-px bg-white/[0.08] mx-1.5" />
            <button
              id="editor-jump-line-btn"
              type="button"
              onClick={() => setQuickJumpMode('line')}
              className="px-1.5 h-5 rounded text-[10.5px] text-[var(--text-secondary)] hover:text-[var(--text-main)] hover:bg-white/[0.06] transition cursor-pointer"
              title="줄 번호로 이동"
            >
              줄 {locationInfo.currentLine} / {locationInfo.totalLines}
            </button>
            <button
              id="editor-jump-page-btn"
              type="button"
              onClick={() => setQuickJumpMode('page')}
              className="px-1.5 h-5 rounded text-[10.5px] text-[var(--text-secondary)] hover:text-[var(--text-main)] hover:bg-white/[0.06] transition cursor-pointer"
              title="페이지로 이동"
            >
              페이지 {locationInfo.currentPage} / {locationInfo.totalPages}
            </button>
          </div>

          {/* Right: Live Document Stats */}
          <div className="flex items-center gap-4">
            <span>
              공백 포함 <span className="text-[var(--text-secondary)]/80">{docStats.charWithSpaces.toLocaleString()}자</span>
            </span>
            <span>
              공백 제외 <span className="text-[var(--text-secondary)]/80">{docStats.charWithoutSpaces.toLocaleString()}자</span>
            </span>
            <span>
              단어 수 <span className="text-[var(--text-secondary)]/80">{docStats.wordCount.toLocaleString()}단어</span>
            </span>
            <span>
              예상 읽기 시간 <span className="text-[var(--text-secondary)]/80">약 {docStats.readingMinutes}분</span>
            </span>
          </div>
        </footer>
      )}

      {/* Freeform Drawing Canvas Overlay encapsulated within editor layer */}
      {activeDrawing && (
        <FreeformDrawingOverlay
          isOpen={activeDrawing}
          onClose={() => {
            if (onCloseDrawing) onCloseDrawing();
            setInternalDrawingOpen(false);
          }}
          onInsertImageToEditor={handleInsertDrawing}
          onToast={onToast || (() => {})}
        />
      )}

      {/* Table Grid Picker encapsulated within editor layer */}
      {showTablePicker && (
        <TableGridPicker
          anchorRef={tableAnchorRef}
          onInsertTable={(r, c) => {
            onInsertTable?.(r, c);
            onCloseTablePicker?.();
          }}
          onClose={onCloseTablePicker || (() => {})}
        />
      )}

      <input
        ref={markdownImageInputRef}
        type="file"
        accept={ACCEPTED_IMAGE_INPUT_ACCEPT}
        multiple
        className="hidden"
        aria-hidden="true"
        onChange={handleMarkdownImageFileChange}
      />
    </div>
  );
};

UnifiedEditor.displayName = 'UnifiedEditor';
