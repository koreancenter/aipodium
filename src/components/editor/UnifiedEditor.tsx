/**
 * UnifiedEditor Component
 * Consolidates Tiptap WYSIWYG, Markdown source editor, Table helpers, and Freeform drawing overlay
 * into a single controlled component adhering to Phase 2 modularization.
 */

import React, { useState, useCallback, useRef, useEffect } from 'react';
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
  Sparkles,
  MoveHorizontal,
  PenLine,
  Code2,
  PenTool,
  Maximize2,
  Minimize2
} from 'lucide-react';
import { OptimizedEditor } from './OptimizedEditor';
import { useLanguage } from '../../context/LanguageContext';
import { useOptionalEditorEventBus } from '../../context/EditorEventBusContext';
import { getEditorTranslations } from '../../locales/editorLocale';
import { FreeformDrawingOverlay } from './FreeformDrawingOverlay';
import { TableGridPicker } from './TableGridPicker';
import { TiptapWysiwygEditorRef, ActiveEditorFormats } from './TiptapWysiwygEditor';
import { renderMarkdownToHtml as defaultRenderMarkdownToHtml } from '../../utils/markdownParser';
import type { EditorSelectionContext } from '../../types';

export interface UnifiedEditorRef {
  applyFormat: (action: string) => void;
  focus?: () => void;
  getMode?: () => string;
  setMode?: (mode: string) => void;
}

export interface UnifiedEditorProps {
  value: string;
  onChange: (newValue: string) => void;
  mode: 'wysiwyg' | 'markdown' | string;
  onModeChange?: (mode: 'wysiwyg' | 'markdown' | string) => void;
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
  tiptapRef?: React.Ref<TiptapWysiwygEditorRef>;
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

  // AI Settings props for client-side direct AI features
  activeProvider?: 'cloud' | 'local-pc' | 'local-server' | 'webllm';
  localEndpoint?: string;
  selectedModel?: string;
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
    fontSize = 14,
    theme,
    onSave,
    onCursorActivity,
    placeholder = et.defaultPlaceholder,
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
    activeProvider,
    localEndpoint,
    selectedModel,
    cloudApiKey,
    apiKeys,
  } = props;
  const [internalMode, setInternalMode] = useState<string>(mode || 'wysiwyg');
  const [canvasWidth, setCanvasWidth] = useState<'standard' | 'wide'>('standard');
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
    canUndo: false,
    canRedo: false,
  });
  const internalEditorRef = useRef<HTMLTextAreaElement | null>(null);
  const internalTiptapRef = useRef<TiptapWysiwygEditorRef | null>(null);
  const editorContainerRef = useRef<HTMLDivElement | null>(null);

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
    setCanvasWidth((prev) => (prev === 'standard' ? 'wide' : 'standard'));
  }, []);

  // Keep internal mode in sync with incoming mode prop
  useEffect(() => {
    if (mode && mode !== internalMode) {
      setInternalMode(mode);
    }
  }, [mode]);

  const handleModeSelect = useCallback(
    (newMode: 'wysiwyg' | 'markdown' | 'split') => {
      setInternalMode(newMode);
      onModeChange?.(newMode);
    },
    [onModeChange]
  );

  const handleTiptapRef = useCallback(
    (instance: TiptapWysiwygEditorRef | null) => {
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
  const mappedEditorTab: 'wysiwyg' | 'edit' | 'split' | 'preview' =
    internalMode === 'wysiwyg'
      ? 'wysiwyg'
      : internalMode === 'split'
      ? 'split'
      : internalMode === 'preview'
      ? 'preview'
      : 'edit';

  // Dual-Mode formatting handler
  const applyFormat = useCallback(
    (action: string, options?: { rows?: number; cols?: number }) => {
      const isWysiwyg = internalMode === 'wysiwyg';

      if (isWysiwyg) {
        const tiptap = internalTiptapRef.current;
        if (tiptap) {
          if (action === 'undo') {
            tiptap.undo?.();
            return;
          }
          if (action === 'redo') {
            tiptap.redo?.();
            return;
          }
          const editor = tiptap.getEditor ? tiptap.getEditor() : null;
          if (editor) {
            switch (action) {
              case 'bold':
                editor.chain().focus().toggleBold().run();
                break;
              case 'italic':
                editor.chain().focus().toggleItalic().run();
                break;
              case 'h1':
                editor.chain().focus().toggleHeading({ level: 1 }).run();
                break;
              case 'h2':
                editor.chain().focus().toggleHeading({ level: 2 }).run();
                break;
              case 'h3':
                editor.chain().focus().toggleHeading({ level: 3 }).run();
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
              case 'codeblock':
              case 'codeBlock':
                editor.chain().focus().toggleCodeBlock().run();
                break;
              case 'code':
                editor.chain().focus().toggleCode().run();
                break;
              case 'rule':
              case 'horizontalRule':
                editor.chain().focus().setHorizontalRule().run();
                break;
              case 'strike':
              case 'strikethrough':
                editor.chain().focus().toggleStrike().run();
                break;
              case 'table': {
                const r = options?.rows || 3;
                const c = options?.cols || 3;
                if (editor.commands.insertTable) {
                  editor.chain().focus().insertTable({ rows: r, cols: c, withHeaderRow: true }).run();
                } else if (tiptap.insertTable) {
                  tiptap.insertTable(r, c);
                }
                break;
              }
              default:
                tiptap.executeCommand(action);
                break;
            }
          } else {
            if (action === 'table') {
              tiptap.insertTable?.(options?.rows || 3, options?.cols || 3);
            } else {
              tiptap.executeCommand(action);
            }
          }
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
    [internalMode, internalTiptapRef, activeEditorRef, value, onChange, et]
  );

  const handleApplyFormat = applyFormat;

  const handleRequestAiDraft = useCallback(() => {
    let cursorContext = '';
    if (internalMode === 'wysiwyg') {
      const editor = internalTiptapRef.current?.getEditor?.();
      if (editor) {
        const { from } = editor.state.selection;
        cursorContext = editor.state.doc.textBetween(Math.max(0, from - 600), from, '\n').trim();
      }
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
  }, [internalMode, activeEditorRef, value, mappedEditorTab, eventBus]);

  // Expose imperative API through ref or apiRef prop
  useEffect(() => {
    const effectiveRef = ref || apiRef;
    if (!effectiveRef) return;
    const api: UnifiedEditorRef = {
      applyFormat,
      focus: () => {
        if (internalMode === 'wysiwyg' && internalTiptapRef.current) {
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
  }, [ref, apiRef, applyFormat, internalMode, handleModeSelect, activeEditorRef]);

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
      if (internalMode === 'wysiwyg' && internalTiptapRef.current) {
        internalTiptapRef.current.insertFormattedMarkdown(imageMd);
      } else {
        onChange(value ? `${value}${imageMd}` : imageMd);
      }
      if (onCloseDrawing) {
        onCloseDrawing();
      }
      setInternalDrawingOpen(false);
    },
    [internalMode, value, onChange, onCloseDrawing, et]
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

  return (
    <div
      ref={editorContainerRef}
      spellCheck={false}
      className={`${
        activeFullscreen
          ? 'fixed inset-0 z-50 bg-[var(--bg-editor)] season-shell flex flex-col'
          : 'relative w-full h-full flex flex-col flex-1 overflow-hidden'
      } ${className}`}
      style={{ '--editor-font-size': `${fontSize}px` } as React.CSSProperties}
      onKeyDown={handleKeyDown}
      onKeyUp={handleCursorActivity}
      onClick={handleCursorActivity}
    >
      {/* Top Toolbar: Refined single-row essential 10% controls + right-aligned canvas controls */}
      <div
        id="unified-editor-top-toolbar"
        className="shrink-0 h-9 px-3 bg-[var(--bg-editor)] season-shell border-b border-white/[0.07] flex items-center justify-between select-none z-10 text-xs gap-2"
      >
        {/* Left Section: Curated Essential 10% Word Processor Controls */}
        <div className="flex items-center gap-0.5 min-w-0 overflow-x-auto whitespace-nowrap scrollbar-none">
          {/* History: Undo, Redo */}
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => handleApplyFormat('undo')}
            disabled={internalMode === 'wysiwyg' && !activeFormats.canUndo}
            className={`h-6 w-6 rounded-md transition flex items-center justify-center select-none shrink-0 ${
              internalMode === 'wysiwyg' && !activeFormats.canUndo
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
            disabled={internalMode === 'wysiwyg' && !activeFormats.canRedo}
            className={`h-6 w-6 rounded-md transition flex items-center justify-center select-none shrink-0 ${
              internalMode === 'wysiwyg' && !activeFormats.canRedo
                ? 'text-[var(--text-tertiary)]/40 cursor-not-allowed'
                : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.05] cursor-pointer'
            }`}
            title="다시 실행"
            aria-label="Redo"
          >
            <Redo2 className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>

          <div className="h-3.5 w-px bg-white/[0.07] mx-1 shrink-0" />

          {/* Structure: Heading1, Heading2, Heading3 */}
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => handleApplyFormat('h1')}
            className={`h-6 w-6 rounded-md transition flex items-center justify-center cursor-pointer select-none shrink-0 ${
              internalMode === 'wysiwyg' && activeFormats.h1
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
              internalMode === 'wysiwyg' && activeFormats.h2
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
              internalMode === 'wysiwyg' && activeFormats.h3
                ? 'bg-white/[0.08] text-[var(--accent-primary)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.05]'
            }`}
            title={et.h3}
            aria-label="Heading 3"
          >
            <Heading3 className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>

          <div className="h-3.5 w-px bg-white/[0.07] mx-1 shrink-0" />

          {/* Inline Format: Bold, Italic, Strikethrough, Code */}
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => handleApplyFormat('bold')}
            className={`h-6 w-6 rounded-md transition flex items-center justify-center cursor-pointer select-none shrink-0 ${
              internalMode === 'wysiwyg' && activeFormats.bold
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
              internalMode === 'wysiwyg' && activeFormats.italic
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
              internalMode === 'wysiwyg' && activeFormats.strike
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
              internalMode === 'wysiwyg' && activeFormats.code
                ? 'bg-white/[0.08] text-[var(--accent-primary)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.05]'
            }`}
            title={et.codeTitle}
            aria-label="Code"
          >
            <Code className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>

          <div className="h-3.5 w-px bg-white/[0.07] mx-1 shrink-0" />

          {/* Blocks: List, ListOrdered, CheckSquare, Quote, Table, Rule */}
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => handleApplyFormat('bullet')}
            className={`h-6 w-6 rounded-md transition flex items-center justify-center cursor-pointer select-none shrink-0 ${
              internalMode === 'wysiwyg' && activeFormats.bullet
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
              internalMode === 'wysiwyg' && activeFormats.number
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
              internalMode === 'wysiwyg' && activeFormats.task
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
              internalMode === 'wysiwyg' && activeFormats.quote
                ? 'bg-white/[0.08] text-[var(--accent-primary)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.05]'
            }`}
            title={et.quoteTitle}
            aria-label="Blockquote"
          >
            <Quote className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => handleApplyFormat('table')}
            className={`h-6 w-6 rounded-md transition flex items-center justify-center cursor-pointer select-none shrink-0 ${
              internalMode === 'wysiwyg' && activeFormats.table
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

          <div className="h-3.5 w-px bg-white/[0.07] mx-1 shrink-0" />

          {/* AI Draft Trigger */}
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={handleRequestAiDraft}
            className="h-6 w-6 rounded-md text-[var(--text-muted)] hover:text-[var(--accent-primary)] hover:bg-white/[0.05] transition flex items-center justify-center cursor-pointer select-none shrink-0"
            title="AI 초안 작성 (/)"
            aria-label="AI Draft"
          >
            <Sparkles className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>
        </div>

        {/* Right Section: Canvas Controls */}
        <div className="flex items-center gap-1.5 shrink-0">
          {/* Document Width Toggle: Standard Editorial Measure (max-w-3xl) vs Wide Canvas (max-w-5xl) */}
          <button
            id="editor-canvas-width-toggle"
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={handleToggleCanvasWidth}
            className={`h-6 w-6 rounded-md transition flex items-center justify-center cursor-pointer select-none shrink-0 ${
              canvasWidth === 'wide'
                ? 'bg-white/[0.08] text-[var(--accent-primary)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.05]'
            }`}
            title={canvasWidth === 'wide' ? '표준 문서 폭 (768px)' : '넓은 캔버스 폭 (1024px)'}
            aria-label="Document width toggle"
            aria-pressed={canvasWidth === 'wide'}
          >
            <MoveHorizontal className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>

          {/* View Mode Switcher: Compact icon-only segmented control */}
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
              className={`w-7 h-6 rounded-md transition flex items-center justify-center cursor-pointer select-none ${
                internalMode === 'wysiwyg'
                  ? 'bg-white/[0.09] text-[var(--text-main)] shadow-sm'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
              }`}
              title="Vibe 편집 (WYSIWYG)"
              aria-label="Vibe 편집 (WYSIWYG)"
              aria-pressed={internalMode === 'wysiwyg'}
            >
              <PenLine className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => handleModeSelect('markdown')}
              className={`w-7 h-6 rounded-md transition flex items-center justify-center cursor-pointer select-none ${
                internalMode === 'markdown' || internalMode === 'edit'
                  ? 'bg-white/[0.09] text-[var(--text-main)] shadow-sm'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
              }`}
              title="마크다운 소스"
              aria-label="마크다운 소스"
              aria-pressed={internalMode === 'markdown' || internalMode === 'edit'}
            >
              <Code2 className="w-3.5 h-3.5" strokeWidth={1.75} />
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
        fontSize={fontSize}
        canvasWidth={canvasWidth}
        onToast={onToast}
        activeProvider={activeProvider}
        localEndpoint={localEndpoint}
        selectedModel={selectedModel}
        cloudApiKey={cloudApiKey}
        apiKeys={apiKeys}
      />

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
    </div>
  );
};

UnifiedEditor.displayName = 'UnifiedEditor';
