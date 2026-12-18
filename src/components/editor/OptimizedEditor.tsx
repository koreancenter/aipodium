import React, { useState, useEffect, useRef, useCallback, useMemo, memo } from 'react';
import {
  Heading1,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  CheckSquare,
  Quote,
  Code,
  Table as TableIcon,
  Sigma,
  ChevronDown,
  Minus,
  Link,
  ImageIcon,
  Bot,
  Highlighter,
  Eye
} from 'lucide-react';
import {
  MarkdownTableInfo,
  getTableAtCursor,
  formatMarkdownTable,
  insertTableRow,
  deleteTableRow,
  insertTableColumn,
  deleteTableColumn,
  setTableColumnAlign,
  findCellOffsetInTable,
  splitTableRow,
  clearTableCells,
  toggleTableCellFormat
} from '../../utils/markdownTableHelper';
import { TableFloatingBubbleMenu } from './TableFloatingBubbleMenu';
import { TextFloatingBubbleMenu, TextFormatAction } from './TextFloatingBubbleMenu';
import { VisualTableModal } from '../VisualTableModal';
import type { TiptapWysiwygEditorRef, ActiveEditorFormats } from './TiptapWysiwygEditor';

const TiptapWysiwygEditor = React.lazy(() =>
  import('./TiptapWysiwygEditor').then((module) => ({ default: module.TiptapWysiwygEditor }))
);
import { getTextareaSelectionCoordinates } from '../../utils/caretCoordinates';
import { sanitizeHtml } from '../../utils/securitySanitizer';
import { VirtualizedMarkdownPreview } from '../VirtualizedMarkdownPreview';
import { getEphemeralDecryptedApiKey, getAiEnginePreference, aiClient } from '../../services/aiPodiumIntegration';
import { isLocalOllamaModelId, getModelDisplayName } from '../../config/models.config';
import { WEB_LLM_MODEL_ID } from '../../utils/webllmService';
import type { EditorSelectionBlockType, EditorSelectionContext } from '../../types';
import { useLanguage } from '../../context/LanguageContext';
import { useOptionalEditorEventBus } from '../../context/EditorEventBusContext';
import { getEditorTranslations } from '../../locales/editorLocale';

export interface OptimizedEditorProps {
  value: string;
  onChange: (newValue: string) => void;
  onFocus?: () => void;
  onSelectionChange?: (selection: EditorSelectionContext | null) => void;
  onActiveFormatsChange?: (formats: ActiveEditorFormats) => void;
  editorRef?: React.RefObject<HTMLTextAreaElement | null>;
  tiptapRef?: React.Ref<TiptapWysiwygEditorRef>;
  placeholder?: string;
  editorTab: 'wysiwyg' | 'edit' | 'split' | 'preview';
  renderMarkdownToHtml: (md: string) => string;
  fontSize?: number;
  fontFamily?: string;
  lineHeight?: number;
  canvasWidth?: 'standard' | 'wide';
  activeProvider?: 'cloud' | 'local-pc' | 'local-server' | 'webllm';
  localEndpoint?: string;
  selectedModel?: string;
  onOpenInlineModelSettings?: () => void;
  cloudApiKey?: string;
  apiKeys?: Record<string, string>;
  onToast?: (message: string, type?: 'info' | 'warn' | 'error' | 'success') => void;
}

interface SlashCommandBase {
  id: string;
  icon: React.ReactNode;
  category: 'headings' | 'lists' | 'blocks' | 'inline';
  cursorOffset?: number; // Relative cursor position from start of inserted text
}

interface SlashCommandItem extends SlashCommandBase {
  label: string;
  sublabel: string;
  insertText: string;
}

const SLASH_COMMANDS: SlashCommandBase[] = [
  {
    id: 'h1',
    icon: <Heading1 className="w-3.5 h-3.5 text-sky-400" />,
    category: 'headings',
    cursorOffset: 2
  },
  {
    id: 'h2',
    icon: <Heading2 className="w-3.5 h-3.5 text-sky-400" />,
    category: 'headings',
    cursorOffset: 3
  },
  {
    id: 'h3',
    icon: <Heading3 className="w-3.5 h-3.5 text-sky-400" />,
    category: 'headings',
    cursorOffset: 4
  },
  {
    id: 'bullet',
    icon: <List className="w-3.5 h-3.5 text-[var(--accent-primary)]" />,
    category: 'lists',
    cursorOffset: 2
  },
  {
    id: 'numbered',
    icon: <ListOrdered className="w-3.5 h-3.5 text-[var(--accent-primary)]" />,
    category: 'lists',
    cursorOffset: 3
  },
  {
    id: 'task',
    icon: <CheckSquare className="w-3.5 h-3.5 text-[var(--secondary-accent)]" />,
    category: 'lists',
    cursorOffset: 6
  },
  {
    id: 'codeblock',
    icon: <Code className="w-3.5 h-3.5 text-amber-400/80" />,
    category: 'blocks',
    cursorOffset: 15
  },
  {
    id: 'table',
    icon: <TableIcon className="w-3.5 h-3.5 text-[var(--accent-primary)]" />,
    category: 'blocks',
    cursorOffset: 2
  },
  {
    id: 'quote',
    icon: <Quote className="w-3.5 h-3.5 text-[var(--text-muted)]" />,
    category: 'blocks',
    cursorOffset: 2
  },
  {
    id: 'note',
    icon: <Bot className="w-3.5 h-3.5 text-[var(--accent-primary)]" />,
    category: 'blocks',
    cursorOffset: 12
  },
  {
    id: 'tip',
    icon: <Bot className="w-3.5 h-3.5 text-[var(--secondary-accent)]" />,
    category: 'blocks',
    cursorOffset: 11
  },
  {
    id: 'math',
    icon: <Sigma className="w-3.5 h-3.5 text-rose-400" />,
    category: 'blocks',
    cursorOffset: 3
  },
  {
    id: 'details',
    icon: <ChevronDown className="w-3.5 h-3.5 text-[var(--text-secondary)]" />,
    category: 'blocks',
    cursorOffset: 19
  },
  {
    id: 'hr',
    icon: <Minus className="w-3.5 h-3.5 text-[var(--text-muted)]" />,
    category: 'blocks',
    cursorOffset: 5
  },
  {
    id: 'link',
    icon: <Link className="w-3.5 h-3.5 text-sky-400" />,
    category: 'inline',
    cursorOffset: 1
  },
  {
    id: 'image',
    icon: <ImageIcon className="w-3.5 h-3.5 text-sky-400" />,
    category: 'inline',
    cursorOffset: 2
  },
  {
    id: 'highlight',
    icon: <Highlighter className="w-3.5 h-3.5 text-amber-300" />,
    category: 'inline',
    cursorOffset: 2
  }
];

const LEAKED_INSTRUCTION_LINE_PATTERNS: RegExp[] = [
  /사용자의\s*요청에\s*따라\s*수정된\s*결과는\s*다음과\s*같습니다\s*:?/i,
  /반드시\s*\[?대상\s*텍스트\]?의\s*원래\s*언어를\s*그대로\s*유지할\s*것/i,
  /오직\s*가공\/변환된\s*결과\s*텍스트만\s*그대로\s*반환할\s*것/i,
  /불필요한\s*인사말,\s*따옴표,\s*설명이나\s*부연\s*텍스트/i,
  /마크다운\s*서식이\s*요청된\s*경우\s*올바른\s*마크다운\s*문법을\s*적용할\s*것/i,
  /^\[출력\s*지침\]\s*:?\s*$/i,
];

const LEADING_AI_LABEL_PATTERN =
  /^(?:수정된\s*텍스트(?:입니다)?|번역된\s*텍스트(?:입니다)?|번역\s*결과|수정\s*결과|translated\s*text|translation)\s*:\s*/i;

export function isTranslationEditPrompt(prompt: string): boolean {
  if (/(?:do\s+not|don't|never)\s+translate|번역하지/i.test(prompt)) {
    return false;
  }
  return /번역|translate/i.test(prompt);
}

export function sanitizeAiTextEditReply(rawReply: string, prompt: string): string {
  let cleaned = rawReply.trim();

  if (cleaned.startsWith('```markdown') && cleaned.endsWith('```')) {
    cleaned = cleaned.replace(/^```markdown\s*/i, '').replace(/\s*```$/, '');
  } else if (
    cleaned.startsWith('```') &&
    cleaned.endsWith('```') &&
    !prompt.includes('코드') &&
    !prompt.toLowerCase().includes('code')
  ) {
    cleaned = cleaned.replace(/^```\s*/, '').replace(/\s*```$/, '');
  }

  cleaned = cleaned
    .split('\n')
    .filter((line) => {
      const trimmedLine = line.trim();
      if (!trimmedLine) return true;
      return !LEAKED_INSTRUCTION_LINE_PATTERNS.some((pattern) => pattern.test(trimmedLine));
    })
    .join('\n')
    .trim();

  while (LEADING_AI_LABEL_PATTERN.test(cleaned)) {
    cleaned = cleaned.replace(LEADING_AI_LABEL_PATTERN, '').trimStart();
  }

  return cleaned.trim();
}

export const OptimizedEditor: React.FC<OptimizedEditorProps> = memo(({
  value,
  onChange,
  onFocus,
  onSelectionChange,
  onActiveFormatsChange,
  editorRef: externalRef,
  tiptapRef,
  placeholder,
  editorTab,
  renderMarkdownToHtml,
  fontSize,
  fontFamily,
  lineHeight,
  canvasWidth = 'standard',
  activeProvider: propActiveProvider,
  localEndpoint: propLocalEndpoint,
  selectedModel: propSelectedModel,
  onOpenInlineModelSettings,
  cloudApiKey: propCloudApiKey,
  apiKeys: propApiKeys,
  onToast
}) => {
  const [localValue, setLocalValue] = useState(value);
  const internalRef = useRef<HTMLTextAreaElement>(null);
  const refToUse = externalRef || internalRef;
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // Slash Command (/ autocomplete) State
  const [showSlashMenu, setShowSlashMenu] = useState(false);
  const [slashFilter, setSlashFilter] = useState('');
  const [slashIndex, setSlashIndex] = useState(0);
  const [slashPosition, setSlashPosition] = useState<{ top: number; left: number }>({ top: 0, left: 0 });
  const slashTriggerPos = useRef<number>(-1);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const listContainerRef = useRef<HTMLDivElement>(null);

  // Sync with external value changes (e.g., project change or AI send to editor)
  useEffect(() => {
    setLocalValue(value);
  }, [value]);

  // Debounced parent state update (150ms)
  const debouncedOnChange = useCallback(
    (newValue: string) => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
      timerRef.current = setTimeout(() => {
        onChange(newValue);
      }, 150);
    },
    [onChange]
  );

  // Table Context State (Active Table Detection & Management)
  const [currentTableInfo, setCurrentTableInfo] = useState<MarkdownTableInfo | null>(null);
  const [tableBubblePos, setTableBubblePos] = useState<{ top: number; left: number }>({ top: 0, left: 0 });
  const { language } = useLanguage();
  const et = getEditorTranslations(language);
  const eventBus = useOptionalEditorEventBus();
  const [isAiTableLoading, setIsAiTableLoading] = useState(false);
  const [isVisualModalOpen, setIsVisualModalOpen] = useState(false);

  // General Text Bubble Menu State
  const [textBubblePos, setTextBubblePos] = useState<{ top: number; left: number }>({ top: 0, left: 0 });
  const [isTextBubbleVisible, setIsTextBubbleVisible] = useState(false);
  const [selectedText, setSelectedText] = useState('');
  const [hasSelection, setHasSelection] = useState(false);
  const [isAiTextLoading, setIsAiTextLoading] = useState(false);
  const [isTextBubbleDismissed, setIsTextBubbleDismissed] = useState(false);
  const lastDismissedSelectionRef = useRef<{ start: number; end: number } | null>(null);
  const activeSelectionRangeRef = useRef<{ start: number; end: number; text: string } | null>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const handleCloseTextBubble = useCallback(() => {
    const textarea = refToUse.current;
    if (textarea) {
      lastDismissedSelectionRef.current = {
        start: textarea.selectionStart,
        end: textarea.selectionEnd
      };
    }
    setIsTextBubbleDismissed(true);
    setIsTextBubbleVisible(false);
  }, [refToUse]);

  const detectMarkdownBlockType = useCallback(
    (text: string, selStart: number, selEnd: number, tableInfo: MarkdownTableInfo | null): EditorSelectionBlockType => {
      if (tableInfo || getTableAtCursor(text, selEnd)) {
        return 'table';
      }

      const linesBefore = text.slice(0, selStart).split('\n');
      let openFence: string | null = null;
      for (let i = 0; i < linesBefore.length; i++) {
        const trimmedLine = linesBefore[i].trim();
        const fenceMatch = trimmedLine.match(/^(`{3,}|~{3,})/);
        if (fenceMatch) {
          const marker = fenceMatch[1][0];
          if (!openFence) {
            openFence = marker;
          } else if (openFence === marker && trimmedLine.length >= 3) {
            openFence = null;
          }
        }
      }
      if (openFence) {
        return 'codeBlock';
      }

      const lineStart = text.lastIndexOf('\n', Math.max(0, selStart - 1)) + 1;
      let lineEnd = text.indexOf('\n', selEnd);
      if (lineEnd === -1) lineEnd = text.length;
      const selectedSpan = text.slice(lineStart, lineEnd);
      if (/^(`{3,}|~{3,})/m.test(selectedSpan)) {
        return 'codeBlock';
      }
      if (/^\s{0,3}#{1,6}\s+/m.test(selectedSpan)) {
        return 'heading';
      }
      return 'paragraph';
    },
    []
  );

  const detectDomSelectionBlockType = useCallback((selection: Selection | null): EditorSelectionBlockType => {
    const node = selection?.anchorNode;
    const el = node instanceof Element ? node : node?.parentElement;
    if (!el) return 'paragraph';
    if (el.closest('table')) return 'table';
    if (el.closest('pre')) return 'codeBlock';
    if (el.closest('h1, h2, h3, h4, h5, h6')) return 'heading';
    return 'paragraph';
  }, []);

  const updateEditorBubbleContext = useCallback((text: string, selStart: number, selEnd?: number) => {
    const end = typeof selEnd === 'number' ? selEnd : selStart;
    const hasSel = end > selStart;
    const selText = hasSel ? text.slice(selStart, end) : '';
    const textarea = refToUse.current;

    // 1. Check if cursor/selection is inside a markdown table
    const info = getTableAtCursor(text, selStart);
    setCurrentTableInfo(info);

    // Update shared editor selection state (preserve when focus moves outside textarea)
    if (hasSel && selText.trim()) {
      const blockType = detectMarkdownBlockType(text, selStart, end, info);
      activeSelectionRangeRef.current = { start: selStart, end, text: selText };
      onSelectionChange?.({
        text: selText,
        from: selStart,
        to: end,
        startOffset: selStart,
        endOffset: end,
        blockType,
        mode: editorTab,
        updatedAt: Date.now()
      });
    } else if (!textarea || document.activeElement === textarea) {
      activeSelectionRangeRef.current = null;
      onSelectionChange?.(null);
    }

    if (info) {
      // Hide general text bubble menu when inside table
      setIsTextBubbleVisible(false);

      if (textarea) {
        // Measure exact start of the table using mirror coordinates
        const tableCoords = getTextareaSelectionCoordinates(textarea, info.startOffset, info.startOffset);
        const cursorCoords = getTextareaSelectionCoordinates(textarea, selStart, selStart);

        // Position bubble menu comfortably above the active table header
        let bubbleTop = tableCoords.top - 40;
        if (bubbleTop < 4) {
          bubbleTop = tableCoords.bottom + 6;
        }
        const clampedTop = Math.max(4, Math.min(textarea.clientHeight - 42, bubbleTop));

        // Horizontal positioning: align near cursor, clamped to avoid overflow
        const tableBubbleWidth = 425;
        const rightSafeMargin = 24;
        const maxLeft = Math.max(12, textarea.clientWidth - tableBubbleWidth - rightSafeMargin);
        const clampedLeft = Math.max(12, Math.min(maxLeft, cursorCoords.left - 40));

        setTableBubblePos({ top: clampedTop, left: clampedLeft });
      }
      return;
    }

    // 2. Normal General Text Context
    setSelectedText(selText);
    setHasSelection(hasSel);

    // Only show text bubble menu when text is actually selected in a block (non-empty)
    if (!hasSel || !selText.trim()) {
      setIsTextBubbleVisible(false);
      return;
    }

    // If dismissed, check if user changed selection to un-dismiss
    let dismissed = isTextBubbleDismissed;
    if (dismissed && lastDismissedSelectionRef.current) {
      if (
        lastDismissedSelectionRef.current.start !== selStart ||
        lastDismissedSelectionRef.current.end !== end
      ) {
        dismissed = false;
        setIsTextBubbleDismissed(false);
        lastDismissedSelectionRef.current = null;
      }
    }

    if (textarea) {
      // Calculate pixel-perfect coordinates taking font, line-height, and wrapped lines into account
      const coords = getTextareaSelectionCoordinates(textarea, selStart, end);

      // Desired position: directly above the selection
      let bubbleTop = coords.top - 44;
      // If selection is at the very top of textarea viewport, flip below selection
      if (bubbleTop < 6) {
        bubbleTop = coords.bottom + 8;
      }
      const clampedTop = Math.max(4, Math.min(textarea.clientHeight - 44, bubbleTop));

      const toolbarEstimatedWidth = 500;
      const rightSafeMargin = 16;
      const maxLeft = Math.max(8, textarea.clientWidth - toolbarEstimatedWidth - rightSafeMargin);
      const centerLeft = coords.left - Math.floor(toolbarEstimatedWidth / 2);
      const clampedLeft = Math.max(8, Math.min(maxLeft, centerLeft));

      const isSelectionInView = coords.bottom >= 0 && coords.top <= textarea.clientHeight + 40;

      setTextBubblePos({ top: clampedTop, left: clampedLeft });
      // Show bubble menu if selection is currently visible in viewport and not dismissed
      setIsTextBubbleVisible(isSelectionInView && !dismissed);
    }
  }, [refToUse, isTextBubbleDismissed, onSelectionChange, editorTab]);

  const updateTableContext = useCallback((text: string, cursorPos: number) => {
    updateEditorBubbleContext(text, cursorPos, cursorPos);
  }, [updateEditorBubbleContext]);

  const handleEditorScroll = useCallback((e: React.UIEvent<HTMLTextAreaElement>) => {
    const textarea = e.currentTarget;
    updateEditorBubbleContext(localValue, textarea.selectionStart, textarea.selectionEnd);
  }, [localValue, updateEditorBubbleContext]);

  const handleInsertRow = useCallback((position: 'above' | 'below') => {
    if (!currentTableInfo) return;
    const textarea = refToUse.current;
    const res = insertTableRow(currentTableInfo, position);
    const nextVal =
      localValue.slice(0, currentTableInfo.startOffset) +
      res.formatted +
      localValue.slice(currentTableInfo.endOffset);
    setLocalValue(nextVal);
    debouncedOnChange(nextVal);

    const newOffset = currentTableInfo.startOffset + findCellOffsetInTable(res.formatted, res.newCursorRow, res.newCursorCol);
    setTimeout(() => {
      if (textarea) {
        textarea.focus();
        textarea.setSelectionRange(newOffset, newOffset);
        updateTableContext(nextVal, newOffset);
      }
    }, 20);
  }, [currentTableInfo, localValue, debouncedOnChange, refToUse, updateTableContext]);

  const handleDeleteRow = useCallback(() => {
    if (!currentTableInfo) return;
    const textarea = refToUse.current;
    const res = deleteTableRow(currentTableInfo);
    if (!res) return;
    const nextVal =
      localValue.slice(0, currentTableInfo.startOffset) +
      res.formatted +
      localValue.slice(currentTableInfo.endOffset);
    setLocalValue(nextVal);
    debouncedOnChange(nextVal);

    const newOffset = Math.min(nextVal.length, currentTableInfo.startOffset);
    setTimeout(() => {
      if (textarea) {
        textarea.focus();
        textarea.setSelectionRange(newOffset, newOffset);
        updateTableContext(nextVal, newOffset);
      }
    }, 20);
  }, [currentTableInfo, localValue, debouncedOnChange, refToUse, updateTableContext]);

  const handleInsertCol = useCallback((position: 'left' | 'right') => {
    if (!currentTableInfo) return;
    const textarea = refToUse.current;
    const res = insertTableColumn(currentTableInfo, position);
    const nextVal =
      localValue.slice(0, currentTableInfo.startOffset) +
      res.formatted +
      localValue.slice(currentTableInfo.endOffset);
    setLocalValue(nextVal);
    debouncedOnChange(nextVal);

    const newOffset = currentTableInfo.startOffset + findCellOffsetInTable(res.formatted, currentTableInfo.cursorRowIndex, res.newCursorCol);
    setTimeout(() => {
      if (textarea) {
        textarea.focus();
        textarea.setSelectionRange(newOffset, newOffset);
        updateTableContext(nextVal, newOffset);
      }
    }, 20);
  }, [currentTableInfo, localValue, debouncedOnChange, refToUse, updateTableContext]);

  const handleDeleteCol = useCallback(() => {
    if (!currentTableInfo) return;
    const textarea = refToUse.current;
    const res = deleteTableColumn(currentTableInfo);
    if (!res) return;
    const nextVal =
      localValue.slice(0, currentTableInfo.startOffset) +
      res.formatted +
      localValue.slice(currentTableInfo.endOffset);
    setLocalValue(nextVal);
    debouncedOnChange(nextVal);

    const newOffset = Math.min(nextVal.length, currentTableInfo.startOffset);
    setTimeout(() => {
      if (textarea) {
        textarea.focus();
        textarea.setSelectionRange(newOffset, newOffset);
        updateTableContext(nextVal, newOffset);
      }
    }, 20);
  }, [currentTableInfo, localValue, debouncedOnChange, refToUse, updateTableContext]);

  const handleSetAlign = useCallback((align: 'left' | 'center' | 'right') => {
    if (!currentTableInfo) return;
    const textarea = refToUse.current;
    const formatted = setTableColumnAlign(currentTableInfo, align);
    const nextVal =
      localValue.slice(0, currentTableInfo.startOffset) +
      formatted +
      localValue.slice(currentTableInfo.endOffset);
    setLocalValue(nextVal);
    debouncedOnChange(nextVal);

    const curPos = textarea ? textarea.selectionStart : currentTableInfo.startOffset;
    setTimeout(() => {
      if (textarea) {
        textarea.focus();
        textarea.setSelectionRange(curPos, curPos);
        updateTableContext(nextVal, curPos);
      }
    }, 20);
  }, [currentTableInfo, localValue, debouncedOnChange, refToUse, updateTableContext]);

  const handleFormatTable = useCallback(() => {
    if (!currentTableInfo) return;
    const textarea = refToUse.current;
    const formatted = formatMarkdownTable(
      currentTableInfo.headers,
      currentTableInfo.alignments,
      currentTableInfo.rows
    );
    const nextVal =
      localValue.slice(0, currentTableInfo.startOffset) +
      formatted +
      localValue.slice(currentTableInfo.endOffset);
    setLocalValue(nextVal);
    debouncedOnChange(nextVal);

    const newOffset = currentTableInfo.startOffset + findCellOffsetInTable(
      formatted,
      currentTableInfo.cursorRowIndex,
      currentTableInfo.cursorColIndex
    );
    setTimeout(() => {
      if (textarea) {
        textarea.focus();
        textarea.setSelectionRange(newOffset, newOffset);
        updateTableContext(nextVal, newOffset);
      }
    }, 20);
  }, [currentTableInfo, localValue, debouncedOnChange, refToUse, updateTableContext]);

  const handleClearSelectedCells = useCallback(() => {
    if (!currentTableInfo) return;
    const textarea = refToUse.current;
    const selStart = textarea ? textarea.selectionStart : currentTableInfo.startOffset;
    const selEnd = textarea ? textarea.selectionEnd : currentTableInfo.startOffset;

    const res = clearTableCells(currentTableInfo, selStart, selEnd);
    const nextVal =
      localValue.slice(0, currentTableInfo.startOffset) +
      res.formatted +
      localValue.slice(currentTableInfo.endOffset);
    setLocalValue(nextVal);
    debouncedOnChange(nextVal);

    setTimeout(() => {
      if (textarea) {
        textarea.focus();
        textarea.setSelectionRange(res.newCursorOffset, res.newCursorOffset);
        updateTableContext(nextVal, res.newCursorOffset);
      }
    }, 20);
  }, [currentTableInfo, localValue, debouncedOnChange, refToUse, updateTableContext]);

  const handleToggleTableBold = useCallback(() => {
    if (!currentTableInfo) return;
    const textarea = refToUse.current;
    const selStart = textarea ? textarea.selectionStart : currentTableInfo.startOffset;
    const selEnd = textarea ? textarea.selectionEnd : currentTableInfo.startOffset;

    const res = toggleTableCellFormat(currentTableInfo, 'bold', localValue, selStart, selEnd);
    setLocalValue(res.nextDocText);
    debouncedOnChange(res.nextDocText);

    setTimeout(() => {
      if (textarea) {
        textarea.focus();
        textarea.setSelectionRange(res.newCursorStart, res.newCursorEnd);
        updateTableContext(res.nextDocText, res.newCursorStart);
      }
    }, 20);
  }, [currentTableInfo, localValue, debouncedOnChange, refToUse, updateTableContext]);

  const handleToggleTableItalic = useCallback(() => {
    if (!currentTableInfo) return;
    const textarea = refToUse.current;
    const selStart = textarea ? textarea.selectionStart : currentTableInfo.startOffset;
    const selEnd = textarea ? textarea.selectionEnd : currentTableInfo.startOffset;

    const res = toggleTableCellFormat(currentTableInfo, 'italic', localValue, selStart, selEnd);
    setLocalValue(res.nextDocText);
    debouncedOnChange(res.nextDocText);

    setTimeout(() => {
      if (textarea) {
        textarea.focus();
        textarea.setSelectionRange(res.newCursorStart, res.newCursorEnd);
        updateTableContext(res.nextDocText, res.newCursorStart);
      }
    }, 20);
  }, [currentTableInfo, localValue, debouncedOnChange, refToUse, updateTableContext]);

  const handleApplyVisualModal = useCallback((newTableMarkdown: string) => {
    if (!currentTableInfo) return;
    const textarea = refToUse.current;
    const nextVal =
      localValue.slice(0, currentTableInfo.startOffset) +
      newTableMarkdown +
      localValue.slice(currentTableInfo.endOffset);
    setLocalValue(nextVal);
    debouncedOnChange(nextVal);

    setTimeout(() => {
      if (textarea) {
        textarea.focus();
        const pos = currentTableInfo.startOffset + 2;
        textarea.setSelectionRange(pos, pos);
        updateTableContext(nextVal, pos);
      }
    }, 20);
  }, [currentTableInfo, localValue, debouncedOnChange, refToUse, updateTableContext]);

  const executeAiTask = useCallback(async (opts: {
    prompt: string;
    systemInstruction: string;
  }): Promise<string> => {
    // 1. Resolve local Ollama endpoint
    const enginePref = getAiEnginePreference();
    const cleanEndpoint = (
      propLocalEndpoint ||
      enginePref.ollamaEndpoint ||
      sessionStorage.getItem('aipodium_local_endpoint') ||
      localStorage.getItem('aipodium_local_endpoint') ||
      'http://localhost:11434'
    ).trim().replace(/\/+$/, '');

    // 2. Resolve API key for cloud providers
    let geminiKey = propCloudApiKey || propApiKeys?.gemini || '';
    if (!geminiKey) {
      try {
        geminiKey = await getEphemeralDecryptedApiKey('gemini');
      } catch {}
    }

    // 3. Resolve active provider
    let activeProvider = propActiveProvider;
    if (!activeProvider) {
      try {
        const saved = localStorage.getItem('aipodium_preferences');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed.activeProvider) activeProvider = parsed.activeProvider;
        }
      } catch {}
    }

    const isWebLlm =
      activeProvider === 'webllm' ||
      propSelectedModel === WEB_LLM_MODEL_ID ||
      enginePref.engineType === 'webllm';
    const isOllamaModel = !isWebLlm && isLocalOllamaModelId(propSelectedModel || '');
    const isExplicitLocal =
      !isWebLlm &&
      (activeProvider === 'local-pc' ||
        activeProvider === 'local-server' ||
        isOllamaModel ||
        (!activeProvider && enginePref.engineType === 'ollama'));

    // 4-A. WebLLM (Browser WebGPU) provider
    if (isWebLlm) {
      let streamed = '';
      const result = await aiClient.streamCompletion('webllm', {
        model: WEB_LLM_MODEL_ID,
        messages: [
          { role: 'system', content: opts.systemInstruction },
          { role: 'user', content: opts.prompt }
        ],
        systemInstruction: opts.systemInstruction,
        temperature: 0.2,
        onChunk: (delta) => {
          streamed += delta;
        }
      });
      const reply = (result?.fullText || streamed || '').trim();
      if (!reply || reply.startsWith('WebLLM') || reply.startsWith('현재 브라우저가 WebGPU')) {
        throw new Error(reply || et.errNoReply);
      }
      return reply;
    }

    // 4-B. Route local Ollama requests directly to http://localhost:11434/api/chat using POST
    if (isExplicitLocal) {
      try {
        let modelToUse = (propSelectedModel || '').trim().replace(/^ollama\//i, '');
        const looksLikeCloudModel =
          !modelToUse ||
          /^(gemini-|gpt-|claude-|o1-|o3-|deepseek-chat|deepseek-reasoner|groq-|llama-3\.3-70b-versatile|llama-3\.1-8b-instant)/i.test(modelToUse);
        if (looksLikeCloudModel) {
          try {
            const tagsRes = await fetch(`${cleanEndpoint}/api/tags`, {
              method: 'GET',
              signal: AbortSignal.timeout(1500)
            });
            if (tagsRes.ok) {
              const tagsData = await tagsRes.json();
              modelToUse = tagsData?.models?.[0]?.name || 'llama3.3:latest';
            }
          } catch {}
        }

        const res = await fetch(`${cleanEndpoint}/api/chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: modelToUse || 'llama3.3:latest',
            messages: [
              { role: 'system', content: opts.systemInstruction },
              { role: 'user', content: opts.prompt }
            ],
            stream: false
          })
        });

        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData?.error || `Ollama 통신 실패 (HTTP ${res.status})`);
        }

        const data = await res.json();
        const reply = data?.message?.content || data?.response || '';
        if (reply.trim()) return reply.trim();
        throw new Error(et.errNoReply);
      } catch (err: any) {
        if (err?.name === 'TypeError' || err?.message?.includes('Failed to fetch')) {
          throw new Error('로컬 Ollama 연결 실패: 터미널에서 OLLAMA_ORIGINS="*" ollama serve 실행 여부를 확인하세요.');
        }
        throw err;
      }
    }

    // 5. Cloud provider:
    // Try the proxy endpoint (/api/chat) for local development server support.
    // If the proxy returns HTTP 405/404, returns the unconfigured local guidance message, or fails to fetch:
    // Gracefully fall back to client-side direct execution (BYOK API or local Ollama auto-detection).
    let serverStatic405 = false;
    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: opts.prompt,
          apiKey: geminiKey || undefined,
          model: propSelectedModel || 'gemini-2.5-flash',
          systemInstruction: opts.systemInstruction
        })
      });

      if (res.ok) {
        const data = await res.json();
        const reply = data.reply || data.text || '';
        const isGuidanceFallback =
          data?.usage?.costEstimate?.includes('로컬 안내 모드') ||
          reply.trim().startsWith('**AI Podium 안내**');
        if (isGuidanceFallback) {
          serverStatic405 = true;
        } else if (reply.trim()) {
          return reply.trim();
        }
      } else if (res.status === 405 || res.status === 404) {
        serverStatic405 = true;
      } else {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData?.error || `AI 통신 실패 (HTTP ${res.status})`);
      }
    } catch (err: any) {
      if (err?.message?.includes('AI 통신 실패')) throw err;
      serverStatic405 = true;
    }

    // 6. Direct Client-Side Fallback for static hosting deployments (e.g. https://aipodium.net)
    if (serverStatic405) {
      const modelLower = (propSelectedModel || '').toLowerCase();

      // 6-A1. Direct OpenAI-compatible BYOK (OpenAI / DeepSeek / Groq) when matching model selected
      const openaiKey = propApiKeys?.openai || '';
      const deepseekKey = propApiKeys?.deepseek || '';
      const groqKey = propApiKeys?.groq || '';

      if ((modelLower.startsWith('gpt-') || modelLower.startsWith('o1') || modelLower.startsWith('o3')) && openaiKey) {
        const oaiRes = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${openaiKey}` },
          body: JSON.stringify({
            model: propSelectedModel,
            messages: [
              { role: 'system', content: opts.systemInstruction },
              { role: 'user', content: opts.prompt }
            ],
            temperature: 0.2
          })
        });
        if (!oaiRes.ok) {
          const errData = await oaiRes.json().catch(() => ({}));
          throw new Error(errData?.error?.message || `OpenAI API 통신 오류 (HTTP ${oaiRes.status})`);
        }
        const oaiData = await oaiRes.json();
        const reply = oaiData?.choices?.[0]?.message?.content || '';
        if (reply.trim()) return reply.trim();
      }

      if (modelLower.startsWith('deepseek-') && deepseekKey) {
        const dsRes = await fetch('https://api.deepseek.com/chat/completions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${deepseekKey}` },
          body: JSON.stringify({
            model: propSelectedModel,
            messages: [
              { role: 'system', content: opts.systemInstruction },
              { role: 'user', content: opts.prompt }
            ],
            temperature: 0.2
          })
        });
        if (!dsRes.ok) {
          const errData = await dsRes.json().catch(() => ({}));
          throw new Error(errData?.error?.message || `DeepSeek API 통신 오류 (HTTP ${dsRes.status})`);
        }
        const dsData = await dsRes.json();
        const reply = dsData?.choices?.[0]?.message?.content || '';
        if (reply.trim()) return reply.trim();
      }

      if (modelLower.includes('llama') && groqKey) {
        const gRes = await fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${groqKey}` },
          body: JSON.stringify({
            model: propSelectedModel,
            messages: [
              { role: 'system', content: opts.systemInstruction },
              { role: 'user', content: opts.prompt }
            ],
            temperature: 0.2
          })
        });
        if (!gRes.ok) {
          const errData = await gRes.json().catch(() => ({}));
          throw new Error(errData?.error?.message || `Groq API 통신 오류 (HTTP ${gRes.status})`);
        }
        const gData = await gRes.json();
        const reply = gData?.choices?.[0]?.message?.content || '';
        if (reply.trim()) return reply.trim();
      }

      // 6-A2. Direct Google Gemini REST API (BYOK)
      if (geminiKey) {
        const cleanModel = (propSelectedModel && propSelectedModel.startsWith('gemini-'))
          ? propSelectedModel
          : 'gemini-2.5-flash';
        const directRes = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${cleanModel}:generateContent?key=${geminiKey}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ parts: [{ text: opts.prompt }] }],
              systemInstruction: opts.systemInstruction
                ? { parts: [{ text: opts.systemInstruction }] }
                : undefined,
              generationConfig: { temperature: 0.2 }
            })
          }
        );

        if (!directRes.ok) {
          const errData = await directRes.json().catch(() => ({}));
          throw new Error(errData?.error?.message || `Google Gemini API 통신 오류 (HTTP ${directRes.status})`);
        }

        const dData = await directRes.json();
        const reply = dData?.candidates?.[0]?.content?.parts?.[0]?.text || '';
        if (reply.trim()) return reply.trim();
        throw new Error(et.errNoReply);
      }

      // 6-B. Direct Local Ollama Auto-Detection (if user has Ollama running on localhost:11434)
      try {
        const ollamaCheck = await fetch(`${cleanEndpoint}/api/tags`, {
          method: 'GET',
          signal: AbortSignal.timeout(1500)
        });
        if (ollamaCheck.ok) {
          const tagsData = await ollamaCheck.json();
          const discoveredModel = tagsData?.models?.[0]?.name || 'llama3.3:latest';
          const oRes = await fetch(`${cleanEndpoint}/api/chat`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              model: discoveredModel,
              messages: [
                { role: 'system', content: opts.systemInstruction },
                { role: 'user', content: opts.prompt }
              ],
              stream: false
            })
          });
          if (oRes.ok) {
            const oData = await oRes.json();
            const oReply = oData?.message?.content || oData?.response || '';
            if (oReply.trim()) return oReply.trim();
          }
        }
      } catch {}

      // 6-C. Neither Gemini API key nor local Ollama reachable
      throw new Error('AI 엔진 연결 필요: 상단 [설정]에서 Gemini API 키를 등록하거나 로컬 PC에서 Ollama를 실행해 주세요.');
    }

    throw new Error(et.errNoReply);
  }, [propActiveProvider, propLocalEndpoint, propSelectedModel, propCloudApiKey, propApiKeys, et]);

  const handleAiTableEdit = useCallback(async (prompt: string) => {
    if (!currentTableInfo) return false;
    setIsAiTableLoading(true);
    try {
      const tableMarkdown = currentTableInfo.lines.join('\n');

      let reply = await executeAiTask({
        prompt: `다음 마크다운 표를 사용자의 요청에 따라 정확히 수정 또는 요약하세요.

[사용자 요청]: ${prompt}

[대상 마크다운 표]:
${tableMarkdown}

[출력 지침]:
1. 오직 가공/요약된 결과 마크다운 표 문자열(| ... |)만 반환할 것.
2. 마크다운 코드블록(\`\`\`markdown)이나 인사말, 설명 등 부연 텍스트는 절대 포함하지 말 것.
3. 마크다운 표 헤더, 구분선, 행 파이프 문법을 온전히 유지할 것.`,
        systemInstruction: 'You are a professional Markdown Table Editor. Output ONLY the clean Markdown table syntax (| ... |). Do not output any markdown code blocks (```) or explanation text.'
      });

      if (!reply.trim()) {
        throw new Error(et.errNoTable);
      }

      // Strip code fences if present
      if (reply.startsWith('```markdown')) {
        reply = reply.replace(/^```markdown\s*/i, '').replace(/\s*```$/, '');
      } else if (reply.startsWith('```')) {
        reply = reply.replace(/^```\s*/, '').replace(/\s*```$/, '');
      }

      const trimmedReply = reply.trim();
      if (!trimmedReply.includes('|')) {
        throw new Error(et.errBadTable);
      }

      const textarea = refToUse.current;
      const val = localValue;
      const startPos = currentTableInfo.startOffset;
      const endPos = currentTableInfo.endOffset;

      const nextVal = val.slice(0, startPos) + trimmedReply + val.slice(endPos);
      setLocalValue(nextVal);
      debouncedOnChange(nextVal);

      setTimeout(() => {
        if (textarea) {
          textarea.focus();
          const newPos = startPos + trimmedReply.length;
          textarea.setSelectionRange(newPos, newPos);
          updateTableContext(nextVal, newPos);
        }
      }, 20);
      return true;
    } catch (err: any) {
      console.error('AI Table Edit error:', err);
      // Smart offline calculation fallback if prompt is about totals or averages
      if (prompt.includes('합계') || prompt.includes('평균') || prompt.toLowerCase().includes('total')) {
        try {
          const rows = currentTableInfo.rows;
          const cols = currentTableInfo.totalCols;
          const totals: string[] = new Array(cols).fill('');
          totals[0] = prompt.includes('평균') ? '평균' : '합계';

          for (let c = 1; c < cols; c++) {
            let sum = 0;
            let count = 0;
            for (const r of rows) {
              const val = parseFloat((r[c] || '').replace(/[^0-9.-]+/g, ''));
              if (!isNaN(val)) {
                sum += val;
                count++;
              }
            }
            if (count > 0) {
              if (prompt.includes('평균')) {
                const avg = sum / count;
                totals[c] = Number.isInteger(avg) ? avg.toString() : avg.toFixed(1);
              } else {
                totals[c] = Number.isInteger(sum) ? sum.toLocaleString() : sum.toFixed(2);
              }
            }
          }
          const newRows = [...rows, totals];
          const formatted = formatMarkdownTable(currentTableInfo.headers, currentTableInfo.alignments, newRows);
          const nextVal =
            localValue.slice(0, currentTableInfo.startOffset) +
            formatted +
            localValue.slice(currentTableInfo.endOffset);
          setLocalValue(nextVal);
          debouncedOnChange(nextVal);
          updateTableContext(nextVal, currentTableInfo.startOffset);
          return true;
        } catch (e) {
          // ignore
        }
      }
      throw new Error(err?.message || 'AI 표 가공 실패: 설정에서 API 키를 확인해 주세요.');
    } finally {
      setIsAiTableLoading(false);
    }
  }, [currentTableInfo, executeAiTask, localValue, debouncedOnChange, refToUse, updateTableContext, et]);

  // General Text Bubble Menu Actions
  const handleApplyTextFormat = useCallback((formatType: TextFormatAction) => {
    const textarea = refToUse.current;
    if (!textarea) return;

    const val = localValue;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const hasSel = end > start;
    const selected = val.slice(start, end);

    // 1. Inline formats: bold, italic, strikethrough, code, link, codeblock
    if (formatType === 'bold') {
      let replacement = '';
      let newStart = start;
      let newEnd = end;
      if (hasSel) {
        if (selected.startsWith('**') && selected.endsWith('**') && selected.length >= 4) {
          replacement = selected.slice(2, -2);
          newStart = start;
          newEnd = start + replacement.length;
        } else {
          replacement = `**${selected}**`;
          newStart = start + 2;
          newEnd = start + 2 + selected.length;
        }
      } else {
        replacement = `**${et.bold}**`;
        newStart = start + 2;
        newEnd = start + 2 + 5;
      }
      const nextVal = val.slice(0, start) + replacement + val.slice(end);
      setLocalValue(nextVal);
      debouncedOnChange(nextVal);
      setTimeout(() => {
        if (textarea) {
          textarea.focus();
          textarea.setSelectionRange(newStart, newEnd);
          updateEditorBubbleContext(nextVal, newStart, newEnd);
        }
      }, 20);
      return;
    }

    if (formatType === 'italic') {
      let replacement = '';
      let newStart = start;
      let newEnd = end;
      if (hasSel) {
        if (selected.startsWith('*') && selected.endsWith('*') && selected.length >= 2) {
          replacement = selected.slice(1, -1);
          newStart = start;
          newEnd = start + replacement.length;
        } else {
          replacement = `*${selected}*`;
          newStart = start + 1;
          newEnd = start + 1 + selected.length;
        }
      } else {
        replacement = `*${et.italic}*`;
        newStart = start + 1;
        newEnd = start + 1 + 6;
      }
      const nextVal = val.slice(0, start) + replacement + val.slice(end);
      setLocalValue(nextVal);
      debouncedOnChange(nextVal);
      setTimeout(() => {
        if (textarea) {
          textarea.focus();
          textarea.setSelectionRange(newStart, newEnd);
          updateEditorBubbleContext(nextVal, newStart, newEnd);
        }
      }, 20);
      return;
    }

    if (formatType === 'strikethrough') {
      let replacement = '';
      let newStart = start;
      let newEnd = end;
      if (hasSel) {
        if (selected.startsWith('~~') && selected.endsWith('~~') && selected.length >= 4) {
          replacement = selected.slice(2, -2);
          newStart = start;
          newEnd = start + replacement.length;
        } else {
          replacement = `~~${selected}~~`;
          newStart = start + 2;
          newEnd = start + 2 + selected.length;
        }
      } else {
        replacement = `~~${et.strike}~~`;
        newStart = start + 2;
        newEnd = start + 2 + 7;
      }
      const nextVal = val.slice(0, start) + replacement + val.slice(end);
      setLocalValue(nextVal);
      debouncedOnChange(nextVal);
      setTimeout(() => {
        if (textarea) {
          textarea.focus();
          textarea.setSelectionRange(newStart, newEnd);
          updateEditorBubbleContext(nextVal, newStart, newEnd);
        }
      }, 20);
      return;
    }

    if (formatType === 'code') {
      let replacement = '';
      let newStart = start;
      let newEnd = end;
      if (hasSel) {
        if (selected.startsWith('`') && selected.endsWith('`') && selected.length >= 2) {
          replacement = selected.slice(1, -1);
          newStart = start;
          newEnd = start + replacement.length;
        } else {
          replacement = `\`${selected}\``;
          newStart = start + 1;
          newEnd = start + 1 + selected.length;
        }
      } else {
        replacement = `\`${et.code}\``;
        newStart = start + 1;
        newEnd = start + 1 + 2;
      }
      const nextVal = val.slice(0, start) + replacement + val.slice(end);
      setLocalValue(nextVal);
      debouncedOnChange(nextVal);
      setTimeout(() => {
        if (textarea) {
          textarea.focus();
          textarea.setSelectionRange(newStart, newEnd);
          updateEditorBubbleContext(nextVal, newStart, newEnd);
        }
      }, 20);
      return;
    }

    if (formatType === 'link') {
      const inner = selected || et.linkText;
      const replacement = `[${inner}](https://)`;
      const newStart = start + 1;
      const newEnd = start + 1 + inner.length;
      const nextVal = val.slice(0, start) + replacement + val.slice(end);
      setLocalValue(nextVal);
      debouncedOnChange(nextVal);
      setTimeout(() => {
        if (textarea) {
          textarea.focus();
          textarea.setSelectionRange(newStart, newEnd);
          updateEditorBubbleContext(nextVal, newStart, newEnd);
        }
      }, 20);
      return;
    }

    if (formatType === 'codeblock') {
      const inner = selected || et.codeHint;
      const replacement = `\`\`\`typescript\n${inner}\n\`\`\`\n`;
      const nextVal = val.slice(0, start) + replacement + val.slice(end);
      setLocalValue(nextVal);
      debouncedOnChange(nextVal);
      setTimeout(() => {
        if (textarea) {
          textarea.focus();
          textarea.setSelectionRange(start + 14, start + 14 + inner.length);
          updateEditorBubbleContext(nextVal, start + 14, start + 14 + inner.length);
        }
      }, 20);
      return;
    }

    // 2. Block/Line formats: h1, h2, h3, bullet, number, task, quote
    const lineStart = val.lastIndexOf('\n', start - 1) + 1;
    let lineEnd = val.indexOf('\n', end);
    if (lineEnd === -1) lineEnd = val.length;

    const linesBlock = val.slice(lineStart, lineEnd);
    const lines = linesBlock.split('\n');

    const listPrefixRegex = /^(\s*)(?:[-*+]|\d+[.)]|\[[ xXvVoO\u2713\u2714\u2611\u25A0\u25CF]\]|[-*+]\s+\[[ xXvVoO\u2713\u2714\u2611\u25A0\u25CF]\]|>+)\s+/;
    const headingPrefixRegex = /^(\s*)#{1,6}\s+/;

    let newLines: string[] = [];

    if (formatType === 'h1' || formatType === 'h2' || formatType === 'h3') {
      const prefix = formatType === 'h1' ? '# ' : formatType === 'h2' ? '## ' : '### ';
      newLines = lines.map((line) => {
        const indentMatch = line.match(/^(\s*)/);
        const indent = indentMatch ? indentMatch[1] : '';
        const clean = line.replace(headingPrefixRegex, '').replace(listPrefixRegex, '').trimStart();
        if (line.trim().startsWith(prefix)) {
          return `${indent}${clean}`;
        }
        return `${indent}${prefix}${clean || et.heading}`;
      });
    } else if (formatType === 'bullet') {
      const allAreBullets = lines.filter((l) => l.trim().length > 0).every((l) => /^(\s*)[-*+]\s+/.test(l));
      newLines = lines.map((line) => {
        if (!line.trim() && lines.length > 1) return line;
        const indentMatch = line.match(/^(\s*)/);
        const indent = indentMatch ? indentMatch[1] : '';
        const clean = line.replace(listPrefixRegex, '').replace(headingPrefixRegex, '').trimStart();
        if (allAreBullets) return `${indent}${clean}`;
        return `${indent}- ${clean || et.listItem}`;
      });
    } else if (formatType === 'number') {
      const allAreNumbers = lines.filter((l) => l.trim().length > 0).every((l) => /^(\s*)\d+[.)]\s+/.test(l));
      let counter = 1;
      newLines = lines.map((line) => {
        if (!line.trim() && lines.length > 1) return line;
        const indentMatch = line.match(/^(\s*)/);
        const indent = indentMatch ? indentMatch[1] : '';
        const clean = line.replace(listPrefixRegex, '').replace(headingPrefixRegex, '').trimStart();
        if (allAreNumbers) return `${indent}${clean}`;
        const res = `${indent}${counter}. ${clean || et.listItem}`;
        counter++;
        return res;
      });
    } else if (formatType === 'task') {
      const allAreTasks = lines.filter((l) => l.trim().length > 0).every((l) => /^(\s*)(?:[-*+]\s+)?\[[ xX]\]\s+/.test(l));
      newLines = lines.map((line) => {
        if (!line.trim() && lines.length > 1) return line;
        const indentMatch = line.match(/^(\s*)/);
        const indent = indentMatch ? indentMatch[1] : '';
        const clean = line.replace(listPrefixRegex, '').replace(headingPrefixRegex, '').trimStart();
        if (allAreTasks) return `${indent}${clean}`;
        return `${indent}- [ ] ${clean || et.taskItem}`;
      });
    } else if (formatType === 'quote') {
      const allAreQuotes = lines.filter((l) => l.trim().length > 0).every((l) => /^(\s*)>\s+/.test(l));
      newLines = lines.map((line) => {
        if (!line.trim() && lines.length > 1) return line;
        const indentMatch = line.match(/^(\s*)/);
        const indent = indentMatch ? indentMatch[1] : '';
        const clean = line.replace(listPrefixRegex, '').replace(headingPrefixRegex, '').trimStart();
        if (allAreQuotes) return `${indent}${clean}`;
        return `${indent}> ${clean || et.quote}`;
      });
    }

    const replacedBlock = newLines.join('\n');
    const nextVal = val.slice(0, lineStart) + replacedBlock + val.slice(lineEnd);
    setLocalValue(nextVal);
    debouncedOnChange(nextVal);
    setTimeout(() => {
      if (textarea) {
        textarea.focus();
        const newSelEnd = lineStart + replacedBlock.length;
        textarea.setSelectionRange(lineStart, newSelEnd);
        updateEditorBubbleContext(nextVal, lineStart, newSelEnd);
      }
    }, 20);
  }, [localValue, debouncedOnChange, refToUse, updateEditorBubbleContext, et]);

  const handleAiTextEdit = useCallback(async (prompt: string, overrideTargetText?: string): Promise<string | boolean> => {
    const val = localValue;
    const isDirectTextCall = typeof overrideTargetText === 'string';
    const textarea = refToUse.current;

    if (!isDirectTextCall && !textarea) return false;

    let targetText = '';
    let replaceStart = 0;
    let replaceEnd = 0;

    if (isDirectTextCall) {
      targetText = overrideTargetText.trim();
    } else if (textarea) {
      let start = textarea.selectionStart;
      let end = textarea.selectionEnd;

      // Preserve previously captured selection if focus shifted into bubble input
      if (end <= start && activeSelectionRangeRef.current) {
        const saved = activeSelectionRangeRef.current;
        if (val.slice(saved.start, saved.end) === saved.text) {
          start = saved.start;
          end = saved.end;
        }
      }

      const hasSel = end > start;
      if (hasSel) {
        targetText = val.slice(start, end);
        replaceStart = start;
        replaceEnd = end;
      } else {
        let pStart = val.lastIndexOf('\n\n', start - 1);
        if (pStart === -1) pStart = val.lastIndexOf('\n', start - 1);
        pStart = pStart === -1 ? 0 : pStart + 1;

        let pEnd = val.indexOf('\n\n', end);
        if (pEnd === -1) pEnd = val.indexOf('\n', end);
        if (pEnd === -1) pEnd = val.length;

        targetText = val.slice(pStart, pEnd).trim();
        replaceStart = pStart;
        replaceEnd = pEnd;
      }
    }

    if (!targetText) {
      throw new Error(et.errNoText);
    }

    setIsAiTextLoading(true);
    try {
      const isTranslationRequest = isTranslationEditPrompt(prompt);
      const reply = await executeAiTask(
        isTranslationRequest
          ? {
              prompt: `${prompt}\n\n${targetText}`,
              systemInstruction:
                'You are a professional translator. Translate the user text accurately into the requested target language. Output ONLY the translated text with no prefixes, labels, quotes, or explanations.',
            }
          : {
              prompt: `다음 텍스트를 사용자의 요청에 따라 정확하게 수정, 교정, 요약 또는 변환하세요.

[사용자 요청]: ${prompt}

[대상 텍스트]:
${targetText}

[출력 지침]:
1. 반드시 [대상 텍스트]의 원래 언어를 그대로 유지할 것 (영문은 영문으로, 한국어는 한국어로 출력하며 원문 언어를 변경하지 말 것).
2. 오직 가공/변환된 결과 텍스트만 그대로 반환할 것.
3. 불필요한 인사말, 따옴표, 설명이나 부연 텍스트는 절대 포함하지 말 것.
4. 마크다운 서식이 요청된 경우 올바른 마크다운 문법을 적용할 것.`,
              systemInstruction:
                'You are an expert Markdown and Text Editor assistant. Output ONLY the edited, refined, or summarized text directly. CRITICAL: Always keep the EXACT SAME language as the target text (e.g., if the target text is English, output in English; if Korean, output in Korean). NEVER translate the target text into another language unless the user explicitly asks to translate. Never output conversational pleasantries, explanations, or meta commentary.',
            }
      );

      if (!reply.trim()) {
        throw new Error(et.errNoReply);
      }

      const trimmedReply = sanitizeAiTextEditReply(reply, prompt);
      if (!trimmedReply) {
        throw new Error(et.errNoReply);
      }
      if (isDirectTextCall) {
        return trimmedReply;
      }

      const nextVal = val.slice(0, replaceStart) + trimmedReply + val.slice(replaceEnd);
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      setLocalValue(nextVal);
      onChange(nextVal);

      if (targetText.trim() && trimmedReply && targetText.trim() !== trimmedReply) {
        eventBus?.emit('editor:rewrite-applied', {
          prompt,
          originalText: targetText.trim(),
          rewrittenText: trimmedReply,
          mode: editorTab,
          startOffset: replaceStart,
          endOffset: replaceStart + trimmedReply.length,
          createdAt: Date.now(),
        });
      }

      setTimeout(() => {
        if (textarea) {
          textarea.focus();
          const newEnd = replaceStart + trimmedReply.length;
          textarea.setSelectionRange(replaceStart, newEnd);
          updateEditorBubbleContext(nextVal, replaceStart, newEnd);
        }
      }, 20);
      return true;
    } finally {
      setIsAiTextLoading(false);
    }
  }, [executeAiTask, localValue, onChange, refToUse, updateEditorBubbleContext, et, eventBus, editorTab]);

  const handleCleanText = useCallback(() => {
    const textarea = refToUse.current;
    if (!textarea) return;
    const val = localValue;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const hasSel = end > start;

    if (hasSel) {
      const selected = val.slice(start, end);
      const cleaned = selected
        .split('\n')
        .map(line => line.trimEnd())
        .join('\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
      const nextVal = val.slice(0, start) + cleaned + val.slice(end);
      setLocalValue(nextVal);
      debouncedOnChange(nextVal);
      setTimeout(() => {
        if (textarea) {
          textarea.focus();
          textarea.setSelectionRange(start, start + cleaned.length);
          updateEditorBubbleContext(nextVal, start, start + cleaned.length);
        }
      }, 20);
    } else {
      const lineStart = val.lastIndexOf('\n', start - 1) + 1;
      let lineEnd = val.indexOf('\n', end);
      if (lineEnd === -1) lineEnd = val.length;
      const currentLine = val.slice(lineStart, lineEnd);
      const cleaned = currentLine.trim();
      const nextVal = val.slice(0, lineStart) + cleaned + val.slice(lineEnd);
      setLocalValue(nextVal);
      debouncedOnChange(nextVal);
      setTimeout(() => {
        if (textarea) {
          textarea.focus();
          textarea.setSelectionRange(lineStart, lineStart + cleaned.length);
          updateEditorBubbleContext(nextVal, lineStart, lineStart + cleaned.length);
        }
      }, 20);
    }
  }, [localValue, debouncedOnChange, refToUse, updateEditorBubbleContext]);

  // Automatically scroll the selected item into view on keyboard navigation
  useEffect(() => {
    if (showSlashMenu && itemRefs.current[slashIndex]) {
      itemRefs.current[slashIndex]?.scrollIntoView({
        block: 'nearest',
        inline: 'nearest',
        behavior: 'auto'
      });
    }
  }, [slashIndex, showSlashMenu]);

  // Reset selected index when filter query changes
  useEffect(() => {
    setSlashIndex(0);
  }, [slashFilter]);

  const previewContainerRef = useRef<HTMLDivElement>(null);
  const isSyncScrolling = useRef<'editor' | 'preview' | null>(null);
  const scrollTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Synchronous scrolling in Split View Mode
  useEffect(() => {
    if (editorTab !== 'split') return;

    const editorEl = refToUse.current;
    const previewEl = previewContainerRef.current;
    if (!editorEl || !previewEl) return;

    const handleEditorScroll = () => {
      if (isSyncScrolling.current === 'preview') return;
      const maxEditor = editorEl.scrollHeight - editorEl.clientHeight;
      if (maxEditor <= 0) return;
      const ratio = editorEl.scrollTop / maxEditor;
      const maxPreview = previewEl.scrollHeight - previewEl.clientHeight;
      
      isSyncScrolling.current = 'editor';
      previewEl.scrollTop = ratio * maxPreview;

      if (scrollTimeoutRef.current) clearTimeout(scrollTimeoutRef.current);
      scrollTimeoutRef.current = setTimeout(() => {
        isSyncScrolling.current = null;
      }, 40);
    };

    const handlePreviewScroll = () => {
      if (isSyncScrolling.current === 'editor') return;
      const maxPreview = previewEl.scrollHeight - previewEl.clientHeight;
      if (maxPreview <= 0) return;
      const ratio = previewEl.scrollTop / maxPreview;
      const maxEditor = editorEl.scrollHeight - editorEl.clientHeight;

      isSyncScrolling.current = 'preview';
      editorEl.scrollTop = ratio * maxEditor;

      if (scrollTimeoutRef.current) clearTimeout(scrollTimeoutRef.current);
      scrollTimeoutRef.current = setTimeout(() => {
        isSyncScrolling.current = null;
      }, 40);
    };

    editorEl.addEventListener('scroll', handleEditorScroll, { passive: true });
    previewEl.addEventListener('scroll', handlePreviewScroll, { passive: true });

    return () => {
      editorEl.removeEventListener('scroll', handleEditorScroll);
      previewEl.removeEventListener('scroll', handlePreviewScroll);
      if (scrollTimeoutRef.current) clearTimeout(scrollTimeoutRef.current);
    };
  }, [editorTab, refToUse]);

  // Clean up timer on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
      if (scrollTimeoutRef.current) {
        clearTimeout(scrollTimeoutRef.current);
      }
    };
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    setLocalValue(val);
    debouncedOnChange(val);

    const cursor = e.target.selectionStart;
    updateTableContext(val, cursor);
    // Check if user just typed `/` at start of line or after whitespace
    const textBefore = val.slice(0, cursor);
    const lastSlashIdx = textBefore.lastIndexOf('/');

    if (lastSlashIdx !== -1 && (lastSlashIdx === 0 || /\s/.test(val[lastSlashIdx - 1]))) {
      const query = textBefore.slice(lastSlashIdx + 1);
      if (!query.includes('\n') && query.length <= 15) {
        slashTriggerPos.current = lastSlashIdx;
        setSlashFilter(query);
        setShowSlashMenu(true);
        setSlashIndex(0);

        // Precise popover position near cursor
        if (refToUse.current) {
          const coords = getTextareaSelectionCoordinates(refToUse.current, lastSlashIdx, lastSlashIdx);
          const slashTop = Math.min(refToUse.current.clientHeight - 240, Math.max(10, coords.bottom + 6));
          const slashLeft = Math.min(refToUse.current.clientWidth - 280, Math.max(16, coords.left));
          setSlashPosition({ top: slashTop, left: slashLeft });
        }
        return;
      }
    }

    if (showSlashMenu) {
      setShowSlashMenu(false);
    }
  };

  const handleBlur = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }
    onChange(localValue);
    // Delay closing slash menu to allow clicking
    setTimeout(() => {
      setShowSlashMenu(false);
    }, 200);
    // Delay closing text bubble menu if active element is outside editor/menus
    setTimeout(() => {
      if (isAiTextLoading) {
        return;
      }
      const activeEl = document.activeElement;
      const textMenu = document.getElementById('text-floating-bubble-menu');
      const tableMenu = document.getElementById('table-floating-bubble-menu');
      if (textMenu?.contains(activeEl) || tableMenu?.contains(activeEl)) {
        return;
      }
      setIsTextBubbleVisible(false);
    }, 250);
  };

  // Insert a slash command snippet
  const executeSlashCommand = useCallback((item: SlashCommandItem) => {
    const textarea = refToUse.current;
    if (!textarea) return;

    const currentVal = localValue;
    const triggerPos = slashTriggerPos.current >= 0 ? slashTriggerPos.current : textarea.selectionStart;
    const cursorPos = textarea.selectionStart;

    // Remove the `/query` text
    const beforeSlash = currentVal.slice(0, triggerPos);
    const afterCursor = currentVal.slice(cursorPos);
    const nextVal = beforeSlash + item.insertText + afterCursor;

    setLocalValue(nextVal);
    debouncedOnChange(nextVal);
    setShowSlashMenu(false);
    slashTriggerPos.current = -1;

    setTimeout(() => {
      if (refToUse.current) {
        refToUse.current.focus();
        const offset = item.cursorOffset !== undefined ? item.cursorOffset : item.insertText.length;
        const newPos = triggerPos + offset;
        refToUse.current.setSelectionRange(newPos, newPos);
      }
    }, 20);
  }, [localValue, debouncedOnChange, refToUse]);

  const slashCommands = useMemo<SlashCommandItem[]>(
    () => SLASH_COMMANDS.map((cmd) => ({ ...cmd, ...et.slash[cmd.id as keyof typeof et.slash] })),
    [et]
  );

  const filteredCommands = slashCommands.filter((cmd) => {
    if (!slashFilter.trim()) return true;
    const q = slashFilter.toLowerCase();
    return (
      cmd.id.toLowerCase().includes(q) ||
      cmd.label.toLowerCase().includes(q) ||
      cmd.sublabel.toLowerCase().includes(q)
    );
  });

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const { key, shiftKey } = e;
    const textarea = e.currentTarget;
    const { selectionStart, selectionEnd } = textarea;
    const currentVal = localValue;

    // Handle Slash Menu Navigation when open
    if (showSlashMenu && filteredCommands.length > 0) {
      if (key === 'ArrowDown') {
        e.preventDefault();
        setSlashIndex((prev) => (prev + 1) % filteredCommands.length);
        return;
      }
      if (key === 'ArrowUp') {
        e.preventDefault();
        setSlashIndex((prev) => (prev - 1 + filteredCommands.length) % filteredCommands.length);
        return;
      }
      if (key === 'Enter' || key === 'Tab') {
        e.preventDefault();
        if (filteredCommands[slashIndex]) {
          executeSlashCommand(filteredCommands[slashIndex]);
        }
        return;
      }
      if (key === 'Escape') {
        e.preventDefault();
        setShowSlashMenu(false);
        return;
      }
    }

    // Escape closes text bubble menu
    if (key === 'Escape') {
      if (isTextBubbleVisible) {
        e.preventDefault();
        setIsTextBubbleDismissed(true);
        setIsTextBubbleVisible(false);
        return;
      }
    }

    // Hide general text bubble menu while actively typing regular text without selection
    if (!e.ctrlKey && !e.metaKey && !e.altKey && key.length === 1 && selectionStart === selectionEnd) {
      if (!currentTableInfo) {
        setIsTextBubbleVisible(false);
        if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
        typingTimeoutRef.current = setTimeout(() => {
          if (refToUse.current) {
            updateEditorBubbleContext(refToUse.current.value, refToUse.current.selectionStart, refToUse.current.selectionEnd);
          }
        }, 400);
      }
    }

    // 1. SMART ENTER KEY (Table, List Continuation & Auto-Increment)
    if (key === 'Enter' && !shiftKey) {
      // (0) Smart Table Enter: create new row below, or exit table if row is empty
      const tableInfo = getTableAtCursor(currentVal, selectionStart);
      if (tableInfo) {
        e.preventDefault();
        const lineStart = currentVal.lastIndexOf('\n', selectionStart - 1) + 1;
        let lineEnd = currentVal.indexOf('\n', selectionStart);
        if (lineEnd === -1) lineEnd = currentVal.length;
        const currentLine = currentVal.slice(lineStart, lineEnd);
        const cells = splitTableRow(currentLine);
        const isBlankRow = !tableInfo.isHeader && !tableInfo.isSeparator && cells.every((c) => c.trim() === '');

        if (isBlankRow) {
          // Exit table cleanly
          const beforeTableLine = currentVal.slice(0, lineStart);
          const afterTableLine = currentVal.slice(lineEnd);
          const nextVal = beforeTableLine + '\n' + (afterTableLine.startsWith('\n') ? afterTableLine.slice(1) : afterTableLine);
          setLocalValue(nextVal);
          debouncedOnChange(nextVal);
          setTimeout(() => {
            if (refToUse.current) {
              refToUse.current.setSelectionRange(lineStart, lineStart);
              updateTableContext(nextVal, lineStart);
            }
          }, 0);
          return;
        }

        // Insert new row below
        const res = insertTableRow(tableInfo, 'below');
        const nextVal =
          currentVal.slice(0, tableInfo.startOffset) +
          res.formatted +
          currentVal.slice(tableInfo.endOffset);
        setLocalValue(nextVal);
        debouncedOnChange(nextVal);
        setTimeout(() => {
          if (refToUse.current) {
            const newPos =
              tableInfo.startOffset +
              findCellOffsetInTable(res.formatted, res.newCursorRow, 0);
            refToUse.current.setSelectionRange(newPos, newPos);
            updateTableContext(nextVal, newPos);
          }
        }, 0);
        return;
      }

      // Find the current line before the cursor
      const lastNewline = currentVal.lastIndexOf('\n', selectionStart - 1);
      const lineStart = lastNewline === -1 ? 0 : lastNewline + 1;
      const currentLine = currentVal.slice(lineStart, selectionStart);

      // (A) Task List Item: `- [ ] `, `- [x] `, `[ ] `, `[x] `
      const taskMatch = currentLine.match(/^(\s*)(?:[-*+]\s+)?\[([ xXvVoO\u2713\u2714\u2611\u25A0\u25CF])\]\s*(.*)$/);
      if (taskMatch) {
        e.preventDefault();
        const indent = taskMatch[1];
        const taskContent = taskMatch[3];

        // If the task line is empty, pressing Enter cleans the line (exits task list)
        if (!taskContent.trim()) {
          const nextVal = currentVal.slice(0, lineStart) + indent + currentVal.slice(selectionStart);
          setLocalValue(nextVal);
          debouncedOnChange(nextVal);
          setTimeout(() => {
            if (refToUse.current) {
              refToUse.current.setSelectionRange(lineStart + indent.length, lineStart + indent.length);
            }
          }, 0);
          return;
        }

        // Auto-continue with an unchecked item: `- [ ] `
        const continuation = `\n${indent}- [ ] `;
        const nextVal = currentVal.slice(0, selectionStart) + continuation + currentVal.slice(selectionEnd);
        setLocalValue(nextVal);
        debouncedOnChange(nextVal);
        setTimeout(() => {
          if (refToUse.current) {
            const newPos = selectionStart + continuation.length;
            refToUse.current.setSelectionRange(newPos, newPos);
          }
        }, 0);
        return;
      }

      // (B) Numbered List Item: `1. `, `2) `, `10. `
      const numMatch = currentLine.match(/^(\s*)(\d+)([.)])\s+(.*)$/);
      if (numMatch) {
        e.preventDefault();
        const indent = numMatch[1];
        const numVal = parseInt(numMatch[2], 10);
        const delimiter = numMatch[3];
        const itemContent = numMatch[4];

        // If the numbered line is empty, pressing Enter exits the list
        if (!itemContent.trim()) {
          const nextVal = currentVal.slice(0, lineStart) + indent + currentVal.slice(selectionStart);
          setLocalValue(nextVal);
          debouncedOnChange(nextVal);
          setTimeout(() => {
            if (refToUse.current) {
              refToUse.current.setSelectionRange(lineStart + indent.length, lineStart + indent.length);
            }
          }, 0);
          return;
        }

        // Auto-increment number
        const nextNum = numVal + 1;
        const continuation = `\n${indent}${nextNum}${delimiter} `;
        const nextVal = currentVal.slice(0, selectionStart) + continuation + currentVal.slice(selectionEnd);
        setLocalValue(nextVal);
        debouncedOnChange(nextVal);
        setTimeout(() => {
          if (refToUse.current) {
            const newPos = selectionStart + continuation.length;
            refToUse.current.setSelectionRange(newPos, newPos);
          }
        }, 0);
        return;
      }

      // (C) Unordered Bullet List: `- `, `* `, `+ `
      const bulletMatch = currentLine.match(/^(\s*)([-*+])\s+(.*)$/);
      if (bulletMatch) {
        e.preventDefault();
        const indent = bulletMatch[1];
        const bulletChar = bulletMatch[2];
        const itemContent = bulletMatch[3];

        // If empty bullet line, exit list
        if (!itemContent.trim()) {
          const nextVal = currentVal.slice(0, lineStart) + indent + currentVal.slice(selectionStart);
          setLocalValue(nextVal);
          debouncedOnChange(nextVal);
          setTimeout(() => {
            if (refToUse.current) {
              refToUse.current.setSelectionRange(lineStart + indent.length, lineStart + indent.length);
            }
          }, 0);
          return;
        }

        // Auto-continue bullet item
        const continuation = `\n${indent}${bulletChar} `;
        const nextVal = currentVal.slice(0, selectionStart) + continuation + currentVal.slice(selectionEnd);
        setLocalValue(nextVal);
        debouncedOnChange(nextVal);
        setTimeout(() => {
          if (refToUse.current) {
            const newPos = selectionStart + continuation.length;
            refToUse.current.setSelectionRange(newPos, newPos);
          }
        }, 0);
        return;
      }

      // (D) Blockquote: `> `
      const quoteMatch = currentLine.match(/^(\s*)(>+)\s?(.*)$/);
      if (quoteMatch) {
        e.preventDefault();
        const indent = quoteMatch[1];
        const quotes = quoteMatch[2];
        const quoteContent = quoteMatch[3];

        if (!quoteContent.trim()) {
          const nextVal = currentVal.slice(0, lineStart) + indent + currentVal.slice(selectionStart);
          setLocalValue(nextVal);
          debouncedOnChange(nextVal);
          setTimeout(() => {
            if (refToUse.current) {
              refToUse.current.setSelectionRange(lineStart + indent.length, lineStart + indent.length);
            }
          }, 0);
          return;
        }

        const continuation = `\n${indent}${quotes} `;
        const nextVal = currentVal.slice(0, selectionStart) + continuation + currentVal.slice(selectionEnd);
        setLocalValue(nextVal);
        debouncedOnChange(nextVal);
        setTimeout(() => {
          if (refToUse.current) {
            const newPos = selectionStart + continuation.length;
            refToUse.current.setSelectionRange(newPos, newPos);
          }
        }, 0);
        return;
      }

      // (E) Standard Indented Code / Text Line: preserve leading indentation
      const indentMatch = currentLine.match(/^(\s{2,})(.*)$/);
      if (indentMatch) {
        e.preventDefault();
        const indent = indentMatch[1];
        const continuation = `\n${indent}`;
        const nextVal = currentVal.slice(0, selectionStart) + continuation + currentVal.slice(selectionEnd);
        setLocalValue(nextVal);
        debouncedOnChange(nextVal);
        setTimeout(() => {
          if (refToUse.current) {
            const newPos = selectionStart + continuation.length;
            refToUse.current.setSelectionRange(newPos, newPos);
          }
        }, 0);
        return;
      }
    }

    // 2. SMART TAB & SHIFT+TAB (Table Cell Nav, Multi-line Indent & List Outdent)
    if (key === 'Tab') {
      e.preventDefault();

      // (0) Smart Table Cell Navigation
      const tableInfo = getTableAtCursor(currentVal, selectionStart);
      if (tableInfo) {
        const lineStart = currentVal.lastIndexOf('\n', selectionStart - 1) + 1;
        let lineEnd = currentVal.indexOf('\n', selectionStart);
        if (lineEnd === -1) lineEnd = currentVal.length;
        const currentLine = currentVal.slice(lineStart, lineEnd);
        const relPos = selectionStart - lineStart;

        if (shiftKey) {
          // Shift+Tab: Previous cell
          let prevPipeRel = -1;
          for (let i = relPos - 1; i >= 0; i--) {
            if (currentLine[i] === '|' && (i === 0 || currentLine[i - 1] !== '\\')) {
              prevPipeRel = i;
              break;
            }
          }

          if (prevPipeRel > 0) {
            let startOfPrevCell = 0;
            for (let i = prevPipeRel - 1; i >= 0; i--) {
              if (currentLine[i] === '|' && (i === 0 || currentLine[i - 1] !== '\\')) {
                startOfPrevCell = i + 1;
                break;
              }
            }
            if (currentLine[startOfPrevCell] === ' ') startOfPrevCell++;
            const newPos = lineStart + startOfPrevCell;
            refToUse.current?.setSelectionRange(newPos, newPos);
            updateTableContext(currentVal, newPos);
          } else if (tableInfo.cursorRowIndex > 0) {
            const prevRowIdx = tableInfo.cursorRowIndex === 2 ? 0 : tableInfo.cursorRowIndex - 1;
            const newPos =
              tableInfo.startOffset +
              findCellOffsetInTable(
                tableInfo.lines.join('\n'),
                prevRowIdx,
                tableInfo.totalCols - 1
              );
            refToUse.current?.setSelectionRange(newPos, newPos);
            updateTableContext(currentVal, newPos);
          }
          return;
        } else {
          // Tab: Next cell
          let nextPipeRel = -1;
          for (let i = relPos; i < currentLine.length; i++) {
            if (currentLine[i] === '|' && (i === 0 || currentLine[i - 1] !== '\\')) {
              nextPipeRel = i;
              break;
            }
          }

          const hasMoreCellsInLine =
            nextPipeRel !== -1 &&
            currentLine.slice(nextPipeRel + 1).includes('|');

          if (hasMoreCellsInLine) {
            let nextCellStart = nextPipeRel + 1;
            if (currentLine[nextCellStart] === ' ') nextCellStart++;
            const newPos = lineStart + nextCellStart;
            refToUse.current?.setSelectionRange(newPos, newPos);
            updateTableContext(currentVal, newPos);
          } else {
            // Next row or auto-insert new row at end
            if (tableInfo.cursorRowIndex + 1 < tableInfo.lines.length) {
              const nextRowIdx =
                tableInfo.cursorRowIndex === 0 ? 2 : tableInfo.cursorRowIndex + 1;
              const newPos =
                tableInfo.startOffset +
                findCellOffsetInTable(tableInfo.lines.join('\n'), nextRowIdx, 0);
              refToUse.current?.setSelectionRange(newPos, newPos);
              updateTableContext(currentVal, newPos);
            } else {
              // Auto-insert row below at end of table
              const res = insertTableRow(tableInfo, 'below');
              const nextVal =
                currentVal.slice(0, tableInfo.startOffset) +
                res.formatted +
                currentVal.slice(tableInfo.endOffset);
              setLocalValue(nextVal);
              debouncedOnChange(nextVal);
              setTimeout(() => {
                if (refToUse.current) {
                  const newPos =
                    tableInfo.startOffset +
                    findCellOffsetInTable(res.formatted, res.newCursorRow, 0);
                  refToUse.current.setSelectionRange(newPos, newPos);
                  updateTableContext(nextVal, newPos);
                }
              }, 0);
            }
          }
          return;
        }
      }

      // Multi-line or Single-line block indent/outdent
      const lineStart = currentVal.lastIndexOf('\n', selectionStart - 1) + 1;
      let lineEnd = currentVal.indexOf('\n', selectionEnd);
      if (lineEnd === -1) lineEnd = currentVal.length;

      const lines = currentVal.slice(lineStart, lineEnd).split('\n');

      if (shiftKey) {
        // Shift+Tab: Unindent (remove up to 2 leading spaces)
        let removedChars = 0;
        const newLines = lines.map((line) => {
          if (line.startsWith('  ')) {
            removedChars += 2;
            return line.slice(2);
          }
          if (line.startsWith(' ')) {
            removedChars += 1;
            return line.slice(1);
          }
          return line;
        });
        const replacedBlock = newLines.join('\n');
        const nextVal = currentVal.slice(0, lineStart) + replacedBlock + currentVal.slice(lineEnd);
        setLocalValue(nextVal);
        debouncedOnChange(nextVal);
        setTimeout(() => {
          if (refToUse.current) {
            refToUse.current.setSelectionRange(
              Math.max(lineStart, selectionStart - (selectionStart === lineStart ? 0 : 2)),
              Math.max(lineStart, selectionEnd - removedChars)
            );
          }
        }, 0);
        return;
      } else {
        // Tab: If selection spans multiple lines, indent all selected lines
        if (lines.length > 1 || selectionStart !== selectionEnd) {
          const newLines = lines.map((line) => '  ' + line);
          const replacedBlock = newLines.join('\n');
          const nextVal = currentVal.slice(0, lineStart) + replacedBlock + currentVal.slice(lineEnd);
          setLocalValue(nextVal);
          debouncedOnChange(nextVal);
          setTimeout(() => {
            if (refToUse.current) {
              refToUse.current.setSelectionRange(selectionStart + 2, selectionEnd + lines.length * 2);
            }
          }, 0);
          return;
        }

        // Single cursor Tab: insert 2 spaces
        const nextVal = currentVal.slice(0, selectionStart) + '  ' + currentVal.slice(selectionEnd);
        setLocalValue(nextVal);
        debouncedOnChange(nextVal);
        setTimeout(() => {
          if (refToUse.current) {
            refToUse.current.selectionStart = selectionStart + 2;
            refToUse.current.selectionEnd = selectionStart + 2;
          }
        }, 0);
        return;
      }
    }

    // 3. SMART BACKSPACE (Smart Pair Deletion & List Prefix Quick Removal)
    if (key === 'Backspace' && selectionStart === selectionEnd && selectionStart > 0) {
      const charBefore = currentVal[selectionStart - 1];
      const charAfter = currentVal[selectionStart];

      // Auto-pair deletion: () [] {} "" '' `` ** ~~ == $$
      const pairMap: Record<string, string> = {
        '(': ')',
        '[': ']',
        '{': '}',
        '"': '"',
        "'": "'",
        '`': '`',
        '*': '*',
        '~': '~',
        '=': '=',
        '$': '$'
      };

      if (pairMap[charBefore] === charAfter) {
        e.preventDefault();
        const nextVal = currentVal.slice(0, selectionStart - 1) + currentVal.slice(selectionStart + 1);
        setLocalValue(nextVal);
        debouncedOnChange(nextVal);
        setTimeout(() => {
          if (refToUse.current) {
            refToUse.current.setSelectionRange(selectionStart - 1, selectionStart - 1);
          }
        }, 0);
        return;
      }

      // Check if cursor is right after an empty list prefix (e.g. `- `, `1. `, `- [ ] `, `> `)
      const lineStart = currentVal.lastIndexOf('\n', selectionStart - 1) + 1;
      const currentLine = currentVal.slice(lineStart, selectionStart);
      const emptyListPrefixMatch = currentLine.match(/^(\s*)(?:[-*+]\s+|\d+[.)]\s+|>\s*|(?:[-*+]\s+)?\[[ xX]\]\s+)$/);
      if (emptyListPrefixMatch) {
        e.preventDefault();
        const indent = emptyListPrefixMatch[1];
        const nextVal = currentVal.slice(0, lineStart) + indent + currentVal.slice(selectionStart);
        setLocalValue(nextVal);
        debouncedOnChange(nextVal);
        setTimeout(() => {
          if (refToUse.current) {
            refToUse.current.setSelectionRange(lineStart + indent.length, lineStart + indent.length);
          }
        }, 0);
        return;
      }
    }

    // 4. SMART PAIR AUTO-COMPLETION
    const pairs: Record<string, string> = {
      '(': ')',
      '[': ']',
      '{': '}',
      '"': '"',
      "'": "'",
      '`': '`',
      '*': '*',
      '~': '~',
      '=': '=',
      '$': '$'
    };

    if (pairs[key]) {
      const closingSymbol = pairs[key];
      // Only complete single-character wrap if text selected or appropriate
      if (selectionStart !== selectionEnd) {
        e.preventDefault();
        const selectedText = currentVal.slice(selectionStart, selectionEnd);
        const nextVal =
          currentVal.slice(0, selectionStart) +
          key +
          selectedText +
          closingSymbol +
          currentVal.slice(selectionEnd);
        setLocalValue(nextVal);
        debouncedOnChange(nextVal);

        setTimeout(() => {
          if (refToUse.current) {
            refToUse.current.selectionStart = selectionStart + 1;
            refToUse.current.selectionEnd = selectionEnd + 1;
          }
        }, 0);
        return;
      } else if (['(', '[', '{', '"', "'", '`', '$'].includes(key)) {
        e.preventDefault();
        const nextVal =
          currentVal.slice(0, selectionStart) +
          key +
          closingSymbol +
          currentVal.slice(selectionStart);
        setLocalValue(nextVal);
        debouncedOnChange(nextVal);

        setTimeout(() => {
          if (refToUse.current) {
            refToUse.current.selectionStart = selectionStart + 1;
            refToUse.current.selectionEnd = selectionStart + 1;
          }
        }, 0);
        return;
      }
    }
  };

  const renderSlashMenu = () => (
    <div
      id="slash-autocomplete-menu"
      style={{ top: `${slashPosition.top}px`, left: `${slashPosition.left}px` }}
      className="absolute z-[var(--z-dropdown)] w-72 max-h-72 flex flex-col bg-[var(--bg-elevated)]/95 backdrop-blur-md border border-white/[0.08] rounded-xl shadow-[0_20px_40px_-15px_rgba(0,0,0,0.85)] p-1.5 text-xs text-[var(--text-main)] animate-in fade-in zoom-in-95 duration-100 overflow-hidden"
      onMouseDown={(e) => e.preventDefault()} // Prevent textarea blur on click
    >
      <div className="shrink-0 px-2 py-1 mb-1 border-b border-white/[0.07] flex items-center justify-between text-[0.625rem] text-[var(--text-muted)] font-medium tracking-wider">
        <span className="flex items-center gap-1 text-[var(--accent-primary)]">
          <Bot className="w-3 h-3 text-[var(--accent-primary)]" />
          {et.menuTitle}
        </span>
        <span className="font-mono text-[0.5625rem] text-[var(--text-tertiary)]">{et.menuHint}</span>
      </div>

      {filteredCommands.length === 0 ? (
        <div className="p-3 text-center text-[var(--text-tertiary)] italic text-[0.6875rem]">
          {et.noMatch}
        </div>
      ) : (
        <div ref={listContainerRef} className="flex-1 overflow-y-auto space-y-0.5 max-h-56 pr-0.5 custom-scrollbar">
          {filteredCommands.map((cmd, idx) => {
            const isSelected = idx === slashIndex;
            return (
              <button
                key={cmd.id}
                ref={(el) => {
                  itemRefs.current[idx] = el;
                }}
                type="button"
                onClick={() => executeSlashCommand(cmd)}
                onMouseEnter={() => setSlashIndex(idx)}
                className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-left transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-white/[0.08] text-[var(--text-main)] font-medium'
                    : 'text-[var(--text-muted)] hover:bg-white/[0.04] hover:text-[var(--text-main)]'
                }`}
              >
                <span className={`shrink-0 ${isSelected ? 'text-[var(--accent-primary)]' : ''}`}>{cmd.icon}</span>
                <div className="flex-1 min-w-0">
                  <div className="font-medium text-xs leading-tight truncate">{cmd.label}</div>
                  <div className={`text-[0.625rem] truncate ${isSelected ? 'text-[var(--text-muted)]' : 'text-[var(--text-tertiary)]'}`}>
                    {cmd.sublabel}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );

  const trimmed = (localValue || '').trim();
  const isHtmlDoc =
    trimmed.startsWith('<!DOCTYPE') ||
    trimmed.startsWith('<html') ||
    (trimmed.startsWith('<div') && trimmed.includes('class="sheet-card"'));

  if (editorTab === 'wysiwyg') {
    return (
      <React.Suspense
        fallback={
          <div className="flex-1 min-h-0 flex items-center justify-center text-xs text-[var(--text-tertiary)]">
            편집기 불러오는 중...
          </div>
        }
      >
        <TiptapWysiwygEditor
          ref={tiptapRef}
          value={localValue}
          onChange={(newMd) => {
            setLocalValue(newMd);
            onChange(newMd);
          }}
          onFocus={onFocus}
          onSelectionChange={(sel) => {
            if (sel && sel.text.trim()) {
              onSelectionChange?.({
                text: sel.text,
                from: sel.from,
                to: sel.to,
                startOffset: sel.from,
                endOffset: sel.to,
                blockType: sel.blockType || 'paragraph',
                mode: 'wysiwyg',
                updatedAt: Date.now()
              });
            } else {
              onSelectionChange?.(null);
            }
          }}
          onActiveFormatsChange={onActiveFormatsChange}
          onAiEditText={(prompt, targetText) => handleAiTextEdit(prompt, targetText)}
          onAiEditApplied={(info) => {
            eventBus?.emit('editor:rewrite-applied', {
              ...info,
              mode: 'wysiwyg',
              createdAt: Date.now(),
            });
          }}
          isAiLoading={isAiTextLoading}
          activeModelLabel={getModelDisplayName(propSelectedModel || 'gemini-2.5-flash')}
          onOpenModelSettings={onOpenInlineModelSettings}
          onToast={onToast}
          placeholder={placeholder}
          fontSize={fontSize}
          fontFamily={fontFamily}
          lineHeight={lineHeight}
          canvasWidth={canvasWidth}
        />
      </React.Suspense>
    );
  }

  if (editorTab === 'preview') {
    if (isHtmlDoc) {
      return (
        <iframe
          id="html-preview-frame"
          srcDoc={localValue}
          title="Interactive Document Preview"
          style={{ background: 'var(--bg-editor)' }}
          className="w-full h-full border-none"
          sandbox="allow-scripts allow-modals"
        />
      );
    }

    return (
      <div
        className="w-full h-full"
        onMouseUp={() => {
          const domSel = window.getSelection()?.toString() || '';
          if (domSel.trim()) {
            const domSelection = window.getSelection();
            const range = domSelection && domSelection.rangeCount > 0 ? domSelection.getRangeAt(0) : null;
            onSelectionChange?.({
              text: domSel,
              from: range?.startOffset ?? 0,
              to: range?.endOffset ?? domSel.length,
              blockType: detectDomSelectionBlockType(domSelection),
              mode: 'preview',
              updatedAt: Date.now()
            });
          } else {
            onSelectionChange?.(null);
          }
        }}
      >
        <VirtualizedMarkdownPreview
          id="markdown-preview"
          content={localValue}
          renderMarkdownToHtml={renderMarkdownToHtml}
          fontSize={fontSize}
          canvasWidth={canvasWidth}
          isSplitMode={false}
        />
      </div>
    );
  }

  if (editorTab === 'split') {
    return (
      <div
        style={{ background: 'var(--bg-editor)' }}
        className="relative w-full h-full flex flex-row overflow-hidden"
      >
        {/* Left 50%: Editor Textarea */}
        <div
          className="w-1/2 h-full flex flex-col relative border-r border-[var(--border-structural)] min-w-0"
        >
          <textarea
            id="markdown-editor"
            ref={refToUse}
            value={localValue}
            onFocus={(e) => {
              onFocus?.();
              updateEditorBubbleContext(localValue, e.currentTarget.selectionStart, e.currentTarget.selectionEnd);
            }}
            onBlur={handleBlur}
            onKeyDown={handleKeyDown}
            onChange={handleChange}
            onScroll={handleEditorScroll}
            onClick={(e) => {
              updateEditorBubbleContext(localValue, e.currentTarget.selectionStart, e.currentTarget.selectionEnd);
            }}
            onKeyUp={(e) => updateEditorBubbleContext(localValue, e.currentTarget.selectionStart, e.currentTarget.selectionEnd)}
            onMouseUp={(e) => {
              updateEditorBubbleContext(localValue, e.currentTarget.selectionStart, e.currentTarget.selectionEnd);
            }}
            onSelect={(e) => {
              updateEditorBubbleContext(localValue, e.currentTarget.selectionStart, e.currentTarget.selectionEnd);
            }}
            placeholder={placeholder || et.placeholder}
            spellCheck={false}
            style={{
              background: 'var(--bg-editor)',
              color: 'var(--text-main)',
              fontSize: fontSize ? `${fontSize}px` : 'var(--editor-font-size, 13px)',
              fontFamily: fontFamily || undefined,
              lineHeight: lineHeight ?? 1.65
            }}
            className="w-full flex-1 font-mono px-3.5 pt-9 pb-12 resize-none border-none focus:outline-none leading-[1.65] selection:bg-[var(--selection-bg)] selection:text-[var(--selection-text)] placeholder:opacity-40 whitespace-pre-wrap break-words [word-break:break-word] [overflow-wrap:anywhere] custom-scrollbar"
          />

          {/* Floating Slash Command / Markdown Autocomplete Menu */}
          {showSlashMenu && renderSlashMenu()}

          {/* Floating Inline Table Bubble Menu */}
          {currentTableInfo && (
            <TableFloatingBubbleMenu
              tableInfo={currentTableInfo}
              position={tableBubblePos}
              onInsertRow={handleInsertRow}
              onDeleteRow={handleDeleteRow}
              onInsertCol={handleInsertCol}
              onDeleteCol={handleDeleteCol}
              onSetAlign={handleSetAlign}
              onToggleBold={handleToggleTableBold}
              onToggleItalic={handleToggleTableItalic}
              onFormatTable={handleFormatTable}
              onClearSelectedCells={handleClearSelectedCells}
              onOpenVisualModal={() => setIsVisualModalOpen(true)}
              onAiEditTable={handleAiTableEdit}
              isAiLoading={isAiTableLoading}
            />
          )}

          {/* Floating Inline General Text Bubble Menu */}
          {!currentTableInfo && isTextBubbleVisible && (
            <TextFloatingBubbleMenu
              position={textBubblePos}
              selectedText={selectedText}
              onApplyFormat={handleApplyTextFormat}
              onCleanText={handleCleanText}
              onClose={handleCloseTextBubble}
              onAiEditText={(prompt) => handleAiTextEdit(prompt).then((r) => r !== false)}
              onToast={onToast}
              isAiLoading={isAiTextLoading}
              activeModelLabel={getModelDisplayName(propSelectedModel || 'gemini-2.5-flash')}
              onOpenModelSettings={onOpenInlineModelSettings}
            />
          )}
        </div>

        {/* Right 50%: Live Synchronous Preview */}
        <div
          style={{ background: 'var(--bg-editor)' }}
          className="w-1/2 h-full flex flex-col min-w-0"
        >
          <div
            style={{
              background: 'var(--bg-panel)'
            }}
            className="px-3 py-1 backdrop-blur-md border-b border-[var(--border-structural)] text-[0.625rem] font-medium flex items-center justify-between shrink-0 select-none"
          >
            <span className="flex items-center gap-1.5 text-[var(--text-muted)]">
              <Eye className="w-3 h-3 text-[var(--accent-primary)]" />
              <span>{et.livePreview}</span>
            </span>
            <span className="text-[0.5625rem] text-[var(--text-muted)] font-mono flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-primary)]" />
              <span>{et.syncScroll}</span>
            </span>
          </div>

          {isHtmlDoc ? (
            <iframe
              id="html-preview-frame-split"
              srcDoc={localValue}
              title="Interactive Document Preview"
              style={{ background: 'var(--bg-editor)' }}
              className="w-full flex-1 border-none"
              sandbox="allow-scripts allow-modals"
            />
          ) : (
            <div
              className="flex-1 w-full min-h-0 flex flex-col"
              onMouseUp={() => {
                const domSel = window.getSelection()?.toString() || '';
                if (domSel.trim()) {
                  const domSelection = window.getSelection();
                  const range = domSelection && domSelection.rangeCount > 0 ? domSelection.getRangeAt(0) : null;
                  onSelectionChange?.({
                    text: domSel,
                    from: range?.startOffset ?? 0,
                    to: range?.endOffset ?? domSel.length,
                    blockType: detectDomSelectionBlockType(domSelection),
                    mode: 'split',
                    updatedAt: Date.now()
                  });
                }
              }}
            >
              <VirtualizedMarkdownPreview
                id="markdown-preview-split"
                ref={previewContainerRef}
                content={localValue}
                renderMarkdownToHtml={renderMarkdownToHtml}
                fontSize={fontSize}
                isSplitMode={true}
                className="flex-1 w-full"
              />
            </div>
          )}
        </div>

        {/* Visual Table Modal if opened in split mode */}
        {isVisualModalOpen && currentTableInfo && (
          <VisualTableModal
            tableInfo={currentTableInfo}
            onApply={handleApplyVisualModal}
            onClose={() => setIsVisualModalOpen(false)}
          />
        )}
      </div>
    );
  }

  return (
    <div
      style={{ background: 'var(--bg-editor)' }}
      className="relative w-full h-full flex flex-col overflow-hidden"
    >
      <div className={`w-full h-full flex flex-col ${canvasWidth === 'wide' ? 'max-w-5xl' : 'max-w-3xl'} mx-auto px-10 py-8 relative flex-1 min-h-0 transition-[max-width] duration-200`}>
        <textarea
          id="markdown-editor"
          ref={refToUse}
          value={localValue}
          onFocus={(e) => {
            onFocus?.();
            updateEditorBubbleContext(localValue, e.currentTarget.selectionStart, e.currentTarget.selectionEnd);
          }}
          onBlur={handleBlur}
          onKeyDown={handleKeyDown}
          onChange={handleChange}
          onScroll={handleEditorScroll}
          onClick={(e) => {
            updateEditorBubbleContext(localValue, e.currentTarget.selectionStart, e.currentTarget.selectionEnd);
          }}
          onKeyUp={(e) => updateEditorBubbleContext(localValue, e.currentTarget.selectionStart, e.currentTarget.selectionEnd)}
          onMouseUp={(e) => {
            updateEditorBubbleContext(localValue, e.currentTarget.selectionStart, e.currentTarget.selectionEnd);
          }}
          onSelect={(e) => {
            updateEditorBubbleContext(localValue, e.currentTarget.selectionStart, e.currentTarget.selectionEnd);
          }}
          placeholder={placeholder || et.placeholder}
          spellCheck={false}
          style={{
            background: 'var(--bg-editor)',
            color: 'var(--text-main)',
            fontSize: fontSize ? `${fontSize}px` : 'var(--editor-font-size, 13px)',
            fontFamily: fontFamily || undefined,
            lineHeight: lineHeight ?? 1.65
          }}
          className="w-full flex-1 font-mono resize-none border-none focus:outline-none leading-[1.65] selection:bg-[var(--selection-bg)] selection:text-[var(--selection-text)] placeholder:opacity-40 whitespace-pre-wrap break-words [word-break:break-word] [overflow-wrap:anywhere] custom-scrollbar"
        />

        {/* Floating Slash Command / Markdown Autocomplete Menu */}
        {showSlashMenu && renderSlashMenu()}

        {/* Floating Inline Table Bubble Menu */}
        {currentTableInfo && (
          <TableFloatingBubbleMenu
            tableInfo={currentTableInfo}
            position={tableBubblePos}
            onInsertRow={handleInsertRow}
            onDeleteRow={handleDeleteRow}
            onInsertCol={handleInsertCol}
            onDeleteCol={handleDeleteCol}
            onSetAlign={handleSetAlign}
            onToggleBold={handleToggleTableBold}
            onToggleItalic={handleToggleTableItalic}
            onFormatTable={handleFormatTable}
            onClearSelectedCells={handleClearSelectedCells}
            onOpenVisualModal={() => setIsVisualModalOpen(true)}
            onAiEditTable={handleAiTableEdit}
            isAiLoading={isAiTableLoading}
          />
        )}

        {/* Floating Inline General Text Bubble Menu */}
        {!currentTableInfo && isTextBubbleVisible && (
          <TextFloatingBubbleMenu
            position={textBubblePos}
            selectedText={selectedText}
            onApplyFormat={handleApplyTextFormat}
            onCleanText={handleCleanText}
            onClose={handleCloseTextBubble}
            onAiEditText={(prompt) => handleAiTextEdit(prompt).then((r) => r !== false)}
            onToast={onToast}
            isAiLoading={isAiTextLoading}
            activeModelLabel={getModelDisplayName(propSelectedModel || 'gemini-2.5-flash')}
            onOpenModelSettings={onOpenInlineModelSettings}
          />
        )}
      </div>

      {/* Visual Table Modal if opened in edit mode */}
      {isVisualModalOpen && currentTableInfo && (
        <VisualTableModal
          tableInfo={currentTableInfo}
          onApply={handleApplyVisualModal}
          onClose={() => setIsVisualModalOpen(false)}
        />
      )}
    </div>
  );
});

OptimizedEditor.displayName = 'OptimizedEditor';
