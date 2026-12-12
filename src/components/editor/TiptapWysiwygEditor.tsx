import React, { useEffect, useRef, useState, useCallback, useMemo, forwardRef, useImperativeHandle, memo } from 'react';
import { Extension, Mark, Node, mergeAttributes, getHTMLFromFragment } from '@tiptap/core';
import { Fragment } from '@tiptap/pm/model';
import { defaultMarkdownSerializer } from 'prosemirror-markdown';
import { useEditor, EditorContent, ReactNodeViewRenderer, NodeViewWrapper, NodeViewContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { Table } from '@tiptap/extension-table';
import { TableRow } from '@tiptap/extension-table-row';
import { TableCell } from '@tiptap/extension-table-cell';
import { TableHeader } from '@tiptap/extension-table-header';
import { TaskList } from '@tiptap/extension-task-list';
import { TaskItem } from '@tiptap/extension-task-item';
import { Placeholder } from '@tiptap/extension-placeholder';
import { Markdown } from 'tiptap-markdown';
import {
  Sparkles,
  Heading1,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  CheckSquare,
  Table as TableIcon,
  Quote,
  Code,
  Minus,
  Trash2,
  Columns,
  Rows,
  Info,
  Lightbulb,
  AlertTriangle,
  SeparatorHorizontal,
  Shapes,
  ImagePlus
} from 'lucide-react';
import { renderMarkdownToHtml } from '../../utils/markdownParser';
import { sanitizeHtml, sanitizeUrl } from '../../utils/securitySanitizer';
import {
  ACCEPTED_IMAGE_INPUT_ACCEPT,
  isSupportedImageFile,
  processImageOrSvgFile,
  processRawSvgMarkup,
} from '../../utils/imageUploadHelper';
import { extractChangedMarkdownSpan } from '../../utils/rewriteHistory';
import { useLanguage } from '../../context/LanguageContext';
import { useOptionalEditorEventBus } from '../../context/EditorEventBusContext';
import { getEditorTranslations } from '../../locales/editorLocale';
import { TextFloatingBubbleMenu, TextFormatAction } from '../TextFloatingBubbleMenu';
import {
  InteractiveDiagramBlock,
  DEFAULT_DIAGRAM_SHAPES,
  DIAGRAM_DEFAULT_HEIGHT,
  normalizeDiagramPayload,
} from './InteractiveDiagramBlock';
import {
  ResizableImageNodeView,
  normalizeImageAlign,
  normalizeImageWidth,
} from './ResizableImageNodeView';
import type { EditorSelectionBlockType } from '../../types';

export interface ActiveEditorFormats {
  h1: boolean;
  h2: boolean;
  h3: boolean;
  bold: boolean;
  italic: boolean;
  strike: boolean;
  code: boolean;
  bullet: boolean;
  number: boolean;
  task: boolean;
  quote: boolean;
  table: boolean;
  textAlign: 'left' | 'center' | 'right';
  indentLevel: number;
  textColor: string | null;
  textHighlight: string | null;
  canUndo: boolean;
  canRedo: boolean;
}

interface TiptapSlashCommandItem {
  id: string;
  label: string;
  hint: string;
  keywords: string[];
  icon: React.ComponentType<{ className?: string }>;
  isAi?: boolean;
}

const TIPTAP_SLASH_COMMANDS: TiptapSlashCommandItem[] = [
  {
    id: 'ai-draft',
    label: 'AI 초안 작성',
    hint: 'AI',
    keywords: ['ai', 'draft', '초안', '작성', '생성', '글쓰기', 'sparkles'],
    icon: Sparkles,
    isAi: true,
  },
  {
    id: 'h1',
    label: '제목 1',
    hint: '#',
    keywords: ['h1', 'heading1', '제목', '제목1', '대제목', '#'],
    icon: Heading1,
  },
  {
    id: 'h2',
    label: '제목 2',
    hint: '##',
    keywords: ['h2', 'heading2', '제목', '제목2', '중제목', '##'],
    icon: Heading2,
  },
  {
    id: 'h3',
    label: '제목 3',
    hint: '###',
    keywords: ['h3', 'heading3', '제목', '제목3', '소제목', '###'],
    icon: Heading3,
  },
  {
    id: 'bullet',
    label: '글머리 기호 목록',
    hint: '-',
    keywords: ['bullet', 'ul', 'list', '글머리', '목록', '-'],
    icon: List,
  },
  {
    id: 'number',
    label: '번호 매기기 목록',
    hint: '1.',
    keywords: ['ordered', 'ol', 'number', 'list', '번호', '목록', '1.'],
    icon: ListOrdered,
  },
  {
    id: 'task',
    label: '체크리스트',
    hint: '[]',
    keywords: ['task', 'todo', 'check', 'checkbox', '체크', '체크리스트', '할일', '[]'],
    icon: CheckSquare,
  },
  {
    id: 'table',
    label: '표 삽입',
    hint: '3×3',
    keywords: ['table', '표', '테이블', 'grid'],
    icon: TableIcon,
  },
  {
    id: 'quote',
    label: '인용구',
    hint: '>',
    keywords: ['quote', 'blockquote', '인용', '인용구', '>'],
    icon: Quote,
  },
  {
    id: 'callout',
    label: '콜아웃 박스',
    hint: '>!',
    keywords: ['callout', 'alert', 'note', 'tip', 'warning', '콜아웃', '알림', '박스', '메모', '주의'],
    icon: Info,
  },
  {
    id: 'codeblock',
    label: '코드 블록',
    hint: '```',
    keywords: ['code', 'codeblock', 'pre', '코드', '코드블록', '```'],
    icon: Code,
  },
  {
    id: 'rule',
    label: '구분선',
    hint: '---',
    keywords: ['hr', 'rule', 'divider', 'line', '구분선', '가로선', '---'],
    icon: Minus,
  },
  {
    id: 'pagebreak',
    label: '페이지 나누기',
    hint: '쪽',
    keywords: ['pagebreak', 'page', 'break', 'print', '페이지', '페이지나누기', '나누기', '인쇄'],
    icon: SeparatorHorizontal,
  },
  {
    id: 'diagram',
    label: '도형 캔버스',
    hint: '도형',
    keywords: ['diagram', 'shape', 'flowchart', 'canvas', 'box', 'arrow', '도형', '다이어그램', '순서도', '캔버스'],
    icon: Shapes,
  },
  {
    id: 'image',
    label: '이미지 / SVG 삽입',
    hint: '이미지',
    keywords: ['image', 'svg', 'img', 'png', 'jpg', 'webp', 'upload', 'picture', '이미지', '사진', '그림', '외부', '업로드', '삽입'],
    icon: ImagePlus,
  },
];

export interface TiptapWysiwygEditorRef {
  executeCommand: (formatType: string) => void;
  getEditor: () => any;
  insertTable: (rows?: number, cols?: number) => void;
  insertFormattedMarkdown: (markdownText: string, metadataTitle?: string) => string;
  openImagePicker: () => void;
  undo: () => void;
  redo: () => void;
  canUndo: () => boolean;
  canRedo: () => boolean;
  isTableActive: () => boolean;
  addRowAfter: () => void;
  addColumnAfter: () => void;
  deleteRow: () => void;
  deleteColumn: () => void;
  deleteTable: () => void;
  focus: () => void;
}

export interface TiptapWysiwygEditorProps {
  value: string;
  onChange: (markdown: string) => void;
  onFocus?: () => void;
  onSelectionChange?: (selection: { text: string; from?: number; to?: number; blockType?: EditorSelectionBlockType } | null) => void;
  onActiveFormatsChange?: (formats: ActiveEditorFormats) => void;
  onAiEditText?: (prompt: string, targetText: string) => Promise<string | boolean>;
  onAiEditApplied?: (info: {
    prompt: string;
    originalText: string;
    rewrittenText: string;
    startOffset?: number;
    endOffset?: number;
  }) => void;
  isAiLoading?: boolean;
  onToast?: (message: string, type?: 'info' | 'warn' | 'error' | 'success') => void;
  placeholder?: string;
  className?: string;
  fontSize?: number;
  fontFamily?: string;
  lineHeight?: number;
  canvasWidth?: 'standard' | 'wide';
}

function escapeHtmlAttr(val: string): string {
  return val
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export const TiptapImageNode = Node.create({
  name: 'image',
  inline: false,
  group: 'block',
  atom: true,
  selectable: true,
  draggable: true,
  addAttributes() {
    return {
      src: { default: null },
      alt: { default: null },
      title: { default: null },
      width: {
        default: null,
        parseHTML: (element: HTMLElement) =>
          normalizeImageWidth(element.style?.width || element.getAttribute('width')),
      },
      align: {
        default: 'left',
        parseHTML: (element: HTMLElement) => {
          const explicit = element.getAttribute('align') || element.getAttribute('data-align');
          if (explicit === 'center' || explicit === 'right' || explicit === 'left') {
            return explicit;
          }
          const ml = element.style?.marginLeft;
          const mr = element.style?.marginRight;
          if (ml === 'auto' && mr === 'auto') return 'center';
          if (ml === 'auto') return 'right';
          return 'left';
        },
      },
    };
  },
  parseHTML() {
    return [{ tag: 'img[src]' }];
  },
  renderHTML({ HTMLAttributes, node }) {
    const safeSrc = sanitizeUrl(String(HTMLAttributes.src || node.attrs.src || ''));
    const width = normalizeImageWidth(node.attrs.width);
    const align = normalizeImageAlign(node.attrs.align);
    const styleParts: string[] = [];
    if (width) styleParts.push(`width: ${width};`);
    if (align === 'center') {
      styleParts.push('display: block; margin-left: auto; margin-right: auto;');
    } else if (align === 'right') {
      styleParts.push('display: block; margin-left: auto; margin-right: 0;');
    }
    return [
      'img',
      mergeAttributes(HTMLAttributes, {
        src: safeSrc,
        width: width || undefined,
        align: align !== 'left' ? align : undefined,
        style: styleParts.length > 0 ? styleParts.join(' ') : undefined,
        class:
          'max-w-full rounded-lg border border-white/[0.08] my-3 bg-white/[0.02] block object-contain max-h-[420px]',
      }),
    ];
  },
  addNodeView() {
    return ReactNodeViewRenderer(ResizableImageNodeView);
  },
  addCommands(): any {
    return {
      setResizableImage:
        (attrs: { src: string; alt?: string; title?: string; width?: string | null; align?: 'left' | 'center' | 'right' }) =>
        ({ chain }: any) => {
          const safeSrc = sanitizeUrl(String(attrs?.src || ''));
          if (!safeSrc) return false;
          return chain()
            .insertContent([
              {
                type: this.name,
                attrs: {
                  src: safeSrc,
                  alt: attrs.alt || '',
                  title: attrs.title || null,
                  width: normalizeImageWidth(attrs.width),
                  align: normalizeImageAlign(attrs.align),
                },
              },
              { type: 'paragraph' },
            ])
            .run();
        },
    };
  },
  addStorage() {
    return {
      markdown: {
        serialize(state: any, node: any) {
          const safeSrc = sanitizeUrl(String(node.attrs.src || ''));
          if (!safeSrc) {
            state.closeBlock(node);
            return;
          }
          const width = normalizeImageWidth(node.attrs.width);
          const align = normalizeImageAlign(node.attrs.align);

          if (!width && align === 'left') {
            const alt = state.esc(node.attrs.alt || '');
            const src = safeSrc.replace(/[\(\)]/g, '\\$&');
            const title = node.attrs.title
              ? ` "${String(node.attrs.title).replace(/"/g, '\\"')}"`
              : '';
            state.write(`![${alt}](${src}${title})`);
            state.closeBlock(node);
            return;
          }

          const attrs: string[] = [`src="${escapeHtmlAttr(safeSrc)}"`];
          if (node.attrs.alt) {
            attrs.push(`alt="${escapeHtmlAttr(String(node.attrs.alt))}"`);
          }
          if (node.attrs.title) {
            attrs.push(`title="${escapeHtmlAttr(String(node.attrs.title))}"`);
          }
          if (width) {
            attrs.push(`width="${escapeHtmlAttr(width)}"`);
          }
          attrs.push(`align="${align}"`);

          const styleParts: string[] = [];
          if (width) styleParts.push(`width: ${width};`);
          if (align === 'center') {
            styleParts.push('display: block; margin-left: auto; margin-right: auto;');
          } else if (align === 'right') {
            styleParts.push('display: block; margin-left: auto; margin-right: 0;');
          } else {
            styleParts.push('display: block; margin-right: auto;');
          }
          attrs.push(`style="${escapeHtmlAttr(styleParts.join(' '))}"`);

          state.write(`<img ${attrs.join(' ')} />`);
          state.closeBlock(node);
        },
        parse: {},
      },
    };
  },
});

export const TiptapResizableImageNode = TiptapImageNode;

const MIN_INDENT_LEVEL = 0;
const MAX_INDENT_LEVEL = 6;

function clampIndentLevel(value: unknown): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return MIN_INDENT_LEVEL;
  return Math.max(MIN_INDENT_LEVEL, Math.min(MAX_INDENT_LEVEL, Math.round(num)));
}

function attachParagraphAndHeadingHtmlFallback(editor: any) {
  const mdStorage = (editor?.storage as any)?.markdown;
  if (!mdStorage?.serializer) return;
  const serializer = mdStorage.serializer;
  if ((serializer as any).__vibeBlockHtmlFallbackAttached) return;
  (serializer as any).__vibeBlockHtmlFallbackAttached = true;

  const proto = Object.getPrototypeOf(serializer);
  const baseNodesDescriptor =
    Object.getOwnPropertyDescriptor(serializer, 'nodes') ||
    Object.getOwnPropertyDescriptor(proto, 'nodes');
  if (baseNodesDescriptor?.get) {
    Object.defineProperty(serializer, 'nodes', {
      configurable: true,
      get() {
        const baseNodes = baseNodesDescriptor.get!.call(this);
        return {
          ...baseNodes,
          paragraph: (state: any, node: any, parent: any, index: number) => {
            const align = node.attrs?.textAlign;
            const indent = clampIndentLevel(node.attrs?.indent);
            if ((align && align !== 'left') || indent > 0) {
              state.write(getHTMLFromFragment(Fragment.from(node), node.type.schema));
              state.closeBlock(node);
              return;
            }
            if (typeof baseNodes.paragraph === 'function') {
              baseNodes.paragraph(state, node, parent, index);
            } else {
              defaultMarkdownSerializer.nodes.paragraph(state, node, parent, index);
            }
          },
          heading: (state: any, node: any, parent: any, index: number) => {
            const align = node.attrs?.textAlign;
            const indent = clampIndentLevel(node.attrs?.indent);
            if ((align && align !== 'left') || indent > 0) {
              state.write(getHTMLFromFragment(Fragment.from(node), node.type.schema));
              state.closeBlock(node);
              return;
            }
            if (typeof baseNodes.heading === 'function') {
              baseNodes.heading(state, node, parent, index);
            } else {
              defaultMarkdownSerializer.nodes.heading(state, node, parent, index);
            }
          },
        };
      },
    });
  }
}

export const TiptapTextAlignExtension = Extension.create({
  name: 'textAlign',
  priority: 10,
  addOptions() {
    return {
      types: ['heading', 'paragraph'],
      alignments: ['left', 'center', 'right'] as const,
      defaultAlignment: 'left' as const,
    };
  },
  addGlobalAttributes() {
    return [
      {
        types: this.options.types,
        attributes: {
          textAlign: {
            default: this.options.defaultAlignment,
            parseHTML: (element: HTMLElement) => {
              const align = element.style?.textAlign;
              return align === 'center' || align === 'right' || align === 'left' ? align : 'left';
            },
            renderHTML: (attributes: Record<string, any>) => {
              if (!attributes.textAlign || attributes.textAlign === 'left') {
                return {};
              }
              return { style: `text-align: ${attributes.textAlign}` };
            },
          },
        },
      },
    ];
  },
  addCommands(): any {
    return {
      setTextAlign:
        (alignment: 'left' | 'center' | 'right') =>
        ({ commands }: any) => {
          const updatedHeading = commands.updateAttributes('heading', { textAlign: alignment });
          const updatedParagraph = commands.updateAttributes('paragraph', { textAlign: alignment });
          return updatedHeading || updatedParagraph;
        },
      unsetTextAlign:
        () =>
        ({ commands }: any) => {
          const resetHeading = commands.resetAttributes('heading', 'textAlign');
          const resetParagraph = commands.resetAttributes('paragraph', 'textAlign');
          return resetHeading || resetParagraph;
        },
    };
  },
  onBeforeCreate() {
    attachParagraphAndHeadingHtmlFallback(this.editor);
  },
});

function updateSelectionBlockIndent(state: any, tr: any, dispatch: any, deltaOrLevel: { delta?: 1 | -1; level?: number }): boolean {
  const { from, to } = state.selection;
  let changed = false;

  state.doc.nodesBetween(from, to, (node: any, pos: number, parent: any) => {
    const typeName = node?.type?.name;
    if (
      typeName === 'bulletList' ||
      typeName === 'orderedList' ||
      typeName === 'taskList' ||
      typeName === 'codeBlock' ||
      typeName === 'table'
    ) {
      return false;
    }
    if (typeName === 'paragraph' || typeName === 'heading') {
      const parentName = parent?.type?.name;
      if (parentName === 'listItem' || parentName === 'taskItem') {
        return false;
      }
      const current = clampIndentLevel(node.attrs?.indent);
      const next =
        typeof deltaOrLevel.level === 'number'
          ? clampIndentLevel(deltaOrLevel.level)
          : clampIndentLevel(current + (deltaOrLevel.delta || 0));
      if (next !== current) {
        tr.setNodeMarkup(pos, undefined, {
          ...node.attrs,
          indent: next,
        });
        changed = true;
      }
      return false;
    }
    return true;
  });

  if (changed && dispatch) {
    dispatch(tr);
  }
  return changed;
}

export const TiptapIndentExtension = Extension.create({
  name: 'indent',
  priority: 50,
  addOptions() {
    return {
      types: ['heading', 'paragraph'],
      minLevel: MIN_INDENT_LEVEL,
      maxLevel: MAX_INDENT_LEVEL,
      isSlashMenuOpen: undefined as (() => boolean) | undefined,
    };
  },
  addGlobalAttributes() {
    return [
      {
        types: this.options.types,
        attributes: {
          indent: {
            default: MIN_INDENT_LEVEL,
            parseHTML: (element: HTMLElement) => {
              const rawAttr = element.getAttribute('data-indent');
              if (rawAttr !== null) {
                const parsed = Number.parseInt(rawAttr, 10);
                if (!Number.isNaN(parsed)) {
                  return clampIndentLevel(parsed);
                }
              }
              const ml = (element.style?.marginLeft || '').trim();
              const remMatch = ml.match(/^([\d.]+)\s*r?em$/i);
              if (remMatch) {
                return clampIndentLevel(Number.parseFloat(remMatch[1]) / 2);
              }
              const pxMatch = ml.match(/^([\d.]+)\s*px$/i);
              if (pxMatch) {
                return clampIndentLevel(Number.parseFloat(pxMatch[1]) / 32);
              }
              return MIN_INDENT_LEVEL;
            },
            renderHTML: (attributes: Record<string, any>) => {
              const level = clampIndentLevel(attributes.indent);
              if (level <= 0) {
                return {};
              }
              return {
                'data-indent': String(level),
                style: `margin-left: ${level * 2}rem`,
              };
            },
          },
        },
      },
    ];
  },
  addCommands(): any {
    return {
      increaseIndent:
        () =>
        ({ state, tr, dispatch }: any) =>
          updateSelectionBlockIndent(state, tr, dispatch, { delta: 1 }),
      decreaseIndent:
        () =>
        ({ state, tr, dispatch }: any) =>
          updateSelectionBlockIndent(state, tr, dispatch, { delta: -1 }),
      setIndent:
        (level: number) =>
        ({ state, tr, dispatch }: any) =>
          updateSelectionBlockIndent(state, tr, dispatch, { level }),
    };
  },
  addKeyboardShortcuts() {
    const isBlockedContext = () =>
      Boolean(this.options.isSlashMenuOpen?.()) ||
      this.editor.isActive('bulletList') ||
      this.editor.isActive('orderedList') ||
      this.editor.isActive('taskList') ||
      this.editor.isActive('table') ||
      this.editor.isActive('codeBlock');

    return {
      Tab: () => {
        if (isBlockedContext()) {
          return false;
        }
        (this.editor.commands as any).increaseIndent();
        return true;
      },
      'Shift-Tab': () => {
        if (isBlockedContext()) {
          return false;
        }
        (this.editor.commands as any).decreaseIndent();
        return true;
      },
    };
  },
  onBeforeCreate() {
    attachParagraphAndHeadingHtmlFallback(this.editor);
  },
});

const TiptapTextColorMark = Mark.create({
  name: 'textColor',
  addAttributes() {
    return {
      color: {
        default: null,
        parseHTML: (element: HTMLElement) => element.style?.color || null,
        renderHTML: (attributes: Record<string, any>) => {
          if (!attributes.color) return {};
          return { style: `color: ${attributes.color}` };
        },
      },
    };
  },
  parseHTML() {
    return [
      {
        tag: 'span',
        getAttrs: (element: string | HTMLElement) => {
          if (typeof element === 'string') return false;
          return element.style?.color ? {} : false;
        },
      },
    ];
  },
  renderHTML({ HTMLAttributes }) {
    return ['span', mergeAttributes(HTMLAttributes), 0];
  },
  addCommands(): any {
    return {
      setTextColor:
        (color: string | null) =>
        ({ chain }: any) => {
          if (!color || color === 'inherit') {
            return chain().unsetMark('textColor').run();
          }
          return chain().setMark('textColor', { color }).run();
        },
      unsetTextColor:
        () =>
        ({ chain }: any) => {
          return chain().unsetMark('textColor').run();
        },
    };
  },
});

const TiptapTextHighlightMark = Mark.create({
  name: 'textHighlight',
  addAttributes() {
    return {
      color: {
        default: null,
        parseHTML: (element: HTMLElement) =>
          element.style?.backgroundColor ||
          (element.tagName === 'MARK' ? 'rgba(251, 191, 36, 0.20)' : null),
        renderHTML: (attributes: Record<string, any>) => {
          if (!attributes.color) return {};
          return {
            style: `background-color: ${attributes.color}`,
            class: 'vibe-highlight-mark',
          };
        },
      },
    };
  },
  parseHTML() {
    return [{ tag: 'mark' }];
  },
  renderHTML({ HTMLAttributes }) {
    return ['mark', mergeAttributes(HTMLAttributes), 0];
  },
  addCommands(): any {
    return {
      setTextHighlight:
        (color: string | null) =>
        ({ chain }: any) => {
          if (!color || color === 'none') {
            return chain().unsetMark('textHighlight').run();
          }
          return chain().setMark('textHighlight', { color }).run();
        },
      unsetTextHighlight:
        () =>
        ({ chain }: any) => {
          return chain().unsetMark('textHighlight').run();
        },
    };
  },
});

export type CalloutVariant = 'info' | 'warning' | 'tip';

const CALLOUT_VARIANT_ORDER: CalloutVariant[] = ['info', 'tip', 'warning'];

function stripCalloutPrefix(element: Element, prefixLength: number): void {
  const walker = element.ownerDocument.createTreeWalker(
    element,
    NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT
  );
  let remaining = prefixLength;
  let removedNewline = false;
  let node: globalThis.Node | null;

  while ((node = walker.nextNode())) {
    if (node.nodeType === globalThis.Node.TEXT_NODE) {
      const text = node as Text;
      if (remaining > 0) {
        const count = Math.min(remaining, text.length);
        text.deleteData(0, count);
        remaining -= count;
      }
      if (remaining === 0) {
        const whitespace = text.data.match(removedNewline ? /^[ \t]*/ : /^[ \t]*\n?/);
        const leading = whitespace?.[0] || '';
        if (leading.includes('\n')) removedNewline = true;
        text.deleteData(0, leading.length);
        if (text.length > 0) break;
      }
    } else if (remaining === 0) {
      const child = node as Element;
      if (child.tagName === 'BR') {
        child.remove();
        break;
      }
      if (!child.hasChildNodes() && !['SPAN', 'STRONG', 'EM', 'B', 'I'].includes(child.tagName)) break;
    }
  }
}

const CalloutNodeView: React.FC<any> = ({ node, updateAttributes }) => {
  const rawVariant = node?.attrs?.variant;
  const variant: CalloutVariant =
    rawVariant === 'tip' || rawVariant === 'warning' ? rawVariant : 'info';

  const borderAccentClass =
    variant === 'tip'
      ? 'border-l-emerald-400'
      : variant === 'warning'
      ? 'border-l-amber-400'
      : 'border-l-[var(--accent-primary)]';

  const iconColorClass =
    variant === 'tip'
      ? 'text-emerald-400'
      : variant === 'warning'
      ? 'text-amber-400'
      : 'text-[var(--accent-primary)]';

  const VariantIcon =
    variant === 'tip' ? Lightbulb : variant === 'warning' ? AlertTriangle : Info;

  const handleCycleVariant = (e: React.MouseEvent) => {
    e.preventDefault();
    const idx = CALLOUT_VARIANT_ORDER.indexOf(variant);
    const nextVariant = CALLOUT_VARIANT_ORDER[(idx + 1) % CALLOUT_VARIANT_ORDER.length];
    updateAttributes({ variant: nextVariant });
  };

  return (
    <NodeViewWrapper
      data-callout={variant}
      className={`vibe-callout vibe-callout-${variant} my-3 px-4 py-3 rounded-xl border border-white/[0.08] bg-white/[0.03] flex gap-3 items-start border-l-2 ${borderAccentClass}`}
    >
      <button
        type="button"
        contentEditable={false}
        onMouseDown={(e) => e.preventDefault()}
        onClick={handleCycleVariant}
        title="콜아웃 유형 변경"
        aria-label="콜아웃 유형 변경"
        className={`mt-0.5 shrink-0 rounded-md p-0.5 hover:bg-white/[0.06] transition-colors cursor-pointer select-none ${iconColorClass}`}
      >
        <VariantIcon className="w-4 h-4" />
      </button>
      <NodeViewContent className="vibe-callout-body flex-1 min-w-0" />
    </NodeViewWrapper>
  );
};

export const TiptapCalloutNode = Node.create({
  name: 'callout',
  group: 'block',
  content: 'block+',
  defining: true,
  addAttributes() {
    return {
      variant: {
        default: 'info' as CalloutVariant,
        parseHTML: (element: HTMLElement) => {
          const attr = element.getAttribute('data-callout');
          if (attr === 'tip' || attr === 'warning' || attr === 'info') {
            return attr;
          }
          if (element.classList.contains('vibe-callout-tip')) return 'tip';
          if (element.classList.contains('vibe-callout-warning')) return 'warning';
          return 'info';
        },
        renderHTML: (attributes: Record<string, any>) => ({
          'data-callout': attributes.variant || 'info',
        }),
      },
    };
  },
  parseHTML() {
    return [
      {
        tag: 'div.vibe-callout',
        contentElement: (node: any) => node?.querySelector?.('div.vibe-callout-body') || node,
      },
      {
        tag: 'div[data-callout]',
        contentElement: (node: any) => node?.querySelector?.('div.vibe-callout-body') || node,
      },
    ];
  },
  renderHTML({ HTMLAttributes }) {
    const rawVariant = HTMLAttributes['data-callout'] || HTMLAttributes.variant;
    const variant: CalloutVariant =
      rawVariant === 'tip' || rawVariant === 'warning' ? rawVariant : 'info';
    const borderAccentClass =
      variant === 'tip'
        ? 'border-l-emerald-400'
        : variant === 'warning'
        ? 'border-l-amber-400'
        : 'border-l-[var(--accent-primary)]';
    const badgeLabel = variant === 'tip' ? 'TIP' : variant === 'warning' ? 'WARNING' : 'NOTE';
    return [
      'div',
      mergeAttributes(HTMLAttributes, {
        'data-callout': variant,
        class: `vibe-callout vibe-callout-${variant} my-3 px-4 py-3 rounded-xl border border-white/[0.08] bg-white/[0.03] flex gap-3 items-start border-l-2 ${borderAccentClass}`,
      }),
      ['span', { class: 'vibe-callout-badge shrink-0 select-none text-[11px] font-semibold mt-0.5', contenteditable: 'false' }, badgeLabel],
      ['div', { class: 'vibe-callout-body flex-1 min-w-0' }, 0],
    ];
  },
  addNodeView() {
    return ReactNodeViewRenderer(CalloutNodeView);
  },
  addCommands(): any {
    return {
      setCallout:
        (attributes?: { variant?: CalloutVariant }) =>
        ({ commands }: any) => {
          return commands.wrapIn(this.name, attributes || { variant: 'info' });
        },
      toggleCallout:
        (attributes?: { variant?: CalloutVariant }) =>
        ({ commands }: any) => {
          return commands.toggleWrap(this.name, attributes || { variant: 'info' });
        },
      unsetCallout:
        () =>
        ({ commands }: any) => {
          return commands.lift(this.name);
        },
    };
  },
  addKeyboardShortcuts() {
    return {
      Backspace: () => {
        const { selection } = this.editor.state;
        const { empty, $from } = selection;
        if (!empty || $from.parentOffset !== 0 || !this.editor.isActive(this.name)) {
          return false;
        }
        if ($from.parent.textContent.length === 0) {
          return this.editor.commands.lift(this.name);
        }
        return false;
      },
    };
  },
  addStorage() {
    return {
      markdown: {
        serialize(state: any, node: any) {
          const variant = node.attrs?.variant;
          const tag =
            variant === 'tip'
              ? '[!TIP]'
              : variant === 'warning'
              ? '[!WARNING]'
              : '[!NOTE]';
          const innerState = new state.constructor(state.nodes, state.marks, state.options);
          innerState.renderContent(node);
          const innerMd = (innerState.out || '').replace(/\n+$/, '');
          const lines = innerMd ? innerMd.split('\n') : [''];
          const allLines = [
            `> ${tag}`,
            ...lines.map((line: string) => (line.length > 0 ? `> ${line}` : '>')),
          ];
          allLines.forEach((line: string, idx: number) => {
            state.write(line);
            if (idx < allLines.length - 1) {
              state.ensureNewLine();
            }
          });
          state.closeBlock(node);
        },
        parse: {
          updateDOM(element: HTMLElement) {
            const blockquotes = Array.from(element.querySelectorAll('blockquote'));
            for (const bq of blockquotes) {
              const firstEl = bq.firstElementChild;
              if (!firstEl || firstEl.tagName !== 'P') continue;
              const rawText = firstEl.textContent || '';
              const alertMatch = rawText.match(/^\s*\[!(NOTE|TIP|WARNING)\]/i);
              if (!alertMatch) continue;

              const alertKey = alertMatch[1].toUpperCase();
              const variant: CalloutVariant =
                alertKey === 'TIP' ? 'tip' : alertKey === 'WARNING' ? 'warning' : 'info';

              stripCalloutPrefix(firstEl, alertMatch[0].length);
              if (!(firstEl.textContent || '').trim() && !firstEl.querySelector('*')) {
                firstEl.remove();
              }

              const doc = element.ownerDocument;
              const wrapper = doc.createElement('div');
              wrapper.className = `vibe-callout vibe-callout-${variant}`;
              wrapper.setAttribute('data-callout', variant);
              const body = doc.createElement('div');
              body.className = 'vibe-callout-body';
              while (bq.firstChild) {
                body.appendChild(bq.firstChild);
              }
              if (!body.firstElementChild) {
                const emptyP = doc.createElement('p');
                body.appendChild(emptyP);
              }
              wrapper.appendChild(body);
              bq.replaceWith(wrapper);
            }
          },
        },
      },
    };
  },
});

export const TiptapPageBreakNode = Node.create({
  name: 'pageBreak',
  inline: false,
  group: 'block',
  atom: true,
  selectable: true,
  draggable: false,
  parseHTML() {
    return [
      { tag: 'div.vibe-page-break' },
      { tag: 'div[data-page-break]' },
      { tag: 'hr[data-page-break]' },
      {
        tag: 'div',
        getAttrs: (element: string | HTMLElement) => {
          if (typeof element === 'string') return false;
          const pba = element.style?.pageBreakAfter || element.style?.breakAfter;
          return pba === 'always' || pba === 'page' ? {} : false;
        },
      },
    ];
  },
  renderHTML({ HTMLAttributes }) {
    return [
      'div',
      mergeAttributes(HTMLAttributes, {
        'data-page-break': 'true',
        contenteditable: 'false',
        class: 'vibe-page-break my-5 flex items-center gap-3 select-none',
      }),
      ['span', { class: 'vibe-page-break-line flex-1 border-t border-dashed border-white/[0.14]' }],
      [
        'span',
        { class: 'vibe-page-break-label text-[11px] font-mono text-[var(--text-tertiary)] shrink-0' },
        '--- 다음 페이지 ---',
      ],
      ['span', { class: 'vibe-page-break-line flex-1 border-t border-dashed border-white/[0.14]' }],
    ];
  },
  addCommands(): any {
    return {
      setPageBreak:
        () =>
        ({ chain }: any) => {
          return chain()
            .insertContent([{ type: 'pageBreak' }, { type: 'paragraph' }])
            .run();
        },
    };
  },
  addStorage() {
    return {
      markdown: {
        serialize(state: any, node: any) {
          state.write('<div class="vibe-page-break"></div>');
          state.closeBlock(node);
        },
        parse: {},
      },
    };
  },
});

function parseDiagramAttrsFromElement(element: string | HTMLElement) {
  if (typeof element === 'string') return false;
  const payloadText =
    element.querySelector?.('.vibe-diagram-payload')?.textContent ||
    element.querySelector?.('code')?.textContent ||
    element.textContent ||
    '';
  try {
    const parsed = JSON.parse(payloadText.trim());
    return normalizeDiagramPayload(parsed);
  } catch {
    return {
      height: DIAGRAM_DEFAULT_HEIGHT,
      showGrid: true,
      shapes: DEFAULT_DIAGRAM_SHAPES,
    };
  }
}

export const TiptapDiagramNode = Node.create({
  name: 'diagramBlock',
  priority: 60,
  inline: false,
  group: 'block',
  atom: true,
  selectable: true,
  draggable: false,
  addAttributes() {
    return {
      height: { default: DIAGRAM_DEFAULT_HEIGHT },
      showGrid: { default: true },
      shapes: { default: DEFAULT_DIAGRAM_SHAPES },
    };
  },
  parseHTML() {
    return [
      { tag: 'div.vibe-diagram-block', getAttrs: parseDiagramAttrsFromElement },
      { tag: 'div[data-diagram-block]', getAttrs: parseDiagramAttrsFromElement },
      { tag: 'pre.vibe-diagram-block', getAttrs: parseDiagramAttrsFromElement },
    ];
  },
  renderHTML({ node }) {
    const payload = normalizeDiagramPayload(node.attrs);
    return [
      'div',
      {
        'data-diagram-block': 'true',
        class: 'vibe-diagram-block',
      },
      ['pre', { class: 'vibe-diagram-payload' }, JSON.stringify(payload)],
    ];
  },
  addNodeView() {
    return ReactNodeViewRenderer(InteractiveDiagramBlock);
  },
  addCommands(): any {
    return {
      setDiagramBlock:
        (attrs?: Partial<{ height: number; showGrid: boolean; shapes: any[] }>) =>
        ({ chain }: any) => {
          const payload = normalizeDiagramPayload(attrs || {});
          return chain()
            .insertContent([
              { type: this.name, attrs: payload },
              { type: 'paragraph' },
            ])
            .run();
        },
    };
  },
  addStorage() {
    return {
      markdown: {
        serialize(state: any, node: any) {
          const payload = normalizeDiagramPayload(node.attrs);
          state.write('```diagram\n' + JSON.stringify(payload) + '\n```');
          state.closeBlock(node);
        },
        parse: {
          updateDOM(element: HTMLElement) {
            const codeEls = Array.from(
              element.querySelectorAll('pre > code.language-diagram, pre > code.language-vibe-diagram')
            );
            for (const codeEl of codeEls) {
              const preEl = codeEl.parentElement;
              if (!preEl) continue;
              const doc = element.ownerDocument;
              const wrapper = doc.createElement('div');
              wrapper.className = 'vibe-diagram-block';
              wrapper.setAttribute('data-diagram-block', 'true');
              const payloadEl = doc.createElement('div');
              payloadEl.className = 'vibe-diagram-payload';
              payloadEl.textContent = codeEl.textContent || '{}';
              wrapper.appendChild(payloadEl);
              preEl.replaceWith(wrapper);
            }
          },
        },
      },
    };
  },
});

const renderMarkdownForTiptapHtml = (md: string): string => {
  const rawHtml = renderMarkdownToHtml(md);
  return rawHtml
    .replace(/^<div class="markdown-body[^"]*">([\s\S]*)<\/div>$/i, '$1')
    .replace(
      /<figure\b[^>]*>\s*(<img\b[^>]*>)\s*(?:<figcaption\b[^>]*>[\s\S]*?<\/figcaption>)?\s*<\/figure>/gi,
      '$1'
    )
    .replace(/<p\b[^>]*>\s*<\/p>/gi, '');
};

const getInitialContent = (md: string): string => {
  if (!md || !md.trim()) return '';
  const trimmed = md.trim();
  if (
    trimmed.startsWith('<!DOCTYPE') ||
    trimmed.startsWith('<html') ||
    (trimmed.startsWith('<div') && !trimmed.startsWith('<div class="markdown-body'))
  ) {
    return sanitizeHtml(trimmed);
  }
  return renderMarkdownForTiptapHtml(trimmed);
};

export const TiptapWysiwygEditor = memo(
  forwardRef<TiptapWysiwygEditorRef, TiptapWysiwygEditorProps>(
    ({ value, onChange, onFocus, onSelectionChange, onActiveFormatsChange, onAiEditText, onAiEditApplied, isAiLoading = false, onToast, placeholder, className, fontSize, fontFamily, lineHeight, canvasWidth = 'standard' }, ref) => {
      const { language } = useLanguage();
      const eventBus = useOptionalEditorEventBus();
      const eventBusRef = useRef(eventBus);
      eventBusRef.current = eventBus;
      const tt = getEditorTranslations(language).tiptap;
      const ttRef = useRef(tt);
      ttRef.current = tt;
      const onChangeRef = useRef(onChange);
      onChangeRef.current = onChange;
      const onFocusRef = useRef(onFocus);
      onFocusRef.current = onFocus;
      const onSelectionChangeRef = useRef(onSelectionChange);
      onSelectionChangeRef.current = onSelectionChange;
      const onActiveFormatsChangeRef = useRef(onActiveFormatsChange);
      onActiveFormatsChangeRef.current = onActiveFormatsChange;
      const onAiEditTextRef = useRef(onAiEditText);
      onAiEditTextRef.current = onAiEditText;
      const onAiEditAppliedRef = useRef(onAiEditApplied);
      onAiEditAppliedRef.current = onAiEditApplied;

      const isInternalUpdateRef = useRef(false);
      const containerRef = useRef<HTMLDivElement>(null);
      const scrollContainerRef = useRef<HTMLDivElement>(null);
      const imageFileInputRef = useRef<HTMLInputElement>(null);
      const editorInstanceRef = useRef<any>(null);
      const onToastRef = useRef(onToast);
      onToastRef.current = onToast;
      const selectionRangeRef = useRef<{ from: number; to: number; text: string } | null>(null);
      const lastDismissedRangeRef = useRef<{ from: number; to: number } | null>(null);
      const isDismissedRef = useRef(false);

      const [selectedText, setSelectedText] = useState('');
      const [hasSelection, setHasSelection] = useState(false);
      const [bubblePos, setBubblePos] = useState<{ top: number; left: number }>({ top: 0, left: 0 });
      const [isBubbleVisible, setIsBubbleVisible] = useState(false);
      const [isLocalAiLoading, setIsLocalAiLoading] = useState(false);
      const [reviewState, setReviewState] = useState<{
        originalText: string;
        rewrittenText: string;
        lastPrompt: string;
        from: number;
        to: number;
        originalSlice: any;
      } | null>(null);
      const reviewStateRef = useRef<{
        originalText: string;
        rewrittenText: string;
        lastPrompt: string;
        from: number;
        to: number;
        originalSlice: any;
      } | null>(null);
      reviewStateRef.current = reviewState;
      const isLoadingRef = useRef(false);
      isLoadingRef.current = Boolean(isAiLoading || isLocalAiLoading);

      // Slash Command (/) Menu State
      const [slashOpen, setSlashOpen] = useState(false);
      const [slashQuery, setSlashQuery] = useState('');
      const [slashIndex, setSlashIndex] = useState(0);
      const [slashPos, setSlashPos] = useState<{ top: number; left: number }>({ top: 0, left: 0 });
      const [slashRange, setSlashRange] = useState<{ from: number; to: number } | null>(null);
      const dismissedSlashFromRef = useRef<number | null>(null);
      const slashItemRefs = useRef<(HTMLButtonElement | null)[]>([]);

      const filteredSlashCommands = useMemo(() => {
        const q = slashQuery.trim().toLowerCase();
        if (!q) return TIPTAP_SLASH_COMMANDS;
        return TIPTAP_SLASH_COMMANDS.filter(
          (cmd) =>
            cmd.label.toLowerCase().includes(q) ||
            cmd.hint.toLowerCase().includes(q) ||
            cmd.keywords.some((kw) => kw.toLowerCase().includes(q))
        );
      }, [slashQuery]);

      const slashOpenRef = useRef(slashOpen);
      slashOpenRef.current = slashOpen;
      const slashIndexRef = useRef(slashIndex);
      slashIndexRef.current = slashIndex;
      const slashRangeRef = useRef(slashRange);
      slashRangeRef.current = slashRange;
      const filteredSlashCommandsRef = useRef(filteredSlashCommands);
      filteredSlashCommandsRef.current = filteredSlashCommands;
      const executeSlashCommandRef = useRef<(cmd: TiptapSlashCommandItem) => void>(() => {});

      const closeSlashMenu = useCallback((rememberDismissed = false) => {
        if (rememberDismissed && slashRangeRef.current) {
          dismissedSlashFromRef.current = slashRangeRef.current.from;
        }
        setSlashOpen(false);
        setSlashQuery('');
        setSlashIndex(0);
        setSlashRange(null);
      }, []);

      const emitActiveFormats = useCallback((currentEditor: any) => {
        if (!currentEditor || !onActiveFormatsChangeRef.current) return;
        const activeAlign: 'left' | 'center' | 'right' = currentEditor.isActive({ textAlign: 'center' })
          ? 'center'
          : currentEditor.isActive({ textAlign: 'right' })
          ? 'right'
          : 'left';
        const activeBlockAttrs = currentEditor.isActive('heading')
          ? currentEditor.getAttributes('heading')
          : currentEditor.getAttributes('paragraph');
        const indentLevel = clampIndentLevel(activeBlockAttrs?.indent);
        onActiveFormatsChangeRef.current({
          h1: currentEditor.isActive('heading', { level: 1 }),
          h2: currentEditor.isActive('heading', { level: 2 }),
          h3: currentEditor.isActive('heading', { level: 3 }),
          bold: currentEditor.isActive('bold'),
          italic: currentEditor.isActive('italic'),
          strike: currentEditor.isActive('strike'),
          code: currentEditor.isActive('code'),
          bullet: currentEditor.isActive('bulletList'),
          number: currentEditor.isActive('orderedList'),
          task: currentEditor.isActive('taskList'),
          quote: currentEditor.isActive('blockquote'),
          table: currentEditor.isActive('table'),
          textAlign: activeAlign,
          indentLevel,
          textColor: (currentEditor.getAttributes('textColor')?.color as string) || null,
          textHighlight: (currentEditor.getAttributes('textHighlight')?.color as string) || null,
          canUndo: Boolean(currentEditor.can().undo()),
          canRedo: Boolean(currentEditor.can().redo()),
        });
      }, []);

      const updateSlashMenuState = useCallback((currentEditor: any) => {
        if (!currentEditor || !currentEditor.isFocused) {
          setSlashOpen(false);
          return;
        }

        const { selection } = currentEditor.state;
        if (!selection.empty || currentEditor.isActive('codeBlock') || currentEditor.isActive('code')) {
          setSlashOpen(false);
          dismissedSlashFromRef.current = null;
          return;
        }

        const { $from } = selection;
        const textBefore = $from.parent.textBetween(0, $from.parentOffset, undefined, '\ufffc');
        const match = textBefore.match(/(?:^|\s)\/([^\s/]*)$/);

        if (!match) {
          setSlashOpen(false);
          setSlashRange(null);
          dismissedSlashFromRef.current = null;
          return;
        }

        const query = match[1] || '';
        const slashFrom = $from.pos - query.length - 1;
        const slashTo = $from.pos;

        if (dismissedSlashFromRef.current === slashFrom) {
          setSlashOpen(false);
          return;
        }
        if (dismissedSlashFromRef.current !== null && dismissedSlashFromRef.current !== slashFrom) {
          dismissedSlashFromRef.current = null;
        }

        const containerEl = containerRef.current;
        if (containerEl && currentEditor.view) {
          try {
            const containerRect = containerEl.getBoundingClientRect();
            const coords = currentEditor.view.coordsAtPos(slashFrom);
            const menuWidth = 240;
            const estimatedHeight = 296;
            const left = Math.min(
              Math.max(12, coords.left - containerRect.left),
              Math.max(12, containerRect.width - menuWidth - 12)
            );
            const belowTop = coords.bottom - containerRect.top + 6;
            const top =
              belowTop + estimatedHeight > containerRect.height - 12
                ? Math.max(8, coords.top - containerRect.top - Math.min(estimatedHeight, 260) - 6)
                : Math.max(8, belowTop);
            setSlashPos({ top, left });
          } catch {
            setSlashPos({ top: 44, left: 24 });
          }
        }

        setSlashQuery((prev) => {
          if (prev !== query) {
            setSlashIndex(0);
          }
          return query;
        });
        setSlashRange({ from: slashFrom, to: slashTo });
        setSlashOpen(true);
      }, []);

      const detectTiptapBlockType = useCallback(
        (currentEditor: any, from?: number, to?: number): EditorSelectionBlockType => {
          if (!currentEditor) return 'paragraph';
          if (currentEditor.isActive('table')) return 'table';
          if (currentEditor.isActive('codeBlock')) return 'codeBlock';
          if (currentEditor.isActive('heading')) return 'heading';
          if (typeof from === 'number' && typeof to === 'number' && currentEditor.state?.doc) {
            let detected: EditorSelectionBlockType | null = null;
            currentEditor.state.doc.nodesBetween(from, to, (node: any) => {
              if (detected === 'table') return false;
              const name = node?.type?.name;
              if (
                name === 'table' ||
                name === 'tableRow' ||
                name === 'tableCell' ||
                name === 'tableHeader'
              ) {
                detected = 'table';
                return false;
              }
              if (!detected && name === 'codeBlock') {
                detected = 'codeBlock';
              } else if (!detected && name === 'heading') {
                detected = 'heading';
              }
              return true;
            });
            if (detected) return detected;
          }
          return 'paragraph';
        },
        []
      );

      const computeBubbleCoords = useCallback((currentEditor: any, from: number, to: number) => {
        const containerEl = containerRef.current;
        if (!containerEl || !currentEditor?.view) return null;
        try {
          const containerRect = containerEl.getBoundingClientRect();
          const docSize = currentEditor.state.doc.content.size;
          const safeFrom = Math.max(0, Math.min(from, docSize));
          const safeTo = Math.max(safeFrom, Math.min(to, docSize));
          const startCoords = currentEditor.view.coordsAtPos(safeFrom);
          const endCoords = currentEditor.view.coordsAtPos(safeTo);
          const rawTop = startCoords.top - containerRect.top - 44;
          const top = rawTop < 6 ? Math.max(6, endCoords.bottom - containerRect.top + 8) : rawTop;
          const midX = (startCoords.left + endCoords.right) / 2 - containerRect.left;
          const left = Math.max(8, midX - 250);
          return { top, left };
        } catch {
          return null;
        }
      }, []);

      const updateSelectionContext = useCallback((currentEditor: any) => {
        if (!currentEditor) return;
        const { from, to, empty } = currentEditor.state.selection;
        const text = empty ? '' : currentEditor.state.doc.textBetween(from, to, '\n');

        if (empty || !text.trim()) {
          if (reviewStateRef.current) {
            const coords = computeBubbleCoords(
              currentEditor,
              reviewStateRef.current.from,
              reviewStateRef.current.to
            );
            if (coords) {
              setBubblePos(coords);
            }
            setIsBubbleVisible(true);
            return;
          }
          setIsBubbleVisible(false);
          setHasSelection(false);
          setSelectedText('');
          if (currentEditor.isFocused) {
            selectionRangeRef.current = null;
            onSelectionChangeRef.current?.(null);
          }
          return;
        }

        if (!isInternalUpdateRef.current && reviewStateRef.current) {
          reviewStateRef.current = null;
          setReviewState(null);
        }

        const blockType = detectTiptapBlockType(currentEditor, from, to);
        selectionRangeRef.current = { from, to, text };
        setSelectedText(text);
        setHasSelection(true);
        onSelectionChangeRef.current?.({ text, from, to, blockType });

        if (currentEditor.isActive('table')) {
          setIsBubbleVisible(false);
          return;
        }

        if (
          isDismissedRef.current &&
          lastDismissedRangeRef.current &&
          lastDismissedRangeRef.current.from === from &&
          lastDismissedRangeRef.current.to === to
        ) {
          setIsBubbleVisible(false);
          return;
        }
        isDismissedRef.current = false;
        lastDismissedRangeRef.current = null;

        const coords = computeBubbleCoords(currentEditor, from, to);
        if (coords) {
          setBubblePos(coords);
          setIsBubbleVisible(true);
        } else {
          setIsBubbleVisible(false);
        }
      }, [computeBubbleCoords]);

      const editor = useEditor({
        immediatelyRender: false,
        extensions: [
          StarterKit.configure({
            heading: {
              levels: [1, 2, 3, 4]
            },
            bulletList: {
              keepMarks: true,
              keepAttributes: false
            },
            orderedList: {
              keepMarks: true,
              keepAttributes: false
            }
          }),
          Table.configure({
            resizable: true,
            HTMLAttributes: {
              class: 'tiptap-table'
            }
          }),
          TableRow,
          TableHeader,
          TableCell,
          TaskList.configure({
            HTMLAttributes: {
              class: 'tiptap-task-list'
            }
          }),
          TaskItem.configure({
            nested: true,
            HTMLAttributes: {
              class: 'tiptap-task-item'
            }
          }),
          Placeholder.configure({
            placeholder: () => placeholder || ttRef.current.placeholder,
            emptyEditorClass: 'is-editor-empty'
          }),
          TiptapImageNode,
          TiptapCalloutNode,
          TiptapPageBreakNode,
          TiptapDiagramNode,
          TiptapTextAlignExtension,
          TiptapIndentExtension.configure({
            isSlashMenuOpen: () => slashOpenRef.current,
          }),
          TiptapTextColorMark,
          TiptapTextHighlightMark,
          Markdown.configure({
            html: true,
            tightLists: true,
            tightListClass: 'tight',
            bulletListMarker: '-',
            linkify: true,
            breaks: false,
            transformPastedText: true,
            transformCopiedText: true
          })
        ],
        content: getInitialContent(value),
        editorProps: {
          attributes: {
            class: 'tiptap-prosemirror-body focus:outline-none min-h-[500px] leading-relaxed text-xs',
            spellcheck: 'false'
          },
          transformPastedHTML: (html) => sanitizeHtml(html),
          handlePaste: (_view, event) => {
            const clipboardData = event.clipboardData;
            if (!clipboardData) return false;

            const imageFiles: File[] = [];
            if (clipboardData.items) {
              for (const item of Array.from(clipboardData.items)) {
                if (item.kind === 'file') {
                  const file = item.getAsFile();
                  if (file && isSupportedImageFile(file)) {
                    imageFiles.push(file);
                  }
                }
              }
            } else if (clipboardData.files) {
              for (const file of Array.from(clipboardData.files)) {
                if (isSupportedImageFile(file)) {
                  imageFiles.push(file);
                }
              }
            }

            if (imageFiles.length > 0) {
              event.preventDefault();
              void (async () => {
                const targetEditor = editorInstanceRef.current;
                if (!targetEditor) return;
                for (const file of imageFiles) {
                  try {
                    const asset = await processImageOrSvgFile(file);
                    (targetEditor.chain().focus() as any)
                      .setResizableImage({
                        src: asset.src,
                        alt: asset.alt,
                        width: asset.defaultWidth ?? null,
                        align: 'left',
                      })
                      .run();
                  } catch (err: any) {
                    onToastRef.current?.(
                      err?.message || '이미지를 삽입하지 못했습니다.',
                      'error'
                    );
                  }
                }
              })();
              return true;
            }

            const targetEditor = editorInstanceRef.current;
            if (targetEditor && !targetEditor.isActive('codeBlock')) {
              const plainText = (clipboardData.getData('text/plain') || '').trim();
              if (/^<svg[\s>][\s\S]*<\/svg>$/i.test(plainText)) {
                const asset = processRawSvgMarkup(plainText);
                if (asset) {
                  event.preventDefault();
                  (targetEditor.chain().focus() as any)
                    .setResizableImage({
                      src: asset.src,
                      alt: asset.alt,
                      width: asset.defaultWidth ?? null,
                      align: 'left',
                    })
                    .run();
                  return true;
                }
              }
            }

            return false;
          },
          handleDrop: (view, event, _slice, moved) => {
            if (moved || !event.dataTransfer?.files?.length) {
              return false;
            }
            const files = Array.from(event.dataTransfer.files).filter((file) =>
              isSupportedImageFile(file)
            );
            if (files.length === 0) {
              return false;
            }

            event.preventDefault();
            const coords = view.posAtCoords({ left: event.clientX, top: event.clientY });
            void (async () => {
              const targetEditor = editorInstanceRef.current;
              if (!targetEditor) return;
              if (coords && typeof coords.pos === 'number') {
                targetEditor.chain().focus().setTextSelection(coords.pos).run();
              }
              for (const file of files) {
                try {
                  const asset = await processImageOrSvgFile(file);
                  (targetEditor.chain().focus() as any)
                    .setResizableImage({
                      src: asset.src,
                      alt: asset.alt,
                      width: asset.defaultWidth ?? null,
                      align: 'left',
                    })
                    .run();
                } catch (err: any) {
                  onToastRef.current?.(
                    err?.message || '이미지를 삽입하지 못했습니다.',
                    'error'
                  );
                }
              }
            })();
            return true;
          },
          handleKeyDown: (_view, event) => {
            if (!slashOpenRef.current || event.isComposing) {
              return false;
            }
            const items = filteredSlashCommandsRef.current;
            if (event.key === 'Tab') {
              event.preventDefault();
              return true;
            }
            if (event.key === 'ArrowDown') {
              if (items.length === 0) return false;
              event.preventDefault();
              setSlashIndex((prev) => (prev + 1) % items.length);
              return true;
            }
            if (event.key === 'ArrowUp') {
              if (items.length === 0) return false;
              event.preventDefault();
              setSlashIndex((prev) => (prev - 1 + items.length) % items.length);
              return true;
            }
            if (event.key === 'Enter') {
              if (items.length === 0) {
                closeSlashMenu(true);
                return false;
              }
              event.preventDefault();
              const selected = items[slashIndexRef.current] || items[0];
              if (selected) {
                executeSlashCommandRef.current(selected);
              }
              return true;
            }
            if (event.key === 'Escape') {
              event.preventDefault();
              closeSlashMenu(true);
              return true;
            }
            return false;
          }
        },
        onUpdate: ({ editor: currentEditor }) => {
          isInternalUpdateRef.current = true;
          try {
            const md = (currentEditor.storage as any).markdown?.getMarkdown() ?? '';
            onChangeRef.current(md);
          } catch (err) {
            console.error('Failed to get markdown from Tiptap:', err);
          }
          updateSlashMenuState(currentEditor);
          emitActiveFormats(currentEditor);
          if (!currentEditor.state.selection.empty) {
            updateSelectionContext(currentEditor);
          }
          setTimeout(() => {
            isInternalUpdateRef.current = false;
          }, 30);
        },
        onSelectionUpdate: ({ editor: currentEditor }) => {
          updateSelectionContext(currentEditor);
          updateSlashMenuState(currentEditor);
          emitActiveFormats(currentEditor);
        },
        onFocus: ({ editor: currentEditor }) => {
          onFocusRef.current?.();
          updateSelectionContext(currentEditor);
          emitActiveFormats(currentEditor);
        },
        onBlur: () => {
          setTimeout(() => {
            const activeEl = document.activeElement;
            const slashMenu = document.getElementById('tiptap-slash-command-menu');
            if (!slashMenu?.contains(activeEl)) {
              setSlashOpen(false);
            }
            if (isLoadingRef.current) {
              return;
            }
            const textMenu = document.getElementById('text-floating-bubble-menu');
            if (textMenu?.contains(activeEl)) {
              return;
            }
            reviewStateRef.current = null;
            setReviewState(null);
            setIsBubbleVisible(false);
          }, 220);
        }
      });

      const executeSlashCommand = useCallback(
        (cmd: TiptapSlashCommandItem) => {
          if (!editor) return;
          const range = slashRangeRef.current;
          closeSlashMenu(false);

          if (cmd.id === 'ai-draft') {
            if (range) {
              editor.chain().focus().deleteRange(range).run();
            }
            const doc = editor.state.doc;
            const cursorPos = editor.state.selection.from;
            const beforeSlice = doc.textBetween(Math.max(0, cursorPos - 600), cursorPos, '\n').trim();
            const afterSlice = doc.textBetween(cursorPos, Math.min(doc.content.size, cursorPos + 200), '\n').trim();
            const cursorContext = [beforeSlice, afterSlice].filter(Boolean).join('\n\n').trim();
            const payload = {
              cursorContext,
              surroundingText: cursorContext,
              mode: 'wysiwyg' as const,
              cursorOffset: cursorPos,
              createdAt: Date.now(),
            };
            eventBusRef.current?.emit('editor:request-ai-draft', payload);
            if (typeof window !== 'undefined') {
              window.dispatchEvent(new CustomEvent('editor:request-ai-draft', { detail: payload }));
            }
            return;
          }

          if (cmd.id === 'image') {
            if (range) {
              editor.chain().focus().deleteRange(range).run();
            }
            imageFileInputRef.current?.click();
            return;
          }

          const chain = editor.chain().focus();
          if (range) {
            chain.deleteRange(range);
          }

          switch (cmd.id) {
            case 'h1':
              chain.toggleHeading({ level: 1 }).run();
              break;
            case 'h2':
              chain.toggleHeading({ level: 2 }).run();
              break;
            case 'h3':
              chain.toggleHeading({ level: 3 }).run();
              break;
            case 'bullet':
              chain.toggleBulletList().run();
              break;
            case 'number':
              chain.toggleOrderedList().run();
              break;
            case 'task':
              chain.toggleTaskList().run();
              break;
            case 'table':
              chain.insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run();
              break;
            case 'quote':
              chain.toggleBlockquote().run();
              break;
            case 'callout':
              if (!(chain as any).setCallout({ variant: 'info' }).run()) {
                editor
                  .chain()
                  .focus()
                  .insertContent({
                    type: 'callout',
                    attrs: { variant: 'info' },
                    content: [{ type: 'paragraph' }],
                  })
                  .run();
              }
              break;
            case 'codeblock':
              chain.toggleCodeBlock().run();
              break;
            case 'rule':
              chain.setHorizontalRule().run();
              break;
            case 'pagebreak':
              (chain as any).setPageBreak().run();
              break;
            case 'diagram':
              (chain as any).setDiagramBlock().run();
              break;
            default:
              chain.run();
              break;
          }
        },
        [editor, closeSlashMenu]
      );

      executeSlashCommandRef.current = executeSlashCommand;
      editorInstanceRef.current = editor;

      const handleImageFileInputChange = useCallback(
        async (e: React.ChangeEvent<HTMLInputElement>) => {
          const files = e.target.files ? Array.from(e.target.files) : [];
          e.target.value = '';
          if (!files.length || !editor) return;

          for (const file of files) {
            try {
              const asset = await processImageOrSvgFile(file);
              (editor.chain().focus() as any)
                .setResizableImage({
                  src: asset.src,
                  alt: asset.alt,
                  width: asset.defaultWidth ?? null,
                  align: 'left',
                })
                .run();
            } catch (err: any) {
              onToastRef.current?.(
                err?.message || '이미지를 삽입하지 못했습니다.',
                'error'
              );
            }
          }
        },
        [editor]
      );

      useEffect(() => {
        if (!slashOpen) return;
        const activeBtn = slashItemRefs.current[slashIndex];
        activeBtn?.scrollIntoView({ block: 'nearest' });
      }, [slashIndex, slashOpen]);

      // Expose imperative API for right vertical toolbar controls
      useImperativeHandle(
        ref,
        () => ({
          getEditor: () => editor,
          executeCommand: (formatType: string) => {
            if (!editor) return;
            switch (formatType) {
              case 'h1':
                editor.chain().focus().toggleHeading({ level: 1 }).run();
                break;
              case 'h2':
                editor.chain().focus().toggleHeading({ level: 2 }).run();
                break;
              case 'h3':
                editor.chain().focus().toggleHeading({ level: 3 }).run();
                break;
              case 'bold':
                editor.chain().focus().toggleBold().run();
                break;
              case 'italic':
                editor.chain().focus().toggleItalic().run();
                break;
              case 'strike':
              case 'strikethrough':
                editor.chain().focus().toggleStrike().run();
                break;
              case 'code':
                editor.chain().focus().toggleCode().run();
                break;
              case 'codeblock':
              case 'codeBlock':
                editor.chain().focus().toggleCodeBlock().run();
                break;
              case 'bullet':
              case 'bulletList':
                editor.chain().focus().toggleBulletList().run();
                break;
              case 'number':
              case 'orderedList':
                editor.chain().focus().toggleOrderedList().run();
                break;
              case 'task':
              case 'taskList':
                editor.chain().focus().toggleTaskList().run();
                break;
              case 'quote':
              case 'blockquote':
                editor.chain().focus().toggleBlockquote().run();
                break;
              case 'callout':
                if (!(editor.chain().focus() as any).toggleCallout({ variant: 'info' }).run()) {
                  editor
                    .chain()
                    .focus()
                    .insertContent({
                      type: 'callout',
                      attrs: { variant: 'info' },
                      content: [{ type: 'paragraph' }],
                    })
                    .run();
                }
                break;
              case 'rule':
                editor.chain().focus().setHorizontalRule().run();
                break;
              case 'pagebreak':
              case 'pageBreak':
                (editor.chain().focus() as any).setPageBreak().run();
                break;
              case 'diagram':
              case 'diagramBlock':
                (editor.chain().focus() as any).setDiagramBlock().run();
                break;
              case 'table':
                editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run();
                break;
              case 'link': {
                const { from, to } = editor.state.selection;
                const text = editor.state.doc.textBetween(from, to, ' ');
                editor.chain().focus().insertContent(`[${text || ttRef.current.linkText}](https://)`).run();
                break;
              }
              case 'image':
                editor.chain().focus().insertContent(`![${ttRef.current.imageAlt}](https://)`).run();
                break;
              case 'alignLeft':
                (editor.chain().focus() as any).setTextAlign('left').run();
                break;
              case 'alignCenter':
                (editor.chain().focus() as any).setTextAlign('center').run();
                break;
              case 'alignRight':
                (editor.chain().focus() as any).setTextAlign('right').run();
                break;
              case 'indent':
                (editor.chain().focus() as any).increaseIndent().run();
                break;
              case 'outdent':
                (editor.chain().focus() as any).decreaseIndent().run();
                break;
              default:
                if (formatType.startsWith('textColor:')) {
                  const colorVal = formatType.slice('textColor:'.length);
                  (editor.chain().focus() as any).setTextColor(colorVal === 'inherit' ? null : colorVal).run();
                } else if (formatType.startsWith('textHighlight:')) {
                  const bgVal = formatType.slice('textHighlight:'.length);
                  (editor.chain().focus() as any).setTextHighlight(bgVal === 'none' ? null : bgVal).run();
                }
                break;
            }
          },
          insertTable: (rows = 3, cols = 3) => {
            if (!editor) return;
            editor.chain().focus().insertTable({ rows, cols, withHeaderRow: true }).run();
          },
          insertFormattedMarkdown: (markdownText: string, metadataTitle?: string): string => {
            if (!editor) return '';
            const trimmed = markdownText.trim();
            if (!trimmed) return '';

            // 마크다운 본문을 리치 텍스트 HTML로 변환 (이미지 figure 래퍼 제거)
            const htmlBody = renderMarkdownForTiptapHtml(trimmed);
            const isDocEmpty = editor.isEmpty;
            const headerHtml = metadataTitle
              ? `${isDocEmpty ? '' : '<hr />'}<blockquote><p><strong>${metadataTitle}</strong></p></blockquote>`
              : '';
            const fullHtml = sanitizeHtml(headerHtml + htmlBody);

            // 포커스가 없으면 문서 끝으로 이동하여 자연스럽게 주입
            if (!editor.isFocused) {
              editor.commands.focus('end');
            }

            // 워드프로세서 서식 그대로 삽입
            editor.commands.insertContent(fullHtml);

            // 최신 마크다운 동기화
            let currentMd = '';
            try {
              currentMd = (editor.storage as any).markdown?.getMarkdown() ?? '';
              isInternalUpdateRef.current = true;
              onChange(currentMd);
              setTimeout(() => {
                isInternalUpdateRef.current = false;
              }, 60);
            } catch (err) {
              console.error('Failed to get markdown from Tiptap after insert:', err);
            }
            return currentMd;
          },
          openImagePicker: () => {
            imageFileInputRef.current?.click();
          },
          undo: () => {
            if (!editor) return;
            editor.chain().focus().undo().run();
          },
          redo: () => {
            if (!editor) return;
            editor.chain().focus().redo().run();
          },
          canUndo: () => !!editor?.can().undo(),
          canRedo: () => !!editor?.can().redo(),
          isTableActive: () => !!editor?.isActive('table'),
          addRowAfter: () => {
            if (!editor) return;
            editor.chain().focus().addRowAfter().run();
          },
          addColumnAfter: () => {
            if (!editor) return;
            editor.chain().focus().addColumnAfter().run();
          },
          deleteRow: () => {
            if (!editor) return;
            editor.chain().focus().deleteRow().run();
          },
          deleteColumn: () => {
            if (!editor) return;
            editor.chain().focus().deleteColumn().run();
          },
          deleteTable: () => {
            if (!editor) return;
            editor.chain().focus().deleteTable().run();
          },
          focus: () => {
            if (!editor) return;
            editor.commands.focus();
          }
        }),
        [editor]
      );

      // Synchronize external changes to markdown content (e.g. file switch, AI response insertion)
      useEffect(() => {
        if (!editor) return;
        if (isInternalUpdateRef.current) return;

        try {
          const currentMd = (editor.storage as any).markdown?.getMarkdown() ?? '';
          const normValue = (value || '').trim();
          const normCurrent = currentMd.trim();
          if (normValue !== normCurrent) {
            const parsedHtml = normValue ? getInitialContent(value) : '';
            editor.commands.setContent(parsedHtml, { emitUpdate: false });
          }
        } catch (err) {
          console.error('Failed to set markdown content in Tiptap:', err);
        }
      }, [value, editor]);

      const handleCloseBubble = useCallback(() => {
        if (editor) {
          const { from, to } = editor.state.selection;
          lastDismissedRangeRef.current = { from, to };
        }
        reviewStateRef.current = null;
        setReviewState(null);
        isDismissedRef.current = true;
        setIsBubbleVisible(false);
      }, [editor]);

      const handleBubbleApplyFormat = useCallback(
        (formatType: TextFormatAction) => {
          if (!editor) return;
          switch (formatType) {
            case 'h1':
              editor.chain().focus().toggleHeading({ level: 1 }).run();
              break;
            case 'h2':
              editor.chain().focus().toggleHeading({ level: 2 }).run();
              break;
            case 'h3':
              editor.chain().focus().toggleHeading({ level: 3 }).run();
              break;
            case 'bold':
              editor.chain().focus().toggleBold().run();
              break;
            case 'italic':
              editor.chain().focus().toggleItalic().run();
              break;
            case 'strikethrough':
              editor.chain().focus().toggleStrike().run();
              break;
            case 'code':
              editor.chain().focus().toggleCode().run();
              break;
            case 'codeblock':
              editor.chain().focus().toggleCodeBlock().run();
              break;
            case 'bullet':
              editor.chain().focus().toggleBulletList().run();
              break;
            case 'number':
              editor.chain().focus().toggleOrderedList().run();
              break;
            case 'task':
              editor.chain().focus().toggleTaskList().run();
              break;
            case 'quote':
              editor.chain().focus().toggleBlockquote().run();
              break;
            case 'link': {
              const { from, to } = editor.state.selection;
              const text = editor.state.doc.textBetween(from, to, ' ');
              editor.chain().focus().insertContent(`[${text || ttRef.current.linkText}](https://)`).run();
              break;
            }
            default:
              break;
          }
        },
        [editor]
      );

      const convertEditedTextToTiptapContent = useCallback((edited: string): string => {
        const isBlockMarkdown =
          /\n|^#{1,6}\s|^[-*+]\s|^\d+\.\s|^>\s|```|\|.+\|/m.test(edited);
        const isInlineMarkdown =
          !isBlockMarkdown && /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/.test(edited);

        if (isBlockMarkdown) {
          return sanitizeHtml(renderMarkdownToHtml(edited));
        }
        if (isInlineMarkdown) {
          const rawHtml = renderMarkdownToHtml(edited).trim();
          const unwrapped = rawHtml.replace(/^<p>([\s\S]*)<\/p>$/i, '$1');
          return sanitizeHtml(unwrapped);
        }
        return edited;
      }, []);

      const handleBubbleAiEdit = useCallback(
        async (prompt: string) => {
          if (!editor || !onAiEditTextRef.current) return false;
          const saved = selectionRangeRef.current;
          const { from, to } = saved || editor.state.selection;
          const targetText = saved?.text || editor.state.doc.textBetween(from, to, '\n') || selectedText;
          if (!targetText.trim()) return false;

          setIsLocalAiLoading(true);
          try {
            const result = await onAiEditTextRef.current(prompt, targetText);
            if (typeof result === 'string' && result.trim()) {
              const edited = result.trim();
              const contentToInsert = convertEditedTextToTiptapContent(edited);
              const beforeMd = (editor.storage as any).markdown?.getMarkdown() ?? '';
              const originalSlice = editor.state.doc.slice(from, to);
              const prevDocSize = editor.state.doc.content.size;

              const nextReviewDraft = {
                originalText: targetText,
                rewrittenText: edited,
                lastPrompt: prompt,
                from,
                to,
                originalSlice,
              };
              reviewStateRef.current = nextReviewDraft;

              isInternalUpdateRef.current = true;
              editor
                .chain()
                .focus()
                .insertContentAt({ from, to }, contentToInsert)
                .run();

              const nextDocSize = editor.state.doc.content.size;
              const insertedEnd = Math.max(
                from,
                Math.min(nextDocSize, to + (nextDocSize - prevDocSize))
              );
              const finalizedReview = {
                ...nextReviewDraft,
                to: insertedEnd,
              };
              reviewStateRef.current = finalizedReview;
              setReviewState(finalizedReview);

              try {
                const md = (editor.storage as any).markdown?.getMarkdown() ?? '';
                onChangeRef.current(md);
                const span = extractChangedMarkdownSpan(beforeMd, md, targetText, edited);
                if (span.originalText && span.rewrittenText && span.originalText !== span.rewrittenText) {
                  onAiEditAppliedRef.current?.({
                    prompt,
                    originalText: span.originalText,
                    rewrittenText: span.rewrittenText,
                    startOffset: span.startOffset,
                    endOffset: span.endOffset,
                  });
                }
              } catch (err) {
                console.error('Failed to sync markdown after inline AI edit:', err);
              }
              setTimeout(() => {
                isInternalUpdateRef.current = false;
              }, 60);

              selectionRangeRef.current = null;
              setHasSelection(false);
              setSelectedText('');
              onSelectionChangeRef.current?.(null);

              const coords = computeBubbleCoords(editor, from, insertedEnd);
              if (coords) {
                setBubblePos(coords);
              }
              setIsBubbleVisible(true);
              return true;
            }
            return result !== false;
          } finally {
            setIsLocalAiLoading(false);
          }
        },
        [editor, selectedText, convertEditedTextToTiptapContent, computeBubbleCoords]
      );

      const handleAcceptReview = useCallback(() => {
        reviewStateRef.current = null;
        setReviewState(null);
        setIsBubbleVisible(false);
        editor?.commands.focus();
      }, [editor]);

      const handleRegenerateReview = useCallback(async () => {
        const current = reviewStateRef.current;
        if (!editor || !current || !onAiEditTextRef.current) return false;

        setIsLocalAiLoading(true);
        try {
          const result = await onAiEditTextRef.current(current.lastPrompt, current.originalText);
          if (typeof result === 'string' && result.trim()) {
            const edited = result.trim();
            const contentToInsert = convertEditedTextToTiptapContent(edited);
            const beforeMd = (editor.storage as any).markdown?.getMarkdown() ?? '';
            const prevDocSize = editor.state.doc.content.size;

            isInternalUpdateRef.current = true;
            editor
              .chain()
              .focus()
              .insertContentAt({ from: current.from, to: current.to }, contentToInsert)
              .run();

            const nextDocSize = editor.state.doc.content.size;
            const insertedEnd = Math.max(
              current.from,
              Math.min(nextDocSize, current.to + (nextDocSize - prevDocSize))
            );
            const updatedReview = {
              ...current,
              rewrittenText: edited,
              to: insertedEnd,
            };
            reviewStateRef.current = updatedReview;
            setReviewState(updatedReview);

            try {
              const md = (editor.storage as any).markdown?.getMarkdown() ?? '';
              onChangeRef.current(md);
              const span = extractChangedMarkdownSpan(
                beforeMd,
                md,
                current.rewrittenText,
                edited
              );
              if (span.originalText && span.rewrittenText && span.originalText !== span.rewrittenText) {
                onAiEditAppliedRef.current?.({
                  prompt: current.lastPrompt,
                  originalText: current.originalText,
                  rewrittenText: span.rewrittenText,
                  startOffset: span.startOffset,
                  endOffset: span.endOffset,
                });
              }
            } catch (err) {
              console.error('Failed to sync markdown after inline regenerate:', err);
            }
            setTimeout(() => {
              isInternalUpdateRef.current = false;
            }, 60);

            const coords = computeBubbleCoords(editor, current.from, insertedEnd);
            if (coords) {
              setBubblePos(coords);
            }
            setIsBubbleVisible(true);
            return true;
          }
          return false;
        } finally {
          setIsLocalAiLoading(false);
        }
      }, [editor, convertEditedTextToTiptapContent, computeBubbleCoords]);

      const handleRevertReview = useCallback(() => {
        const current = reviewStateRef.current;
        if (!editor || !current) return;

        reviewStateRef.current = null;
        setReviewState(null);
        setIsBubbleVisible(false);

        isInternalUpdateRef.current = true;
        try {
          if (current.originalSlice) {
            const docSize = editor.state.doc.content.size;
            const safeFrom = Math.max(0, Math.min(current.from, docSize));
            const safeTo = Math.max(safeFrom, Math.min(current.to, docSize));
            const tr = editor.state.tr.replaceRange(safeFrom, safeTo, current.originalSlice);
            editor.view.dispatch(tr);
            editor.commands.focus();
          } else {
            editor
              .chain()
              .focus()
              .insertContentAt(
                { from: current.from, to: current.to },
                convertEditedTextToTiptapContent(current.originalText)
              )
              .run();
          }
          const md = (editor.storage as any).markdown?.getMarkdown() ?? '';
          onChangeRef.current(md);
        } catch (err) {
          console.error('Failed to revert inline AI edit:', err);
        } finally {
          setTimeout(() => {
            isInternalUpdateRef.current = false;
          }, 60);
        }
      }, [editor, convertEditedTextToTiptapContent]);

      const handleEditorScroll = useCallback(() => {
        const activeEl = document.activeElement;
        const textMenu = document.getElementById('text-floating-bubble-menu');
        if (textMenu?.contains(activeEl)) {
          return;
        }
        if (editor) {
          updateSelectionContext(editor);
        }
      }, [editor, updateSelectionContext]);

      if (!editor) {
        return (
          <div className="w-full h-full flex items-center justify-center text-[var(--text-muted)] text-xs">
            {tt.loading}
          </div>
        );
      }

      const isTableActive = editor.isActive('table');

      return (
        <div
          ref={containerRef}
          style={{
            background: 'var(--bg-editor)',
            ...(fontSize ? { '--editor-font-size': `${fontSize}px` } : {}),
            ...(fontFamily ? { '--vibe-font-family': fontFamily } : {}),
            ...(lineHeight ? { '--vibe-line-height': String(lineHeight) } : {}),
          } as React.CSSProperties}
          className={`relative w-full h-full flex flex-col season-shell ${className || ''}`}
        >
          <input
            ref={imageFileInputRef}
            type="file"
            accept={ACCEPTED_IMAGE_INPUT_ACCEPT}
            multiple
            className="hidden"
            aria-hidden="true"
            onChange={handleImageFileInputChange}
          />
          {/* Contextual Table Floating Helper (only shown when user cursor is inside a table) */}
          {isTableActive && (
            <div
              className="sticky top-2 z-20 mx-auto px-3 py-1 rounded-xl bg-[var(--bg-elevated)]/95 backdrop-blur-md border border-white/[0.08] shadow-[0_12px_28px_-8px_rgba(0,0,0,0.8)] flex items-center gap-1.5 select-none shrink-0 text-xs animate-in fade-in"
            >
              <span className="text-[0.6875rem] text-[var(--accent-primary)] font-medium mr-1 flex items-center gap-1">
                <TableIcon className="w-3.5 h-3.5" /> {tt.tableEdit}
              </span>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => editor.chain().focus().addRowAfter().run()}
                className="text-[var(--text-muted)] hover:text-[var(--text-main)] px-1.5 py-0.5 text-xs hover:bg-white/[0.06] rounded-md transition cursor-pointer flex items-center gap-1"
                title={tt.addRowTitle}
              >
                <Rows className="w-3.5 h-3.5 text-[var(--secondary-accent)]" />
                <span>{tt.addRow}</span>
              </button>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => editor.chain().focus().addColumnAfter().run()}
                className="text-[var(--text-muted)] hover:text-[var(--text-main)] px-1.5 py-0.5 text-xs hover:bg-white/[0.06] rounded-md transition cursor-pointer flex items-center gap-1"
                title={tt.addColTitle}
              >
                <Columns className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                <span>{tt.addCol}</span>
              </button>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => editor.chain().focus().deleteRow().run()}
                className="text-[var(--text-muted)] hover:text-rose-400 px-1.5 py-0.5 text-xs hover:bg-white/[0.06] rounded-md transition cursor-pointer"
                title={tt.delRowTitle}
              >
                {tt.delRow}
              </button>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => editor.chain().focus().deleteColumn().run()}
                className="text-[var(--text-muted)] hover:text-rose-400 px-1.5 py-0.5 text-xs hover:bg-white/[0.06] rounded-md transition cursor-pointer"
                title={tt.delColTitle}
              >
                {tt.delCol}
              </button>
              <div className="h-3 w-px bg-[var(--border-structural)] mx-0.5 shrink-0" />
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => editor.chain().focus().deleteTable().run()}
                className="text-rose-400 hover:text-rose-300 px-1.5 py-0.5 text-xs hover:bg-white/[0.06] rounded-md transition cursor-pointer flex items-center gap-1"
                title={tt.delTableTitle}
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{tt.delTable}</span>
              </button>
            </div>
          )}

          {/* Floating Inline General Text & AI Edit Bubble Menu */}
          {!isTableActive && isBubbleVisible && (hasSelection || Boolean(reviewState)) && onAiEditText && (
            <TextFloatingBubbleMenu
              position={bubblePos}
              selectedText={selectedText}
              onApplyFormat={handleBubbleApplyFormat}
              onClose={handleCloseBubble}
              onAiEditText={handleBubbleAiEdit}
              onToast={onToast}
              isAiLoading={isAiLoading || isLocalAiLoading}
              activeMarks={{
                bold: editor.isActive('bold'),
                italic: editor.isActive('italic'),
                code: editor.isActive('code'),
              }}
              reviewState={
                reviewState
                  ? {
                      originalText: reviewState.originalText,
                      rewrittenText: reviewState.rewrittenText,
                      lastPrompt: reviewState.lastPrompt,
                    }
                  : null
              }
              onAcceptReview={handleAcceptReview}
              onRegenerateReview={handleRegenerateReview}
              onRevertReview={handleRevertReview}
            />
          )}

          {/* Slash (/) Command Menu */}
          {slashOpen && (
            <div
              id="tiptap-slash-command-menu"
              style={{ top: `${slashPos.top}px`, left: `${slashPos.left}px` }}
              onMouseDown={(e) => e.preventDefault()}
              className="absolute z-40 w-[240px] bg-[var(--bg-elevated)]/95 backdrop-blur-xl border border-white/[0.08] rounded-xl shadow-[0_20px_40px_-15px_rgba(0,0,0,0.85)] p-1.5 animate-in fade-in zoom-in-95 duration-100"
            >
              <div className="max-h-[280px] overflow-y-auto scrollbar-none space-y-0.5">
                {filteredSlashCommands.length === 0 ? (
                  <div className="h-8 px-2.5 flex items-center justify-center text-[11px] text-[var(--text-tertiary)]">
                    일치하는 명령어 없음
                  </div>
                ) : (
                  filteredSlashCommands.map((cmd, idx) => {
                    const Icon = cmd.icon;
                    const isSelected = idx === slashIndex;
                    return (
                      <button
                        key={cmd.id}
                        ref={(el) => {
                          slashItemRefs.current[idx] = el;
                        }}
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onMouseEnter={() => setSlashIndex(idx)}
                        onClick={() => executeSlashCommand(cmd)}
                        className={`w-full h-8 px-2.5 rounded-lg flex items-center justify-between text-xs transition-colors cursor-pointer select-none ${
                          isSelected
                            ? 'bg-white/[0.08]'
                            : 'hover:bg-white/[0.04]'
                        }`}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <Icon
                            className={`w-[14px] h-[14px] shrink-0 ${
                              cmd.isAi || isSelected
                                ? 'text-[var(--accent-primary)]'
                                : 'text-[var(--text-secondary)]'
                            }`}
                          />
                          <span className="text-[var(--text-main)] truncate">{cmd.label}</span>
                        </span>
                        <span className="text-[10px] font-mono text-[var(--text-tertiary)] shrink-0 ml-2">
                          {cmd.hint}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* Main Document Body (Clean, Open Canvas) */}
          <div
            ref={scrollContainerRef}
            onScroll={handleEditorScroll}
            className="flex-1 w-full overflow-y-auto custom-scrollbar"
          >
            <div
              spellCheck={false}
              className={`${canvasWidth === 'wide' ? 'max-w-5xl' : 'max-w-3xl'} mx-auto px-10 py-8 min-h-full transition-[max-width] duration-200`}
              style={{
                fontSize: fontSize ? `${fontSize}px` : 'var(--editor-font-size, 16px)',
                fontFamily: fontFamily || 'var(--vibe-font-family)',
                lineHeight: lineHeight ?? 'var(--vibe-line-height, 1.7)',
              }}
            >
              <EditorContent editor={editor} />
            </div>
          </div>
        </div>
      );
    }
  )
);

TiptapWysiwygEditor.displayName = 'TiptapWysiwygEditor';

