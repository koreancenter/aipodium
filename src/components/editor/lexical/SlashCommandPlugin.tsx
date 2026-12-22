import React, { useMemo, useState, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  $getSelection,
  $isRangeSelection,
  $createParagraphNode,
  type TextNode,
} from 'lexical';
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import {
  LexicalTypeaheadMenuPlugin,
  MenuOption,
  useBasicTypeaheadTriggerMatch,
} from '@lexical/react/LexicalTypeaheadMenuPlugin';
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
} from 'lucide-react';
import { $createCalloutNode } from './nodes/CalloutNode';
import { $createCollapsibleNode } from './nodes/CollapsibleNode';
import { $createEquationNode } from './nodes/EquationNode';
import { $createPageBreakNode } from './nodes/PageBreakNode';
import { $createDiagramNode } from './nodes/DiagramNode';

export class SlashCommandOption extends MenuOption {
  id: string;
  label: string;
  hint: string;
  keywords: string[];
  icon: React.ReactElement;
  onSelect: () => void;

  constructor(
    id: string,
    label: string,
    hint: string,
    keywords: string[],
    icon: React.ReactElement,
    onSelect: () => void
  ) {
    super(id);
    this.id = id;
    this.label = label;
    this.hint = hint;
    this.keywords = keywords;
    this.icon = icon;
    this.onSelect = onSelect;
  }
}

export interface SlashCommandPluginProps {
  editorMode: 'memo' | 'vibe-canvas';
  onRequestAiDraft?: () => void;
  onOpenImagePicker?: () => void;
}

export const SlashCommandPlugin: React.FC<SlashCommandPluginProps> = ({
  editorMode,
  onRequestAiDraft,
  onOpenImagePicker,
}) => {
  const [editor] = useLexicalComposerContext();
  const [queryString, setQueryString] = useState<string | null>(null);

  const checkForTriggerMatch = useBasicTypeaheadTriggerMatch('/', {
    minLength: 0,
  });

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

  const baseOptions = useMemo<SlashCommandOption[]>(() => {
    const items: SlashCommandOption[] = [
      new SlashCommandOption(
        'ai-draft',
        'AI 초안 작성',
        'AI',
        ['ai', '초안', '작성', 'draft'],
        <Bot className="w-3.5 h-3.5 text-[var(--accent-primary)]" />,
        () => {
          if (onRequestAiDraft) {
            onRequestAiDraft();
          } else if (typeof window !== 'undefined') {
            window.dispatchEvent(
              new CustomEvent('editor:request-ai-draft', {
                detail: { createdAt: Date.now(), mode: editorMode === 'vibe-canvas' ? 'vibe-canvas' : 'wysiwyg' },
              })
            );
          }
        }
      ),
      new SlashCommandOption(
        'h1',
        '제목 1',
        '#',
        ['h1', '제목', '대제목', 'heading'],
        <Heading1 className="w-3.5 h-3.5 text-sky-400" />,
        () => {
          editor.update(() => {
            const sel = $getSelection();
            if ($isRangeSelection(sel)) $setBlocksType(sel, () => $createHeadingNode('h1'));
          });
        }
      ),
      new SlashCommandOption(
        'h2',
        '제목 2',
        '##',
        ['h2', '제목', '중제목', 'heading'],
        <Heading2 className="w-3.5 h-3.5 text-sky-400" />,
        () => {
          editor.update(() => {
            const sel = $getSelection();
            if ($isRangeSelection(sel)) $setBlocksType(sel, () => $createHeadingNode('h2'));
          });
        }
      ),
      new SlashCommandOption(
        'h3',
        '제목 3',
        '###',
        ['h3', '제목', '소제목', 'heading'],
        <Heading3 className="w-3.5 h-3.5 text-sky-400" />,
        () => {
          editor.update(() => {
            const sel = $getSelection();
            if ($isRangeSelection(sel)) $setBlocksType(sel, () => $createHeadingNode('h3'));
          });
        }
      ),
      new SlashCommandOption(
        'bullet',
        '글머리 기호 목록',
        '-',
        ['list', 'bullet', '목록', '글머리'],
        <List className="w-3.5 h-3.5 text-[var(--text-secondary)]" />,
        () => editor.dispatchCommand(INSERT_UNORDERED_LIST_COMMAND, undefined)
      ),
      new SlashCommandOption(
        'number',
        '번호 매기기 목록',
        '1.',
        ['number', 'ordered', '번호', '목록'],
        <ListOrdered className="w-3.5 h-3.5 text-[var(--text-secondary)]" />,
        () => editor.dispatchCommand(INSERT_ORDERED_LIST_COMMAND, undefined)
      ),
      new SlashCommandOption(
        'task',
        '체크리스트',
        '[]',
        ['task', 'todo', '체크', '할일'],
        <CheckSquare className="w-3.5 h-3.5 text-emerald-400" />,
        () => editor.dispatchCommand(INSERT_CHECK_LIST_COMMAND, undefined)
      ),
      new SlashCommandOption(
        'quote',
        '인용구',
        '>',
        ['quote', '인용', 'blockquote'],
        <Quote className="w-3.5 h-3.5 text-[var(--text-muted)]" />,
        () => {
          editor.update(() => {
            const sel = $getSelection();
            if ($isRangeSelection(sel)) $setBlocksType(sel, () => $createQuoteNode());
          });
        }
      ),
      new SlashCommandOption(
        'codeblock',
        '코드 블록',
        '```',
        ['code', '코드', 'snippet'],
        <Code className="w-3.5 h-3.5 text-amber-400" />,
        () => {
          editor.update(() => {
            const sel = $getSelection();
            if ($isRangeSelection(sel)) $setBlocksType(sel, () => $createCodeNode('typescript'));
          });
        }
      ),
    ];

    if (editorMode === 'vibe-canvas') {
      items.push(
        new SlashCommandOption(
          'table',
          '표 삽입',
          '3×3',
          ['table', '표', 'grid'],
          <TableIcon className="w-3.5 h-3.5 text-sky-400" />,
          () =>
            editor.dispatchCommand(INSERT_TABLE_COMMAND, {
              columns: '3',
              rows: '3',
              includeHeaders: true,
            })
        ),
        new SlashCommandOption(
          'callout',
          '콜아웃 박스',
          '!',
          ['callout', 'note', 'tip', '알림', '콜아웃', '강조'],
          <Info className="w-3.5 h-3.5 text-sky-400" />,
          () => insertBlockNode(() => $createCalloutNode('info', ''))
        ),
        new SlashCommandOption(
          'collapsible',
          '접기 / 펼치기',
          '▸',
          ['toggle', 'collapsible', 'details', '접기', '펼치기', '아코디언'],
          <ChevronRightSquare className="w-3.5 h-3.5 text-emerald-400" />,
          () => insertBlockNode(() => $createCollapsibleNode('상세 내용 보기', '', true))
        ),
        new SlashCommandOption(
          'equation',
          '수식 블록',
          '∑',
          ['math', 'equation', 'katex', 'latex', '수식', '공식'],
          <Sigma className="w-3.5 h-3.5 text-rose-400" />,
          () => insertBlockNode(() => $createEquationNode('E = mc^2', false))
        ),
        new SlashCommandOption(
          'rule',
          '구분선',
          '---',
          ['hr', 'divider', 'rule', '구분선'],
          <Minus className="w-3.5 h-3.5 text-[var(--text-muted)]" />,
          () => editor.dispatchCommand(INSERT_HORIZONTAL_RULE_COMMAND, undefined)
        ),
        new SlashCommandOption(
          'pagebreak',
          '페이지 나누기',
          '⤓',
          ['page', 'break', '페이지', '나누기', '인쇄'],
          <Scissors className="w-3.5 h-3.5 text-[var(--accent-primary)]" />,
          () => insertBlockNode(() => $createPageBreakNode())
        ),
        new SlashCommandOption(
          'diagram',
          '도형 캔버스',
          '◇',
          ['diagram', 'shape', '도형', '다이어그램', '캔버스'],
          <Shapes className="w-3.5 h-3.5 text-sky-400" />,
          () => insertBlockNode(() => $createDiagramNode())
        ),
        new SlashCommandOption(
          'image',
          '이미지 삽입',
          'IMG',
          ['image', 'img', 'photo', '이미지', '사진', '그림'],
          <ImagePlus className="w-3.5 h-3.5 text-emerald-400" />,
          () => onOpenImagePicker?.()
        )
      );
    }

    return items;
  }, [editor, editorMode, insertBlockNode, onRequestAiDraft, onOpenImagePicker]);

  const filteredOptions = useMemo(() => {
    if (!queryString) return baseOptions;
    const q = queryString.trim().toLowerCase();
    return baseOptions.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        opt.id.toLowerCase().includes(q) ||
        opt.keywords.some((kw) => kw.toLowerCase().includes(q))
    );
  }, [baseOptions, queryString]);

  const onSelectOption = useCallback(
    (
      selectedOption: SlashCommandOption,
      nodeToRemove: TextNode | null,
      closeMenu: () => void
    ) => {
      editor.update(() => {
        if (nodeToRemove) {
          nodeToRemove.remove();
        }
      });
      selectedOption.onSelect();
      closeMenu();
    },
    [editor]
  );

  return (
    <LexicalTypeaheadMenuPlugin<SlashCommandOption>
      onQueryChange={setQueryString}
      onSelectOption={onSelectOption}
      triggerFn={checkForTriggerMatch}
      options={filteredOptions}
      menuRenderFn={(
        anchorElementRef,
        { selectedIndex, selectOptionAndCleanUp, setHighlightedIndex }
      ) => {
        if (!anchorElementRef.current || filteredOptions.length === 0) {
          return null;
        }
        return createPortal(
          <div
            id="lexical-slash-command-menu"
            className="z-[var(--z-floating-menu,90)] w-[240px] max-h-[300px] overflow-y-auto custom-scrollbar bg-[var(--bg-elevated)]/95 backdrop-blur-xl border border-white/[0.08] rounded-xl shadow-[0_20px_40px_-15px_rgba(0,0,0,0.85)] p-1.5 select-none"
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
                  key={option.key}
                  ref={option.setRefElement}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onMouseEnter={() => setHighlightedIndex(idx)}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    selectOptionAndCleanUp(option);
                  }}
                  className={`w-full h-8 px-2.5 rounded-lg flex items-center justify-between text-xs transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-white/[0.08] text-[var(--text-main)] font-medium'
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
          anchorElementRef.current
        );
      }}
    />
  );
};
