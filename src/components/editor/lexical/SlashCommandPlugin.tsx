import React, { useMemo, useState, useCallback, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  $getSelection,
  $isRangeSelection,
  $isTextNode,
  $createParagraphNode,
  KEY_ARROW_DOWN_COMMAND,
  KEY_ARROW_UP_COMMAND,
  KEY_ENTER_COMMAND,
  KEY_ESCAPE_COMMAND,
  COMMAND_PRIORITY_CRITICAL,
  type TextNode,
} from 'lexical';
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { $createHeadingNode, $createQuoteNode } from '@lexical/rich-text';
import {
  INSERT_UNORDERED_LIST_COMMAND,
  INSERT_ORDERED_LIST_COMMAND,
  INSERT_CHECK_LIST_COMMAND,
} from '@lexical/list';
import { $createCodeNode } from '@lexical/code';
import { INSERT_TABLE_COMMAND } from '@lexical/table';
import { INSERT_HORIZONTAL_RULE_COMMAND } from '@lexical/react/LexicalHorizontalRuleNode';
import { $setBlocksType } from '@lexical/selection';
import {
  Bot,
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
  Info,
  ChevronRightSquare,
  Sigma,
  Scissors,
  Shapes,
  ImagePlus,
  BarChart3,
} from 'lucide-react';
import { $createCalloutNode } from './nodes/CalloutNode';
import { $createCollapsibleNode } from './nodes/CollapsibleNode';
import { $createEquationNode } from './nodes/EquationNode';
import { $createPageBreakNode } from './nodes/PageBreakNode';
import { $createDiagramNode } from './nodes/DiagramNode';
import { $createChartNode } from './nodes/ChartNode';

export interface SlashCommandItem {
  id: string;
  label: string;
  hint: string;
  keywords: string[];
  icon: React.ReactElement;
  onSelect: () => void;
}

export interface SlashCommandPluginProps {
  editorMode: 'memo' | 'vibe-canvas';
  onRequestAiDraft?: () => void;
  onOpenImagePicker?: () => void;
}

interface SlashMenuState {
  query: string;
  top: number;
  left: number;
  matchLength: number;
}

export const SlashCommandPlugin: React.FC<SlashCommandPluginProps> = ({
  editorMode,
  onRequestAiDraft,
  onOpenImagePicker,
}) => {
  const [editor] = useLexicalComposerContext();
  const [menuState, setMenuState] = useState<SlashMenuState | null>(null);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const prevQueryRef = useRef<string | null>(null);
  const selectedIndexRef = useRef(0);
  selectedIndexRef.current = selectedIndex;

  const insertBlockNode = useCallback(
    (createNode: () => any) => {
      editor.update(() => {
        const selection = $getSelection();
        if ($isRangeSelection(selection)) {
          const anchorNode = selection.anchor.getNode();
          const topBlock = anchorNode.getTopLevelElement();
          const newNode = createNode();
          const trailingParagraph = $createParagraphNode();
          if (topBlock) {
            topBlock.insertAfter(newNode);
            newNode.insertAfter(trailingParagraph);
            if (!topBlock.getTextContent().trim()) {
              topBlock.remove();
            }
          } else {
            selection.insertNodes([newNode, trailingParagraph]);
          }
          trailingParagraph.selectStart();
        }
      });
    },
    [editor]
  );

  const baseOptions = useMemo<SlashCommandItem[]>(() => {
    const items: SlashCommandItem[] = [
      {
        id: 'ai-draft',
        label: 'AI 초안 작성',
        hint: 'AI',
        keywords: ['ai', '초안', '작성', 'draft'],
        icon: <Bot className="w-3.5 h-3.5 text-[var(--accent-primary)]" />,
        onSelect: () => {
          if (onRequestAiDraft) {
            onRequestAiDraft();
          } else if (typeof window !== 'undefined') {
            window.dispatchEvent(
              new CustomEvent('editor:request-ai-draft', {
                detail: {
                  createdAt: Date.now(),
                  mode: editorMode === 'vibe-canvas' ? 'vibe-canvas' : 'wysiwyg',
                },
              })
            );
          }
        },
      },
      {
        id: 'h1',
        label: '제목 1',
        hint: '#',
        keywords: ['h1', '제목', '대제목', 'heading'],
        icon: <Heading1 className="w-3.5 h-3.5 text-sky-400" />,
        onSelect: () => {
          editor.update(() => {
            const sel = $getSelection();
            if ($isRangeSelection(sel)) $setBlocksType(sel, () => $createHeadingNode('h1'));
          });
        },
      },
      {
        id: 'h2',
        label: '제목 2',
        hint: '##',
        keywords: ['h2', '제목', '중제목', 'heading'],
        icon: <Heading2 className="w-3.5 h-3.5 text-sky-400" />,
        onSelect: () => {
          editor.update(() => {
            const sel = $getSelection();
            if ($isRangeSelection(sel)) $setBlocksType(sel, () => $createHeadingNode('h2'));
          });
        },
      },
      {
        id: 'h3',
        label: '제목 3',
        hint: '###',
        keywords: ['h3', '제목', '소제목', 'heading'],
        icon: <Heading3 className="w-3.5 h-3.5 text-sky-400" />,
        onSelect: () => {
          editor.update(() => {
            const sel = $getSelection();
            if ($isRangeSelection(sel)) $setBlocksType(sel, () => $createHeadingNode('h3'));
          });
        },
      },
      {
        id: 'bullet',
        label: '글머리 기호 목록',
        hint: '-',
        keywords: ['list', 'bullet', '목록', '글머리'],
        icon: <List className="w-3.5 h-3.5 text-[var(--text-secondary)]" />,
        onSelect: () => editor.dispatchCommand(INSERT_UNORDERED_LIST_COMMAND, undefined),
      },
      {
        id: 'number',
        label: '번호 매기기 목록',
        hint: '1.',
        keywords: ['number', 'ordered', '번호', '목록'],
        icon: <ListOrdered className="w-3.5 h-3.5 text-[var(--text-secondary)]" />,
        onSelect: () => editor.dispatchCommand(INSERT_ORDERED_LIST_COMMAND, undefined),
      },
      {
        id: 'task',
        label: '체크리스트',
        hint: '[]',
        keywords: ['task', 'todo', '체크', '할일'],
        icon: <CheckSquare className="w-3.5 h-3.5 text-emerald-400" />,
        onSelect: () => editor.dispatchCommand(INSERT_CHECK_LIST_COMMAND, undefined),
      },
      {
        id: 'quote',
        label: '인용구',
        hint: '>',
        keywords: ['quote', '인용', 'blockquote'],
        icon: <Quote className="w-3.5 h-3.5 text-[var(--text-muted)]" />,
        onSelect: () => {
          editor.update(() => {
            const sel = $getSelection();
            if ($isRangeSelection(sel)) $setBlocksType(sel, () => $createQuoteNode());
          });
        },
      },
      {
        id: 'codeblock',
        label: '코드 블록',
        hint: '```',
        keywords: ['code', '코드', 'snippet'],
        icon: <Code className="w-3.5 h-3.5 text-amber-400" />,
        onSelect: () => {
          editor.update(() => {
            const sel = $getSelection();
            if ($isRangeSelection(sel)) $setBlocksType(sel, () => $createCodeNode('typescript'));
          });
        },
      },
    ];

    if (editorMode === 'vibe-canvas') {
      items.push(
        {
          id: 'table',
          label: '표 삽입',
          hint: '3×3',
          keywords: ['table', '표', 'grid'],
          icon: <TableIcon className="w-3.5 h-3.5 text-sky-400" />,
          onSelect: () =>
            editor.dispatchCommand(INSERT_TABLE_COMMAND, {
              columns: '3',
              rows: '3',
              includeHeaders: true,
            }),
        },
        {
          id: 'chart',
          label: '차트 삽입',
          hint: 'Chart',
          keywords: ['chart', 'graph', 'bar', 'line', 'pie', '차트', '그래프', '통계'],
          icon: <BarChart3 className="w-3.5 h-3.5 text-indigo-400" />,
          onSelect: () => insertBlockNode(() => $createChartNode()),
        },
        {
          id: 'callout',
          label: '콜아웃 박스',
          hint: '!',
          keywords: ['callout', 'note', 'tip', '알림', '콜아웃', '강조'],
          icon: <Info className="w-3.5 h-3.5 text-sky-400" />,
          onSelect: () => insertBlockNode(() => $createCalloutNode('info', '')),
        },
        {
          id: 'collapsible',
          label: '접기 / 펼치기',
          hint: '▸',
          keywords: ['toggle', 'collapsible', 'details', '접기', '펼치기', '아코디언'],
          icon: <ChevronRightSquare className="w-3.5 h-3.5 text-emerald-400" />,
          onSelect: () => insertBlockNode(() => $createCollapsibleNode('상세 내용 보기', '', true)),
        },
        {
          id: 'equation',
          label: '수식 블록',
          hint: '∑',
          keywords: ['math', 'equation', 'katex', 'latex', '수식', '공식'],
          icon: <Sigma className="w-3.5 h-3.5 text-rose-400" />,
          onSelect: () => insertBlockNode(() => $createEquationNode('E = mc^2', false)),
        },
        {
          id: 'rule',
          label: '구분선',
          hint: '---',
          keywords: ['hr', 'divider', 'rule', '구분선'],
          icon: <Minus className="w-3.5 h-3.5 text-[var(--text-muted)]" />,
          onSelect: () => editor.dispatchCommand(INSERT_HORIZONTAL_RULE_COMMAND, undefined),
        },
        {
          id: 'pagebreak',
          label: '페이지 나누기',
          hint: '⤓',
          keywords: ['page', 'break', '페이지', '나누기', '인쇄'],
          icon: <Scissors className="w-3.5 h-3.5 text-[var(--accent-primary)]" />,
          onSelect: () => insertBlockNode(() => $createPageBreakNode()),
        },
        {
          id: 'diagram',
          label: '도형 캔버스',
          hint: '◇',
          keywords: ['diagram', 'shape', '도형', '다이어그램', '캔버스'],
          icon: <Shapes className="w-3.5 h-3.5 text-sky-400" />,
          onSelect: () => insertBlockNode(() => $createDiagramNode()),
        },
        {
          id: 'image',
          label: '이미지 삽입',
          hint: 'IMG',
          keywords: ['image', 'img', 'photo', '이미지', '사진', '그림'],
          icon: <ImagePlus className="w-3.5 h-3.5 text-emerald-400" />,
          onSelect: () => onOpenImagePicker?.(),
        }
      );
    }

    return items;
  }, [editor, editorMode, insertBlockNode, onRequestAiDraft, onOpenImagePicker]);

  const filteredOptions = useMemo(() => {
    if (!menuState || !menuState.query) return baseOptions;
    const q = menuState.query.trim().toLowerCase();
    return baseOptions.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        opt.id.toLowerCase().includes(q) ||
        opt.keywords.some((kw) => kw.toLowerCase().includes(q))
    );
  }, [baseOptions, menuState]);

  const filteredRef = useRef<SlashCommandItem[]>(filteredOptions);
  filteredRef.current = filteredOptions;

  const menuStateRef = useRef<SlashMenuState | null>(menuState);
  menuStateRef.current = menuState;

  const executeOption = useCallback(
    (option: SlashCommandItem) => {
      const currentMenu = menuStateRef.current;
      const charsToRemove = currentMenu ? currentMenu.matchLength : 1;
      editor.update(() => {
        const selection = $getSelection();
        if ($isRangeSelection(selection) && selection.isCollapsed()) {
          const anchorNode = selection.anchor.getNode();
          if ($isTextNode(anchorNode)) {
            const offset = selection.anchor.offset;
            const start = Math.max(0, offset - charsToRemove);
            const text = anchorNode.getTextContent();
            const nextText = text.slice(0, start) + text.slice(offset);
            (anchorNode as TextNode).setTextContent(nextText);
            anchorNode.select(start, start);
          }
        }
      });
      setMenuState(null);
      setSelectedIndex(0);
      option.onSelect();
    },
    [editor]
  );

  // Detect "/" trigger directly from Lexical editor state updates
  useEffect(() => {
    return editor.registerUpdateListener(({ editorState }) => {
      editorState.read(() => {
        const selection = $getSelection();
        if (!$isRangeSelection(selection) || !selection.isCollapsed()) {
          setMenuState(null);
          return;
        }

        const anchorNode = selection.anchor.getNode();
        if (!$isTextNode(anchorNode)) {
          setMenuState(null);
          return;
        }

        const textBeforeCaret = anchorNode.getTextContent().slice(0, selection.anchor.offset);
        const match = textBeforeCaret.match(/(?:^|\s)\/([^\s/]*)$/);
        if (!match) {
          setMenuState(null);
          return;
        }

        const query = match[1] || '';
        const matchLength = query.length + 1; // "/" + query

        // Compute viewport position from native Selection caret rect (with block DOM fallback)
        let top = 120;
        let left = 120;
        const domSel = window.getSelection();
        if (domSel && domSel.rangeCount > 0) {
          const rect = domSel.getRangeAt(0).getBoundingClientRect();
          if (rect.width > 0 || rect.height > 0) {
            top = rect.bottom + 6;
            left = rect.left;
          } else {
            const domEl = editor.getElementByKey(anchorNode.getTopLevelElement()?.getKey() || anchorNode.getKey());
            if (domEl) {
              const blockRect = domEl.getBoundingClientRect();
              top = blockRect.bottom + 4;
              left = blockRect.left;
            }
          }
        }

        const menuHeight = 300;
        const menuWidth = 248;
        if (top + menuHeight > window.innerHeight - 12) {
          top = Math.max(12, top - menuHeight - 28);
        }
        left = Math.max(12, Math.min(window.innerWidth - menuWidth - 12, left));

        setMenuState({ query, top, left, matchLength });
        if (prevQueryRef.current !== query) {
          prevQueryRef.current = query;
          setSelectedIndex(0);
        }
      });
    });
  }, [editor]);

  // Keep keyboard-highlighted item scrolled into view
  useEffect(() => {
    if (!menuState) {
      prevQueryRef.current = null;
      return;
    }
    const activeEl = itemRefs.current[selectedIndex];
    if (activeEl && typeof activeEl.scrollIntoView === 'function') {
      activeEl.scrollIntoView({ block: 'nearest' });
    }
  }, [selectedIndex, menuState]);

  // Critical-priority keyboard navigation when Slash menu is open
  useEffect(() => {
    const unregDown = editor.registerCommand(
      KEY_ARROW_DOWN_COMMAND,
      (e) => {
        if (!menuStateRef.current || filteredRef.current.length === 0) return false;
        e.preventDefault();
        e.stopPropagation();
        setSelectedIndex((prev) => (prev + 1) % filteredRef.current.length);
        return true;
      },
      COMMAND_PRIORITY_CRITICAL
    );
    const unregUp = editor.registerCommand(
      KEY_ARROW_UP_COMMAND,
      (e) => {
        if (!menuStateRef.current || filteredRef.current.length === 0) return false;
        e.preventDefault();
        e.stopPropagation();
        setSelectedIndex((prev) => (prev - 1 + filteredRef.current.length) % filteredRef.current.length);
        return true;
      },
      COMMAND_PRIORITY_CRITICAL
    );
    const unregEnter = editor.registerCommand(
      KEY_ENTER_COMMAND,
      (e) => {
        if (!menuStateRef.current || filteredRef.current.length === 0) return false;
        if (e && (e as any).isComposing) return false;
        e?.preventDefault();
        e?.stopPropagation();
        const item = filteredRef.current[selectedIndexRef.current] || filteredRef.current[0];
        if (item) executeOption(item);
        return true;
      },
      COMMAND_PRIORITY_CRITICAL
    );
    const unregEsc = editor.registerCommand(
      KEY_ESCAPE_COMMAND,
      (e) => {
        if (!menuStateRef.current) return false;
        e.preventDefault();
        e.stopPropagation();
        setMenuState(null);
        return true;
      },
      COMMAND_PRIORITY_CRITICAL
    );

    return () => {
      unregDown();
      unregUp();
      unregEnter();
      unregEsc();
    };
  }, [editor, executeOption]);

  // Close when clicking outside
  useEffect(() => {
    if (!menuState) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuState(null);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [menuState]);

  if (!menuState || filteredOptions.length === 0 || typeof document === 'undefined') {
    return null;
  }

  return createPortal(
    <div
      ref={menuRef}
      id="lexical-slash-command-menu"
      style={{
        position: 'fixed',
        top: `${menuState.top}px`,
        left: `${menuState.left}px`,
        zIndex: 9999,
      }}
      className="w-[248px] max-h-[300px] overflow-y-auto custom-scrollbar bg-[var(--bg-elevated)]/95 backdrop-blur-xl border border-white/[0.1] rounded-xl shadow-[0_20px_40px_-15px_rgba(0,0,0,0.85)] p-1.5 select-none"
      role="listbox"
      aria-label="블록 명령어 팔레트"
    >
      <div className="px-2 py-1 text-[10px] font-medium text-[var(--text-tertiary)] flex items-center justify-between">
        <span>블록 삽입</span>
        <span className="font-mono">↑↓ · ↵</span>
      </div>
      {filteredOptions.map((option, idx) => {
        const isSelected = selectedIndex === idx;
        return (
          <button
            key={option.id}
            ref={(el) => {
              itemRefs.current[idx] = el;
            }}
            type="button"
            role="option"
            aria-selected={isSelected}
            onMouseEnter={() => setSelectedIndex(idx)}
            onMouseDown={(e) => {
              e.preventDefault();
              executeOption(option);
            }}
            className={`w-full h-8 px-2.5 rounded-lg flex items-center justify-between text-xs transition-colors cursor-pointer ${
              isSelected
                ? 'bg-[var(--accent-primary)]/20 text-[var(--text-main)] font-medium ring-1 ring-inset ring-[var(--accent-primary)]/40'
                : 'text-[var(--text-secondary)] hover:bg-white/[0.04] hover:text-[var(--text-main)]'
            }`}
          >
            <span className="flex items-center gap-2 min-w-0">
              <span className="shrink-0">{option.icon}</span>
              <span className="truncate">{option.label}</span>
            </span>
            <span className="text-[10px] font-mono text-[var(--text-tertiary)] shrink-0 ml-2">
              {option.hint}
            </span>
          </button>
        );
      })}
    </div>,
    document.body
  );
};
