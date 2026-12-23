import React, {
  useState,
  useEffect,
  useRef,
  useCallback,
  forwardRef,
  useImperativeHandle,
  memo,
} from 'react';
import {
  $getRoot,
  $getSelection,
  $isRangeSelection,
  $isElementNode,
  $createParagraphNode,
  $createTextNode,
  FORMAT_TEXT_COMMAND,
  FORMAT_ELEMENT_COMMAND,
  INDENT_CONTENT_COMMAND,
  OUTDENT_CONTENT_COMMAND,
  UNDO_COMMAND,
  REDO_COMMAND,
  CAN_UNDO_COMMAND,
  CAN_REDO_COMMAND,
  SELECTION_CHANGE_COMMAND,
  COMMAND_PRIORITY_LOW,
  type LexicalEditor,
  type ElementFormatType,
} from 'lexical';
import { LexicalComposer } from '@lexical/react/LexicalComposer';
import { RichTextPlugin } from '@lexical/react/LexicalRichTextPlugin';
import { ContentEditable } from '@lexical/react/LexicalContentEditable';
import { HistoryPlugin } from '@lexical/react/LexicalHistoryPlugin';
import { OnChangePlugin } from '@lexical/react/LexicalOnChangePlugin';
import { ListPlugin } from '@lexical/react/LexicalListPlugin';
import { CheckListPlugin } from '@lexical/react/LexicalCheckListPlugin';
import { LinkPlugin } from '@lexical/react/LexicalLinkPlugin';
import { TabIndentationPlugin } from '@lexical/react/LexicalTabIndentationPlugin';
import { TablePlugin } from '@lexical/react/LexicalTablePlugin';
import { HorizontalRulePlugin } from '@lexical/react/LexicalHorizontalRulePlugin';
import { INSERT_HORIZONTAL_RULE_COMMAND, HorizontalRuleNode } from '@lexical/react/LexicalHorizontalRuleNode';
import { MarkdownShortcutPlugin } from '@lexical/react/LexicalMarkdownShortcutPlugin';
import { LexicalErrorBoundary } from '@lexical/react/LexicalErrorBoundary';
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { HeadingNode, QuoteNode, $createHeadingNode, $createQuoteNode, $isHeadingNode, $isQuoteNode } from '@lexical/rich-text';
import {
  ListNode,
  ListItemNode,
  INSERT_UNORDERED_LIST_COMMAND,
  INSERT_ORDERED_LIST_COMMAND,
  INSERT_CHECK_LIST_COMMAND,
  $isListNode,
  $isListItemNode,
  $getListDepth,
} from '@lexical/list';
import { CodeNode, CodeHighlightNode, $createCodeNode, $isCodeNode } from '@lexical/code';
import { LinkNode, AutoLinkNode, TOGGLE_LINK_COMMAND } from '@lexical/link';
import {
  TableNode,
  TableRowNode,
  TableCellNode,
  INSERT_TABLE_COMMAND,
  $isTableNode,
  $isTableCellNode,
  $getTableNodeFromLexicalNodeOrThrow,
  $insertTableRowAtSelection,
  $insertTableColumnAtSelection,
  $deleteTableRowAtSelection,
  $deleteTableColumnAtSelection,
} from '@lexical/table';
import { $setBlocksType, $patchStyleText } from '@lexical/selection';
import {
  $convertFromMarkdownString,
  $convertToMarkdownString,
} from '@lexical/markdown';
import { $findMatchingParent } from '@lexical/utils';
import { Plus, Trash2 } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { getEditorTranslations } from '../../locales/editorLocale';
import { TextFloatingBubbleMenu, TextFormatAction } from './TextFloatingBubbleMenu';
import { CalloutNode, $createCalloutNode } from './lexical/nodes/CalloutNode';
import { CollapsibleNode, $createCollapsibleNode } from './lexical/nodes/CollapsibleNode';
import { EquationNode, $createEquationNode } from './lexical/nodes/EquationNode';
import { PageBreakNode, $createPageBreakNode } from './lexical/nodes/PageBreakNode';
import { ImageNode, $createImageNode } from './lexical/nodes/ImageNode';
import { DiagramNode, $createDiagramNode } from './lexical/nodes/DiagramNode';
import { ChartNode, $createChartNode } from './lexical/nodes/ChartNode';
import { VIBE_MARKDOWN_TRANSFORMERS } from './lexical/transformers';
import { SlashCommandPlugin } from './lexical/SlashCommandPlugin';
import { DraggableBlockPlugin } from './lexical/DraggableBlockPlugin';
import { CodeBlockHeaderPlugin } from './lexical/CodeBlockHeaderPlugin';
import { TableActionPlugin } from './lexical/TableActionPlugin';
import { ListIndentPlugin } from './lexical/ListIndentPlugin';
import { ObjectClipboardPlugin } from './lexical/ObjectClipboardPlugin';
import { DocumentOutlinePlugin } from './lexical/DocumentOutlinePlugin';
import { DocumentMinimapPlugin } from './lexical/DocumentMinimapPlugin';
import { PageNavigationPlugin } from './lexical/PageNavigationPlugin';
import { FindReplacePlugin } from './lexical/FindReplacePlugin';
import {
  LineGutterPlugin,
  type EditorLineMetric,
  type EditorLocationInfo,
} from './lexical/LineGutterPlugin';
import { QuickJumpPlugin, type QuickJumpMode } from './lexical/QuickJumpPlugin';
import { IndentGuidesPlugin } from './lexical/IndentGuidesPlugin';
import { StickyScrollPlugin } from './lexical/StickyScrollPlugin';
import { PaperRuler } from './PaperRuler';
import { ArrowUp } from 'lucide-react';
import {
  type PaperLayoutSettings,
  getEffectivePaperDimensionsMm,
  getPaperSizeSpec,
  mmToPx,
} from './PaperLayoutConfig';
import {
  ACCEPTED_IMAGE_INPUT_ACCEPT,
  isSupportedImageFile,
  processImageOrSvgFile,
} from '../../utils/imageUploadHelper';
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

export interface LexicalEditorRef {
  executeCommand: (formatType: string) => void;
  getEditor: () => LexicalEditor | null;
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

export interface LexicalEditorEngineProps {
  value: string;
  onChange: (markdown: string) => void;
  editorMode?: 'memo' | 'vibe-canvas';
  onFocus?: () => void;
  onSelectionChange?: (
    selection: {
      text: string;
      from?: number;
      to?: number;
      blockType?: EditorSelectionBlockType;
    } | null
  ) => void;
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
  activeModelLabel?: string;
  onOpenModelSettings?: () => void;
  onToast?: (message: string, type?: 'info' | 'warn' | 'error' | 'success') => void;
  placeholder?: string;
  className?: string;
  fontSize?: number;
  fontFamily?: string;
  lineHeight?: number;
  canvasWidth?: 'standard' | 'wide' | 'full';
  paperLayout?: PaperLayoutSettings;
  showOutline?: boolean;
  onCloseOutline?: () => void;
  showMinimap?: boolean;
  typewriterScroll?: boolean;
  isFindReplaceOpen?: boolean;
  onOpenFindReplace?: () => void;
  onCloseFindReplace?: () => void;
  showLineNumbers?: boolean;
  showIndentGuides?: boolean;
  showStickyScroll?: boolean;
  quickJumpMode?: QuickJumpMode | null;
  onOpenQuickJump?: (mode: QuickJumpMode) => void;
  onCloseQuickJump?: () => void;
  onLocationChange?: (info: EditorLocationInfo) => void;
}

const LEXICAL_TRANSFORMERS = VIBE_MARKDOWN_TRANSFORMERS;

const LEXICAL_THEME = {
  paragraph: 'my-1.5 leading-[1.75] text-[var(--text-main)]',
  quote:
    'border-l-2 border-[var(--quote-border)] pl-4 my-2.5 text-[var(--text-secondary)] italic',
  heading: {
    h1: 'text-2xl font-semibold tracking-tight text-[var(--text-main)] mt-5 mb-2.5 leading-snug',
    h2: 'text-xl font-semibold tracking-tight text-[var(--text-main)] mt-4 mb-2 leading-snug',
    h3: 'text-base font-semibold tracking-tight text-[var(--text-main)] mt-3.5 mb-1.5 leading-snug',
    h4: 'text-sm font-semibold text-[var(--text-main)] mt-3 mb-1',
    h5: 'text-xs font-semibold text-[var(--text-secondary)] mt-2.5 mb-1',
  },
  list: {
    ul: 'list-disc pl-6 my-2 space-y-1',
    ol: 'list-decimal pl-6 my-2 space-y-1',
    listitem: 'leading-[1.7]',
    listitemChecked: 'line-through text-[var(--text-muted)] list-none -ml-4 pl-6 relative cursor-pointer',
    listitemUnchecked: 'list-none -ml-4 pl-6 relative cursor-pointer',
    nested: {
      listitem: 'list-none',
    },
  },
  code: 'block font-mono text-xs bg-[var(--bg-main)] border border-[var(--border-hairline)] rounded-md px-3.5 py-3 my-3 overflow-x-auto leading-relaxed text-[var(--text-main)]',
  link: 'text-[var(--accent-primary)] underline underline-offset-2 hover:opacity-85 cursor-pointer',
  table: 'w-full border-collapse my-4 text-xs border border-[var(--border-hairline)] rounded-md overflow-hidden',
  tableRow: 'border-b border-[var(--border-hairline)]',
  tableCell:
    'border border-[var(--border-hairline)] px-3 py-2 text-left align-top text-[var(--text-secondary)] min-w-[72px]',
  tableCellHeader:
    'border border-[var(--border-hairline)] px-3 py-2 text-left align-top font-semibold bg-white/[0.04] text-[var(--text-main)]',
  text: {
    bold: 'font-semibold text-[var(--text-main)]',
    italic: 'italic',
    underline: 'underline underline-offset-2',
    strikethrough: 'line-through text-[var(--text-muted)]',
    code: 'font-mono text-[0.85em] px-1.5 py-0.5 rounded bg-[var(--bg-surface)] text-[var(--secondary-accent)] border border-[var(--border-hairline)]',
  },
};

const LEXICAL_NODES = [
  HeadingNode,
  QuoteNode,
  ListNode,
  ListItemNode,
  CodeNode,
  CodeHighlightNode,
  LinkNode,
  AutoLinkNode,
  TableNode,
  TableRowNode,
  TableCellNode,
  HorizontalRuleNode,
  CalloutNode,
  CollapsibleNode,
  EquationNode,
  PageBreakNode,
  ImageNode,
  DiagramNode,
  ChartNode,
];

const EMPTY_FORMATS: ActiveEditorFormats = {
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
};

interface LexicalInternalPluginProps {
  value: string;
  onChange: (markdown: string) => void;
  editorMode: 'memo' | 'vibe-canvas';
  onSelectionChange?: LexicalEditorEngineProps['onSelectionChange'];
  onActiveFormatsChange?: LexicalEditorEngineProps['onActiveFormatsChange'];
  onAiEditText?: LexicalEditorEngineProps['onAiEditText'];
  onAiEditApplied?: LexicalEditorEngineProps['onAiEditApplied'];
  isAiLoading: boolean;
  activeModelLabel?: string;
  onOpenModelSettings?: () => void;
  onToast?: LexicalEditorEngineProps['onToast'];
  containerRef: React.RefObject<HTMLDivElement | null>;
  imperativeRef: React.ForwardedRef<LexicalEditorRef>;
}

const LexicalControllerPlugin: React.FC<LexicalInternalPluginProps> = ({
  value,
  onChange,
  editorMode,
  onSelectionChange,
  onActiveFormatsChange,
  onAiEditText,
  onAiEditApplied,
  isAiLoading,
  activeModelLabel,
  onOpenModelSettings,
  onToast,
  containerRef,
  imperativeRef,
}) => {
  const [editor] = useLexicalComposerContext();
  const { language } = useLanguage();
  const tt = getEditorTranslations(language).tiptap;

  const lastEmittedMarkdownRef = useRef<string | null>(null);
  const isInitialHydratedRef = useRef(false);
  const canUndoRef = useRef(false);
  const canRedoRef = useRef(false);
  const isTableActiveRef = useRef(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [isTableActive, setIsTableActive] = useState(false);
  const [bubblePos, setBubblePos] = useState<{ top: number; left: number }>({ top: 0, left: 0 });
  const [selectionRect, setSelectionRect] = useState<{ top: number; bottom: number; left: number; width: number } | undefined>(undefined);
  const [isBubbleVisible, setIsBubbleVisible] = useState(false);
  const [selectedText, setSelectedText] = useState('');
  const [activeMarks, setActiveMarks] = useState<{ bold: boolean; italic: boolean; code: boolean }>({
    bold: false,
    italic: false,
    code: false,
  });
  const [isLocalAiLoading, setIsLocalAiLoading] = useState(false);
  const [reviewState, setReviewState] = useState<{
    originalText: string;
    rewrittenText: string;
    lastPrompt: string;
  } | null>(null);

  // Sync external markdown `value` into Lexical state
  useEffect(() => {
    if (isInitialHydratedRef.current && value === lastEmittedMarkdownRef.current) {
      return;
    }
    isInitialHydratedRef.current = true;
    lastEmittedMarkdownRef.current = value;

    editor.update(() => {
      const root = $getRoot();
      root.clear();
      if (value && value.trim().length > 0) {
        $convertFromMarkdownString(value, LEXICAL_TRANSFORMERS);
      } else {
        root.append($createParagraphNode());
      }
    });
  }, [editor, value]);

  // Track undo/redo availability
  useEffect(() => {
    const unregUndo = editor.registerCommand(
      CAN_UNDO_COMMAND,
      (payload) => {
        canUndoRef.current = payload;
        return false;
      },
      COMMAND_PRIORITY_LOW
    );
    const unregRedo = editor.registerCommand(
      CAN_REDO_COMMAND,
      (payload) => {
        canRedoRef.current = payload;
        return false;
      },
      COMMAND_PRIORITY_LOW
    );
    return () => {
      unregUndo();
      unregRedo();
    };
  }, [editor]);

  const syncFormatsAndSelection = useCallback(() => {
    editor.getEditorState().read(() => {
      const selection = $getSelection();
      if (!$isRangeSelection(selection)) {
        setIsBubbleVisible(false);
        setIsTableActive(false);
        isTableActiveRef.current = false;
        return;
      }

      const anchorNode = selection.anchor.getNode();
      const element =
        anchorNode.getKey() === 'root'
          ? anchorNode
          : $findMatchingParent(anchorNode, (e) => {
              const parent = e.getParent();
              return parent !== null && parent.getKey() === 'root';
            }) || anchorNode.getTopLevelElementOrThrow();

      const inTable = Boolean(
        $findMatchingParent(anchorNode, (n) => $isTableNode(n) || $isTableCellNode(n))
      );
      isTableActiveRef.current = inTable;
      setIsTableActive(inTable);

      const isH1 = $isHeadingNode(element) && element.getTag() === 'h1';
      const isH2 = $isHeadingNode(element) && element.getTag() === 'h2';
      const isH3 = $isHeadingNode(element) && element.getTag() === 'h3';
      const isQuote = $isQuoteNode(element);
      const isCodeBlock = $isCodeNode(element);
      const listNode = $findMatchingParent(anchorNode, (n) => $isListNode(n));
      const listType = listNode && $isListNode(listNode) ? listNode.getListType() : null;

      const bold = selection.hasFormat('bold');
      const italic = selection.hasFormat('italic');
      const strike = selection.hasFormat('strikethrough');
      const code = selection.hasFormat('code');

      let textAlign: 'left' | 'center' | 'right' = 'left';
      let indentLevel = 0;
      if ($isElementNode(element)) {
        const fmt = element.getFormatType();
        if (fmt === 'center' || fmt === 'right') textAlign = fmt;
        indentLevel = element.getIndent();
      }
      if (listNode && $isListNode(listNode)) {
        const listItemNode = $findMatchingParent(anchorNode, (n) => $isListItemNode(n));
        const depthIndent = Math.max(0, $getListDepth(listNode) - 1);
        const itemIndent = listItemNode && $isListItemNode(listItemNode) ? listItemNode.getIndent() : 0;
        indentLevel = Math.max(indentLevel, depthIndent, itemIndent);
      }

      setActiveMarks({ bold, italic, code });
      onActiveFormatsChange?.({
        h1: isH1,
        h2: isH2,
        h3: isH3,
        bold,
        italic,
        strike,
        code,
        bullet: listType === 'bullet',
        number: listType === 'number',
        task: listType === 'check',
        quote: isQuote,
        table: inTable,
        textAlign,
        indentLevel,
        textColor: null,
        textHighlight: null,
        canUndo: canUndoRef.current,
        canRedo: canRedoRef.current,
      });

      const text = selection.getTextContent();
      const trimmed = text.trim();
      if (trimmed.length > 0) {
        const blockType: EditorSelectionBlockType = inTable
          ? 'table'
          : isCodeBlock
          ? 'codeBlock'
          : isH1 || isH2 || isH3
          ? 'heading'
          : 'paragraph';

        setSelectedText(text);
        onSelectionChange?.({ text, blockType });

        // Compute bubble viewport coordinates directly from native Selection rect
        const domSel = window.getSelection();
        if (domSel && domSel.rangeCount > 0) {
          const rect = domSel.getRangeAt(0).getBoundingClientRect();
          if (rect.width > 0 || rect.height > 0) {
            setSelectionRect({
              top: rect.top,
              bottom: rect.bottom,
              left: rect.left,
              width: rect.width,
            });
            setBubblePos({
              top: Math.max(8, rect.top - 46),
              left: Math.max(8, rect.left + rect.width / 2 - 140),
            });
            setIsBubbleVisible(true);
          }
        }
      } else {
        setSelectedText('');
        if (!reviewState) {
          setIsBubbleVisible(false);
        }
        onSelectionChange?.(null);
      }
    });
  }, [editor, onActiveFormatsChange, onSelectionChange, containerRef, reviewState]);

  useEffect(() => {
    const unregSel = editor.registerCommand(
      SELECTION_CHANGE_COMMAND,
      () => {
        syncFormatsAndSelection();
        return false;
      },
      COMMAND_PRIORITY_LOW
    );
    const unregUpdate = editor.registerUpdateListener(() => {
      syncFormatsAndSelection();
    });
    const containerEl = containerRef.current;
    const handleScrollOrResize = () => {
      syncFormatsAndSelection();
    };
    containerEl?.addEventListener('scroll', handleScrollOrResize, { passive: true });
    window.addEventListener('resize', handleScrollOrResize);
    return () => {
      unregSel();
      unregUpdate();
      containerEl?.removeEventListener('scroll', handleScrollOrResize);
      window.removeEventListener('resize', handleScrollOrResize);
    };
  }, [editor, syncFormatsAndSelection, containerRef]);

  const executeCommand = useCallback(
    (formatType: string) => {
      if (formatType === 'undo') {
        editor.dispatchCommand(UNDO_COMMAND, undefined);
        return;
      }
      if (formatType === 'redo') {
        editor.dispatchCommand(REDO_COMMAND, undefined);
        return;
      }
      if (formatType === 'bold') {
        editor.dispatchCommand(FORMAT_TEXT_COMMAND, 'bold');
        return;
      }
      if (formatType === 'italic') {
        editor.dispatchCommand(FORMAT_TEXT_COMMAND, 'italic');
        return;
      }
      if (formatType === 'underline') {
        editor.dispatchCommand(FORMAT_TEXT_COMMAND, 'underline');
        return;
      }
      if (formatType === 'strike' || formatType === 'strikethrough') {
        editor.dispatchCommand(FORMAT_TEXT_COMMAND, 'strikethrough');
        return;
      }
      if (formatType === 'code') {
        editor.dispatchCommand(FORMAT_TEXT_COMMAND, 'code');
        return;
      }
      if (formatType === 'bullet') {
        editor.dispatchCommand(INSERT_UNORDERED_LIST_COMMAND, undefined);
        return;
      }
      if (formatType === 'number') {
        editor.dispatchCommand(INSERT_ORDERED_LIST_COMMAND, undefined);
        return;
      }
      if (formatType === 'task') {
        editor.dispatchCommand(INSERT_CHECK_LIST_COMMAND, undefined);
        return;
      }
      if (formatType === 'rule' || formatType === 'horizontalRule' || formatType === 'hr') {
        editor.dispatchCommand(INSERT_HORIZONTAL_RULE_COMMAND, undefined);
        return;
      }
      if (
        formatType === 'pagebreak' ||
        formatType === 'callout' ||
        formatType === 'collapsible' ||
        formatType === 'equation' ||
        formatType === 'diagram' ||
        formatType === 'diagramBlock' ||
        formatType === 'chart' ||
        formatType === 'chartBlock'
      ) {
        editor.update(() => {
          const sel = $getSelection();
          const newNode =
            formatType === 'pagebreak'
              ? $createPageBreakNode()
              : formatType === 'callout'
              ? $createCalloutNode('info', '')
              : formatType === 'collapsible'
              ? $createCollapsibleNode('상세 내용 보기', '', true)
              : formatType === 'equation'
              ? $createEquationNode('E = mc^2', false)
              : formatType === 'chart' || formatType === 'chartBlock'
              ? $createChartNode()
              : $createDiagramNode();
          const trailing = $createParagraphNode();
          if ($isRangeSelection(sel)) {
            const top = sel.anchor.getNode().getTopLevelElement();
            if (top) {
              top.insertAfter(newNode);
              newNode.insertAfter(trailing);
            } else {
              sel.insertNodes([newNode, trailing]);
            }
          } else {
            $getRoot().append(newNode, trailing);
          }
          trailing.selectStart();
        });
        return;
      }
      if (formatType === 'indent') {
        editor.dispatchCommand(INDENT_CONTENT_COMMAND, undefined);
        return;
      }
      if (formatType === 'outdent') {
        editor.dispatchCommand(OUTDENT_CONTENT_COMMAND, undefined);
        return;
      }
      if (
        formatType === 'alignLeft' ||
        formatType === 'alignCenter' ||
        formatType === 'alignRight' ||
        formatType === 'align-left' ||
        formatType === 'align-center' ||
        formatType === 'align-right' ||
        formatType === 'align-justify'
      ) {
        const alignMap: Record<string, ElementFormatType> = {
          alignLeft: 'left',
          alignCenter: 'center',
          alignRight: 'right',
          'align-left': 'left',
          'align-center': 'center',
          'align-right': 'right',
          'align-justify': 'justify',
        };
        editor.dispatchCommand(FORMAT_ELEMENT_COMMAND, alignMap[formatType] || 'left');
        return;
      }
      if (formatType === 'link') {
        const url = window.prompt('링크 URL을 입력하세요:', 'https://');
        if (url && url.trim()) {
          editor.dispatchCommand(TOGGLE_LINK_COMMAND, url.trim());
        }
        return;
      }
      if (formatType === 'table') {
        editor.dispatchCommand(INSERT_TABLE_COMMAND, { columns: '3', rows: '3', includeHeaders: true });
        return;
      }
      if (formatType.startsWith('textColor:') || formatType.startsWith('text-color:')) {
        const color = formatType.includes('textColor:')
          ? formatType.slice('textColor:'.length)
          : formatType.slice('text-color:'.length);
        editor.update(() => {
          const sel = $getSelection();
          if ($isRangeSelection(sel)) {
            $patchStyleText(sel, { color: color === 'clear' || color === 'inherit' ? null : color });
          }
        });
        return;
      }
      if (formatType.startsWith('textHighlight:') || formatType.startsWith('highlight:')) {
        const color = formatType.includes('textHighlight:')
          ? formatType.slice('textHighlight:'.length)
          : formatType.slice('highlight:'.length);
        editor.update(() => {
          const sel = $getSelection();
          if ($isRangeSelection(sel)) {
            $patchStyleText(sel, { 'background-color': color === 'clear' || color === 'none' ? null : color });
          }
        });
        return;
      }

      editor.update(() => {
        const sel = $getSelection();
        if (!$isRangeSelection(sel)) return;
        if (formatType === 'h1' || formatType === 'h2' || formatType === 'h3') {
          $setBlocksType(sel, () => $createHeadingNode(formatType));
        } else if (formatType === 'paragraph') {
          $setBlocksType(sel, () => $createParagraphNode());
        } else if (formatType === 'quote') {
          $setBlocksType(sel, () => $createQuoteNode());
        } else if (formatType === 'codeblock') {
          $setBlocksType(sel, () => $createCodeNode());
        }
      });
    },
    [editor]
  );

  const handleBubbleApplyFormat = useCallback(
    (action: TextFormatAction) => {
      executeCommand(action);
    },
    [executeCommand]
  );

  const handleBubbleAiEdit = useCallback(
    async (prompt: string): Promise<boolean> => {
      if (!onAiEditText || !selectedText.trim()) return false;
      const originalText = selectedText;
      setIsLocalAiLoading(true);
      try {
        const result = await onAiEditText(prompt, originalText);
        if (typeof result === 'string' && result.trim()) {
          const rewritten = result.trim();
          editor.update(() => {
            const sel = $getSelection();
            if ($isRangeSelection(sel)) {
              sel.insertRawText(rewritten);
            }
          });
          setReviewState({
            originalText,
            rewrittenText: rewritten,
            lastPrompt: prompt,
          });
          onAiEditApplied?.({
            prompt,
            originalText,
            rewrittenText: rewritten,
          });
          return true;
        }
        return Boolean(result);
      } finally {
        setIsLocalAiLoading(false);
      }
    },
    [editor, onAiEditText, onAiEditApplied, selectedText]
  );

  const handleAcceptReview = useCallback(() => {
    setReviewState(null);
    setIsBubbleVisible(false);
  }, []);

  const handleRevertReview = useCallback(() => {
    editor.dispatchCommand(UNDO_COMMAND, undefined);
    setReviewState(null);
    setIsBubbleVisible(false);
  }, [editor]);

  const handleRegenerateReview = useCallback(async () => {
    if (!reviewState || !onAiEditText) return false;
    editor.dispatchCommand(UNDO_COMMAND, undefined);
    setIsLocalAiLoading(true);
    try {
      const result = await onAiEditText(reviewState.lastPrompt, reviewState.originalText);
      if (typeof result === 'string' && result.trim()) {
        const rewritten = result.trim();
        editor.update(() => {
          const sel = $getSelection();
          if ($isRangeSelection(sel)) {
            sel.insertRawText(rewritten);
          }
        });
        setReviewState({
          ...reviewState,
          rewrittenText: rewritten,
        });
        return true;
      }
      return false;
    } finally {
      setIsLocalAiLoading(false);
    }
  }, [editor, onAiEditText, reviewState]);

  const handleImageInputChange = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file || !isSupportedImageFile(file)) return;
      try {
        const processed = await processImageOrSvgFile(file);
        editor.update(() => {
          const imgNode = $createImageNode({
            src: processed.src,
            alt: processed.alt || file.name,
            width: processed.defaultWidth || '75%',
            align: 'center',
            wrap: 'block',
          });
          const trailing = $createParagraphNode();
          const sel = $getSelection();
          if ($isRangeSelection(sel)) {
            const top = sel.anchor.getNode().getTopLevelElement();
            if (top) {
              top.insertAfter(imgNode);
              imgNode.insertAfter(trailing);
            } else {
              sel.insertNodes([imgNode, trailing]);
            }
          } else {
            $getRoot().append(imgNode, trailing);
          }
          trailing.selectStart();
        });
        onToast?.('이미지가 문서에 삽입되었습니다.', 'success');
      } catch (err: any) {
        onToast?.(err?.message || '이미지 삽입에 실패했습니다.', 'warn');
      }
    },
    [editor, onToast]
  );

  useImperativeHandle(
    imperativeRef,
    () => ({
      executeCommand,
      getEditor: () => editor,
      insertTable: (rows = 3, cols = 3) => {
        editor.dispatchCommand(INSERT_TABLE_COMMAND, {
          rows: String(rows),
          columns: String(cols),
          includeHeaders: true,
        });
      },
      insertFormattedMarkdown: (markdownText: string) => {
        const clean = markdownText.trim();
        editor.update(() => {
          const root = $getRoot();
          const currentMd = $convertToMarkdownString(LEXICAL_TRANSFORMERS);
          const nextMd = currentMd.trim() ? `${currentMd}\n\n${clean}` : clean;
          root.clear();
          $convertFromMarkdownString(nextMd, LEXICAL_TRANSFORMERS);
        });
        let latest = '';
        editor.getEditorState().read(() => {
          latest = $convertToMarkdownString(LEXICAL_TRANSFORMERS);
        });
        lastEmittedMarkdownRef.current = latest;
        onChange(latest);
        return latest;
      },
      openImagePicker: () => {
        fileInputRef.current?.click();
      },
      undo: () => editor.dispatchCommand(UNDO_COMMAND, undefined),
      redo: () => editor.dispatchCommand(REDO_COMMAND, undefined),
      canUndo: () => canUndoRef.current,
      canRedo: () => canRedoRef.current,
      isTableActive: () => isTableActiveRef.current,
      addRowAfter: () => {
        editor.update(() => {
          $insertTableRowAtSelection(true);
        });
      },
      addColumnAfter: () => {
        editor.update(() => {
          $insertTableColumnAtSelection(true);
        });
      },
      deleteRow: () => {
        editor.update(() => {
          $deleteTableRowAtSelection();
        });
      },
      deleteColumn: () => {
        editor.update(() => {
          $deleteTableColumnAtSelection();
        });
      },
      deleteTable: () => {
        editor.update(() => {
          const sel = $getSelection();
          if ($isRangeSelection(sel)) {
            const tableNode = $getTableNodeFromLexicalNodeOrThrow(sel.anchor.getNode());
            tableNode.remove();
          }
        });
      },
      focus: () => {
        editor.focus();
      },
    }),
    [editor, executeCommand, onChange]
  );

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept={ACCEPTED_IMAGE_INPUT_ACCEPT}
        className="hidden"
        onChange={handleImageInputChange}
      />

      <OnChangePlugin
        ignoreSelectionChange
        onChange={(editorState) => {
          editorState.read(() => {
            const md = $convertToMarkdownString(LEXICAL_TRANSFORMERS);
            if (md !== lastEmittedMarkdownRef.current) {
              lastEmittedMarkdownRef.current = md;
              onChange(md);
            }
          });
        }}
      />

      {/* Floating Inline AI Bubble Menu (fixed viewport portal directly above selection) */}
      {!isTableActive && isBubbleVisible && (selectedText.trim().length > 0 || Boolean(reviewState)) && onAiEditText && (
        <TextFloatingBubbleMenu
          position={bubblePos}
          fixedPosition={true}
          selectionRect={selectionRect}
          selectedText={selectedText}
          onApplyFormat={handleBubbleApplyFormat}
          onClose={() => {
            setIsBubbleVisible(false);
            setReviewState(null);
          }}
          onAiEditText={handleBubbleAiEdit}
          onToast={onToast}
          isAiLoading={isAiLoading || isLocalAiLoading}
          activeModelLabel={activeModelLabel}
          onOpenModelSettings={onOpenModelSettings}
          activeMarks={activeMarks}
          reviewState={reviewState}
          onAcceptReview={handleAcceptReview}
          onRegenerateReview={handleRegenerateReview}
          onRevertReview={handleRevertReview}
        />
      )}
    </>
  );
};

export const LexicalEditorEngine = memo(
  forwardRef<LexicalEditorRef, LexicalEditorEngineProps>(
    (
      {
        value,
        onChange,
        editorMode = 'memo',
        onFocus,
        onSelectionChange,
        onActiveFormatsChange,
        onAiEditText,
        onAiEditApplied,
        isAiLoading = false,
        activeModelLabel,
        onOpenModelSettings,
        onToast,
        placeholder,
        className = '',
        fontSize,
        fontFamily,
        lineHeight,
        canvasWidth = 'standard',
        paperLayout,
        showOutline = false,
        onCloseOutline,
        showMinimap = false,
        typewriterScroll = false,
        isFindReplaceOpen = false,
        onOpenFindReplace,
        onCloseFindReplace,
        showLineNumbers = true,
        showIndentGuides = true,
        showStickyScroll = true,
        quickJumpMode = null,
        onOpenQuickJump,
        onCloseQuickJump,
        onLocationChange,
      },
      ref
    ) => {
      const containerRef = useRef<HTMLDivElement>(null);
      const [anchorElem, setAnchorElem] = useState<HTMLDivElement | null>(null);
      const [innerCanvasElem, setInnerCanvasElem] = useState<HTMLDivElement | null>(null);
      const [showScrollTop, setShowScrollTop] = useState(false);
      const [lineMetrics, setLineMetrics] = useState<EditorLineMetric[]>([]);
      const [locationInfo, setLocationInfo] = useState<EditorLocationInfo>({
        currentLine: 1,
        totalLines: 1,
        currentPage: 1,
        totalPages: 1,
      });
      const [flashLineNumber, setFlashLineNumber] = useState<number | null>(null);
      const flashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
      const { language } = useLanguage();
      const tt = getEditorTranslations(language).tiptap;

      const handleFlashLine = useCallback((lineNumber: number) => {
        setFlashLineNumber(lineNumber);
        if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
        flashTimerRef.current = setTimeout(() => {
          setFlashLineNumber(null);
          flashTimerRef.current = null;
        }, 1100);
      }, []);

      useEffect(() => {
        return () => {
          if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
        };
      }, []);

      const handleLocationUpdate = useCallback(
        (info: EditorLocationInfo) => {
          setLocationInfo(info);
          onLocationChange?.(info);
        },
        [onLocationChange]
      );

      useEffect(() => {
        if (!anchorElem) return;
        const onScroll = () => setShowScrollTop(anchorElem.scrollTop > 360);
        anchorElem.addEventListener('scroll', onScroll, { passive: true });
        return () => anchorElem.removeEventListener('scroll', onScroll);
      }, [anchorElem]);

      const setContainerNode = useCallback((node: HTMLDivElement | null) => {
        (containerRef as React.MutableRefObject<HTMLDivElement | null>).current = node;
        setAnchorElem(node);
      }, []);

      const initialConfig = {
        namespace: editorMode === 'vibe-canvas' ? 'AIPodiumVibeCanvas' : 'AIPodiumMemoEditor',
        theme: LEXICAL_THEME,
        nodes: LEXICAL_NODES,
        onError: (err: Error) => {
          console.error('[LexicalEditorEngine] Error:', err);
        },
      };

      const isPaperView = paperLayout?.viewMode === 'paper';
      const paperDimsMm = paperLayout ? getEffectivePaperDimensionsMm(paperLayout) : null;
      const paperWidthPx = paperDimsMm ? mmToPx(paperDimsMm.widthMm) : 794;
      const paperHeightPx = paperDimsMm ? mmToPx(paperDimsMm.heightMm) : 1123;
      const paperMarginPx = paperDimsMm ? mmToPx(paperDimsMm.marginMm) : 76;
      const zoomScale = (paperLayout?.zoom ?? 100) / 100;
      const isLightPaper = isPaperView && paperLayout?.paperTone === 'light';
      const paperSpecLabel = paperLayout
        ? `${getPaperSizeSpec(paperLayout.paperSize).label} · ${
            paperLayout.orientation === 'landscape' ? '가로' : '세로'
          } · ${Math.round(paperDimsMm!.widthMm)}×${Math.round(paperDimsMm!.heightMm)}mm`
        : '';

      const maxWidthClass =
        canvasWidth === 'full'
          ? 'max-w-none'
          : canvasWidth === 'wide'
          ? 'max-w-5xl'
          : 'max-w-3xl';

      const paperSheetStyle: React.CSSProperties = isPaperView
        ? {
            width: `${paperWidthPx}px`,
            minHeight: `${paperHeightPx}px`,
            padding: `${paperMarginPx}px`,
            fontSize: fontSize ? `${fontSize}px` : undefined,
            fontFamily: fontFamily || undefined,
            lineHeight: lineHeight || undefined,
            backgroundImage: isLightPaper
              ? `repeating-linear-gradient(to bottom, transparent 0, transparent ${paperHeightPx - 1}px, rgba(15, 23, 42, 0.14) ${paperHeightPx - 1}px, rgba(15, 23, 42, 0.14) ${paperHeightPx}px)`
              : `repeating-linear-gradient(to bottom, transparent 0, transparent ${paperHeightPx - 1}px, rgba(255, 255, 255, 0.09) ${paperHeightPx - 1}px, rgba(255, 255, 255, 0.09) ${paperHeightPx}px)`,
            ...(isLightPaper
              ? ({
                  '--bg-editor': '#FFFFFF',
                  '--bg-surface': '#F6F8FA',
                  '--bg-main': '#F0F3F6',
                  '--text-main': '#1F2328',
                  '--text-secondary': '#424A53',
                  '--text-muted': '#59636E',
                  '--text-tertiary': '#636C76',
                  '--border-color': '#D1D9E0',
                  '--border-hairline': '#D8DEE4',
                  backgroundColor: '#FFFFFF',
                  color: '#1F2328',
                } as React.CSSProperties)
              : ({
                  backgroundColor: '#13161F',
                } as React.CSSProperties)),
          }
        : {
            fontSize: fontSize ? `${fontSize}px` : undefined,
            fontFamily: fontFamily || undefined,
            lineHeight: lineHeight || undefined,
          };

      return (
        <LexicalComposer initialConfig={initialConfig}>
          <div className={`relative flex-1 min-h-0 h-full flex flex-row overflow-hidden ${className}`}>
            <DocumentOutlinePlugin
              isOpen={showOutline}
              scrollContainer={anchorElem}
              onClose={onCloseOutline}
            />
            <div
              ref={setContainerNode}
              data-editor-surface-mode={isPaperView ? 'paper' : 'continuous'}
              className={`relative flex-1 min-w-0 min-h-0 h-full overflow-auto custom-scrollbar ${
                isPaperView ? 'bg-[var(--bg-main)] py-8 px-6' : 'bg-[var(--bg-editor)]'
              } text-[var(--text-main)]`}
              onFocus={onFocus}
            >
            <StickyScrollPlugin
              enabled={showStickyScroll}
              scrollContainer={anchorElem}
              anchorElem={innerCanvasElem}
              showLineNumbers={showLineNumbers}
              lineMetrics={lineMetrics}
            />
            <div
              style={
                zoomScale !== 1
                  ? {
                      transform: `scale(${zoomScale})`,
                      transformOrigin: 'top center',
                      marginBottom: isPaperView ? `${Math.round(paperHeightPx * Math.max(0, zoomScale - 1))}px` : undefined,
                    }
                  : undefined
              }
            >
              {isPaperView && paperDimsMm && (
                <PaperRuler
                  widthMm={paperDimsMm.widthMm}
                  marginMm={paperDimsMm.marginMm}
                  isLightPaper={isLightPaper}
                />
              )}
              <div
                ref={setInnerCanvasElem}
                data-lexical-paper-sheet={isPaperView ? paperLayout?.paperSize : undefined}
                className={
                  isPaperView
                    ? `relative mx-auto rounded-sm border transition-colors ${
                        isLightPaper
                          ? 'border-black/15 shadow-[0_18px_48px_-14px_rgba(0,0,0,0.55)]'
                          : 'border-white/[0.1] shadow-[0_20px_50px_-14px_rgba(0,0,0,0.8)]'
                      }`
                    : `relative mx-auto w-full ${maxWidthClass} ${
                        showLineNumbers ? 'pl-12 sm:pl-14 pr-6 sm:pr-10 py-8' : 'px-6 sm:px-10 py-8'
                      } min-h-full`
                }
                style={paperSheetStyle}
              >
                {isPaperView && (
                  <div
                    contentEditable={false}
                    className="pointer-events-none select-none absolute -top-6 right-0 text-[10px] font-mono text-[var(--text-tertiary)] print:hidden"
                  >
                    {paperSpecLabel}
                  </div>
                )}
              <RichTextPlugin
                contentEditable={
                  <ContentEditable
                    id="lexical-editor-canvas"
                    aria-label={editorMode === 'vibe-canvas' ? '바이브 캔버스' : '대화 에디터'}
                    className="relative z-[3] min-h-[65vh] outline-none select-text cursor-text focus:outline-none"
                  />
                }
                placeholder={
                  <div
                    className={`pointer-events-none select-none absolute top-8 ${
                      showLineNumbers && !isPaperView ? 'left-12 sm:left-14' : 'left-6 sm:left-10'
                    } text-sm text-[var(--text-tertiary)]`}
                  >
                    {placeholder ||
                      (editorMode === 'vibe-canvas'
                        ? "문서를 작성하거나 '/'를 눌러 콜아웃·수식·표·블록을 추가하세요..."
                        : tt.placeholder)}
                  </div>
                }
                ErrorBoundary={LexicalErrorBoundary}
              />

              <HistoryPlugin />
              <ListPlugin />
              <CheckListPlugin />
              <LinkPlugin />
              <ListIndentPlugin />
              <TabIndentationPlugin />
              <HorizontalRulePlugin />
              <MarkdownShortcutPlugin transformers={LEXICAL_TRANSFORMERS} />
              <ObjectClipboardPlugin onToast={onToast} />
              <PageNavigationPlugin
                scrollContainer={anchorElem}
                typewriterScroll={typewriterScroll}
              />
              <FindReplacePlugin
                isOpen={isFindReplaceOpen}
                onOpen={() => onOpenFindReplace?.()}
                onClose={() => onCloseFindReplace?.()}
              />
              <LineGutterPlugin
                showLineNumbers={showLineNumbers}
                anchorElem={innerCanvasElem}
                scrollContainer={anchorElem}
                isPaperView={isPaperView}
                isLightPaper={isLightPaper}
                paperHeightPx={paperHeightPx}
                flashLineNumber={flashLineNumber}
                onLocationChange={handleLocationUpdate}
                onMetricsChange={setLineMetrics}
              />
              <IndentGuidesPlugin
                enabled={showIndentGuides}
                anchorElem={innerCanvasElem}
                isLightPaper={isLightPaper}
              />
              <QuickJumpPlugin
                isOpen={quickJumpMode !== null}
                initialMode={quickJumpMode || 'line'}
                onOpen={(m) => onOpenQuickJump?.(m)}
                onClose={() => onCloseQuickJump?.()}
                scrollContainer={anchorElem}
                anchorElem={innerCanvasElem}
                paperHeightPx={paperHeightPx}
                lineMetrics={lineMetrics}
                locationInfo={locationInfo}
                onFlashLine={handleFlashLine}
                onToast={onToast}
              />
              <SlashCommandPlugin
                editorMode={editorMode}
                onOpenImagePicker={() => {
                  const input = containerRef.current?.querySelector('input[type="file"]') as HTMLInputElement | null;
                  input?.click();
                }}
              />
              <CodeBlockHeaderPlugin anchorElem={innerCanvasElem} />
              {editorMode === 'vibe-canvas' && <TablePlugin hasCellMerge={true} hasCellBackgroundColor={true} />}
              {editorMode === 'vibe-canvas' && (
                <TableActionPlugin enabled={true} anchorElem={anchorElem} />
              )}
              {editorMode === 'vibe-canvas' && (
                <DraggableBlockPlugin anchorElem={innerCanvasElem} enabled={true} />
              )}

              <LexicalControllerPlugin
                value={value}
                onChange={onChange}
                editorMode={editorMode}
                onSelectionChange={onSelectionChange}
                onActiveFormatsChange={onActiveFormatsChange}
                onAiEditText={onAiEditText}
                onAiEditApplied={onAiEditApplied}
                isAiLoading={isAiLoading}
                activeModelLabel={activeModelLabel}
                onOpenModelSettings={onOpenModelSettings}
                onToast={onToast}
                containerRef={containerRef}
                imperativeRef={ref}
              />
              </div>
            </div>
            </div>
            {showScrollTop && (
              <button
                id="lexical-scroll-to-top-btn"
                type="button"
                onClick={() => anchorElem?.scrollTo({ top: 0, behavior: 'smooth' })}
                className={`absolute bottom-4 ${showMinimap ? 'right-28' : 'right-5'} z-30 w-8 h-8 rounded-full bg-[var(--bg-elevated)]/95 border border-white/[0.12] text-[var(--text-secondary)] hover:text-[var(--accent-primary)] hover:border-[var(--accent-primary)]/40 shadow-lg flex items-center justify-center transition cursor-pointer print:hidden`}
                title="문서 맨 위로 이동"
                aria-label="문서 맨 위로 이동"
              >
                <ArrowUp className="w-4 h-4" />
              </button>
            )}
            <DocumentMinimapPlugin isOpen={showMinimap} scrollContainer={anchorElem} />
          </div>
        </LexicalComposer>
      );
    }
  )
);

LexicalEditorEngine.displayName = 'LexicalEditorEngine';
export { EMPTY_FORMATS };
