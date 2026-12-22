import React, { useEffect, useState, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  $getSelection,
  $isRangeSelection,
  SELECTION_CHANGE_COMMAND,
  COMMAND_PRIORITY_LOW,
} from 'lexical';
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import {
  $isTableSelection,
  $isTableCellNode,
  $isTableNode,
  $getTableNodeFromLexicalNodeOrThrow,
  $insertTableRowAtSelection,
  $insertTableColumnAtSelection,
  $deleteTableRowAtSelection,
  $deleteTableColumnAtSelection,
  $mergeCells,
  $unmergeCell,
  $setTableRowIsHeader,
  $setTableColumnIsHeader,
  $getTableRowIndexFromTableCellNode,
  $getTableColumnIndexFromTableCellNode,
  TableCellNode,
} from '@lexical/table';
import { $findMatchingParent } from '@lexical/utils';
import {
  ArrowDownToLine,
  ArrowRightToLine,
  Combine,
  Split,
  PaintBucket,
  Rows3,
  Columns3,
  Trash2,
  Minimize2,
  MoveHorizontal,
  Maximize2,
  MinusSquare,
  ListMinus,
} from 'lucide-react';

export const TABLE_CELL_BG_SWATCHES = [
  { id: 'none', label: '배경 없음', value: null },
  { id: 'slate', label: '슬레이트', value: 'rgba(148, 163, 184, 0.14)' },
  { id: 'indigo', label: '인디고', value: 'rgba(99, 102, 241, 0.18)' },
  { id: 'sky', label: '스카이', value: 'rgba(56, 189, 248, 0.16)' },
  { id: 'emerald', label: '에메랄드', value: 'rgba(52, 211, 153, 0.16)' },
  { id: 'amber', label: '앰버', value: 'rgba(251, 191, 36, 0.16)' },
  { id: 'rose', label: '로즈', value: 'rgba(251, 113, 133, 0.16)' },
] as const;

export const TABLE_COL_WIDTH_PRESETS = [
  { id: 'compact', label: '좁게', width: 100 },
  { id: 'medium', label: '보통', width: 180 },
  { id: 'wide', label: '넓게', width: 280 },
] as const;

export interface TableActionPluginProps {
  enabled: boolean;
  anchorElem?: HTMLElement | null;
}

export const TableActionPlugin: React.FC<TableActionPluginProps> = ({ enabled, anchorElem }) => {
  const [editor] = useLexicalComposerContext();
  const [tablePos, setTablePos] = useState<{ top: number; left: number } | null>(null);
  const [canMerge, setCanMerge] = useState(false);
  const [canUnmerge, setCanUnmerge] = useState(false);
  const [showBgPicker, setShowBgPicker] = useState(false);

  const syncTableState = useCallback(() => {
    if (!enabled) {
      setTablePos(null);
      return;
    }

    editor.getEditorState().read(() => {
      const selection = $getSelection();
      let activeTableKey: string | null = null;
      let mergeable = false;
      let unmergeable = false;

      if ($isTableSelection(selection)) {
        const nodes = selection.getNodes().filter($isTableCellNode);
        if (nodes.length > 0) {
          const tableNode = $findMatchingParent(nodes[0], $isTableNode);
          activeTableKey = tableNode ? tableNode.getKey() : null;
          mergeable = nodes.length > 1;
          unmergeable = nodes.some((c) => c.getColSpan() > 1 || c.getRowSpan() > 1);
        }
      } else if ($isRangeSelection(selection)) {
        const anchor = selection.anchor.getNode();
        const cell = $isTableCellNode(anchor)
          ? anchor
          : ($findMatchingParent(anchor, $isTableCellNode) as TableCellNode | null);
        if (cell) {
          const tableNode = $findMatchingParent(cell, $isTableNode);
          activeTableKey = tableNode ? tableNode.getKey() : null;
          unmergeable = cell.getColSpan() > 1 || cell.getRowSpan() > 1;
        }
      }

      if (!activeTableKey) {
        setTablePos(null);
        setCanMerge(false);
        setCanUnmerge(false);
        setShowBgPicker(false);
        return;
      }

      setCanMerge(mergeable);
      setCanUnmerge(unmergeable);

      const tableDom = editor.getElementByKey(activeTableKey);
      if (tableDom) {
        const tableRect = tableDom.getBoundingClientRect();
        if (anchorElem) {
          const anchorRect = anchorElem.getBoundingClientRect();
          if (tableRect.bottom < anchorRect.top || tableRect.top > anchorRect.bottom) {
            setTablePos(null);
            return;
          }
        }
        const toolbarHeight = 36;
        const toolbarEstWidth = 388;

        let top = tableRect.top - toolbarHeight - 8;
        if (top < 56) {
          top = Math.min(window.innerHeight - toolbarHeight - 12, tableRect.bottom + 8);
        }
        const rawLeft = tableRect.left + (tableRect.width - toolbarEstWidth) / 2;
        const maxLeft = Math.max(12, window.innerWidth - toolbarEstWidth - 12);
        const left = Math.max(12, Math.min(maxLeft, rawLeft));
        setTablePos({ top, left });
      } else {
        setTablePos(null);
      }
    });
  }, [anchorElem, editor, enabled]);

  useEffect(() => {
    const unregSel = editor.registerCommand(
      SELECTION_CHANGE_COMMAND,
      () => {
        syncTableState();
        return false;
      },
      COMMAND_PRIORITY_LOW
    );
    const unregUpdate = editor.registerUpdateListener(() => {
      syncTableState();
    });
    const handleScroll = () => syncTableState();
    anchorElem?.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', handleScroll);
    return () => {
      unregSel();
      unregUpdate();
      anchorElem?.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleScroll);
    };
  }, [anchorElem, editor, syncTableState]);

  const handleMergeCells = useCallback(() => {
    editor.update(() => {
      const selection = $getSelection();
      if ($isTableSelection(selection)) {
        const cells = selection.getNodes().filter($isTableCellNode);
        if (cells.length > 1) {
          $mergeCells(cells);
        }
      }
    });
  }, [editor]);

  const handleUnmergeCell = useCallback(() => {
    editor.update(() => {
      $unmergeCell();
    });
  }, [editor]);

  const handleSetCellBackground = useCallback(
    (bgColor: string | null) => {
      editor.update(() => {
        const selection = $getSelection();
        if ($isTableSelection(selection)) {
          const cells = selection.getNodes().filter($isTableCellNode);
          cells.forEach((c) => c.setBackgroundColor(bgColor));
        } else if ($isRangeSelection(selection)) {
          const anchor = selection.anchor.getNode();
          const cell = $isTableCellNode(anchor)
            ? anchor
            : ($findMatchingParent(anchor, $isTableCellNode) as TableCellNode | null);
          if (cell) cell.setBackgroundColor(bgColor);
        }
      });
      setShowBgPicker(false);
    },
    [editor]
  );

  const handleSetColumnWidth = useCallback(
    (widthPx: number) => {
      editor.update(() => {
        const selection = $getSelection();
        if ($isRangeSelection(selection)) {
          const anchor = selection.anchor.getNode();
          const cell = $isTableCellNode(anchor)
            ? anchor
            : ($findMatchingParent(anchor, $isTableCellNode) as TableCellNode | null);
          if (cell) cell.setWidth(widthPx);
        } else if ($isTableSelection(selection)) {
          const cells = selection.getNodes().filter($isTableCellNode);
          cells.forEach((c) => c.setWidth(widthPx));
        }
      });
    },
    [editor]
  );

  const handleToggleHeaderRow = useCallback(() => {
    editor.update(() => {
      const selection = $getSelection();
      if (!$isRangeSelection(selection) && !$isTableSelection(selection)) return;
      const anchor = selection.anchor.getNode();
      const cell = $isTableCellNode(anchor)
        ? anchor
        : ($findMatchingParent(anchor, $isTableCellNode) as TableCellNode | null);
      if (!cell) return;
      const tableNode = $getTableNodeFromLexicalNodeOrThrow(cell);
      const rowIndex = $getTableRowIndexFromTableCellNode(cell);
      const isCurrentlyHeader = cell.hasHeaderState(1);
      $setTableRowIsHeader(tableNode, rowIndex, !isCurrentlyHeader);
    });
  }, [editor]);

  const handleToggleHeaderCol = useCallback(() => {
    editor.update(() => {
      const selection = $getSelection();
      if (!$isRangeSelection(selection) && !$isTableSelection(selection)) return;
      const anchor = selection.anchor.getNode();
      const cell = $isTableCellNode(anchor)
        ? anchor
        : ($findMatchingParent(anchor, $isTableCellNode) as TableCellNode | null);
      if (!cell) return;
      const tableNode = $getTableNodeFromLexicalNodeOrThrow(cell);
      const colIndex = $getTableColumnIndexFromTableCellNode(cell);
      const isCurrentlyHeader = cell.hasHeaderState(2);
      $setTableColumnIsHeader(tableNode, colIndex, !isCurrentlyHeader);
    });
  }, [editor]);

  const handleDeleteTable = useCallback(() => {
    editor.update(() => {
      const selection = $getSelection();
      if ($isRangeSelection(selection) || $isTableSelection(selection)) {
        const tableNode = $findMatchingParent(selection.anchor.getNode(), $isTableNode);
        if (tableNode) {
          tableNode.remove();
        } else {
          try {
            $getTableNodeFromLexicalNodeOrThrow(selection.anchor.getNode()).remove();
          } catch {}
        }
      }
    });
  }, [editor]);

  if (!enabled || !tablePos || typeof document === 'undefined') return null;

  const btnCls =
    'w-7 h-7 rounded-lg flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-main)] hover:bg-white/[0.07] disabled:opacity-35 transition cursor-pointer shrink-0';

  return createPortal(
    <div
      id="lexical-word-table-toolbar"
      style={{
        position: 'fixed',
        top: `${tablePos.top}px`,
        left: `${tablePos.left}px`,
        zIndex: 9990,
      }}
      onMouseDown={(e) => e.preventDefault()}
      className="flex items-center gap-0.5 p-1 rounded-xl bg-[var(--bg-elevated)]/95 backdrop-blur-xl border border-white/[0.1] shadow-[0_14px_32px_-8px_rgba(0,0,0,0.85)] select-none print:hidden"
    >
      {/* Row & Column Insert / Delete (Icon-Only) */}
      <button
        type="button"
        onClick={() => editor.update(() => $insertTableRowAtSelection(true))}
        className={btnCls}
        title="아래에 행 추가"
        aria-label="아래에 행 추가"
      >
        <ArrowDownToLine className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        onClick={() => editor.update(() => $insertTableColumnAtSelection(true))}
        className={btnCls}
        title="오른쪽에 열 추가"
        aria-label="오른쪽에 열 추가"
      >
        <ArrowRightToLine className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        onClick={() => editor.update(() => $deleteTableRowAtSelection())}
        className="w-7 h-7 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-rose-400 hover:bg-rose-500/10 transition cursor-pointer shrink-0"
        title="현재 행 삭제"
        aria-label="현재 행 삭제"
      >
        <ListMinus className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        onClick={() => editor.update(() => $deleteTableColumnAtSelection())}
        className="w-7 h-7 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-rose-400 hover:bg-rose-500/10 transition cursor-pointer shrink-0"
        title="현재 열 삭제"
        aria-label="현재 열 삭제"
      >
        <MinusSquare className="w-3.5 h-3.5" />
      </button>

      <div className="w-px h-4 bg-white/[0.08] mx-0.5" />

      {/* Merge / Unmerge */}
      <button
        type="button"
        onClick={handleMergeCells}
        disabled={!canMerge}
        className={btnCls}
        title="선택한 셀 병합"
        aria-label="선택한 셀 병합"
      >
        <Combine className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        onClick={handleUnmergeCell}
        disabled={!canUnmerge}
        className={btnCls}
        title="병합된 셀 분할"
        aria-label="병합된 셀 분할"
      >
        <Split className="w-3.5 h-3.5" />
      </button>

      <div className="w-px h-4 bg-white/[0.08] mx-0.5" />

      {/* Header Row / Column */}
      <button
        type="button"
        onClick={handleToggleHeaderRow}
        className={btnCls}
        title="제목 행 전환"
        aria-label="제목 행 전환"
      >
        <Rows3 className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        onClick={handleToggleHeaderCol}
        className={btnCls}
        title="제목 열 전환"
        aria-label="제목 열 전환"
      >
        <Columns3 className="w-3.5 h-3.5" />
      </button>

      <div className="w-px h-4 bg-white/[0.08] mx-0.5" />

      {/* Column Width Presets (Icon-Only) */}
      <button
        type="button"
        onClick={() => handleSetColumnWidth(TABLE_COL_WIDTH_PRESETS[0].width)}
        className={btnCls}
        title="열 너비 좁게"
        aria-label="열 너비 좁게"
      >
        <Minimize2 className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        onClick={() => handleSetColumnWidth(TABLE_COL_WIDTH_PRESETS[1].width)}
        className={btnCls}
        title="열 너비 보통"
        aria-label="열 너비 보통"
      >
        <MoveHorizontal className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        onClick={() => handleSetColumnWidth(TABLE_COL_WIDTH_PRESETS[2].width)}
        className={btnCls}
        title="열 너비 넓게"
        aria-label="열 너비 넓게"
      >
        <Maximize2 className="w-3.5 h-3.5" />
      </button>

      <div className="w-px h-4 bg-white/[0.08] mx-0.5" />

      {/* Cell Background Picker */}
      <div className="relative">
        <button
          type="button"
          onClick={() => setShowBgPicker((v) => !v)}
          className={`w-7 h-7 rounded-lg flex items-center justify-center transition cursor-pointer shrink-0 ${
            showBgPicker
              ? 'bg-white/[0.1] text-[var(--accent-primary)]'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-main)] hover:bg-white/[0.07]'
          }`}
          title="셀 배경색"
          aria-label="셀 배경색"
        >
          <PaintBucket className="w-3.5 h-3.5" />
        </button>

        {showBgPicker && (
          <div className="absolute right-0 top-9 z-40 flex items-center gap-1.5 p-2 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-color)] shadow-xl">
            {TABLE_CELL_BG_SWATCHES.map((sw) => (
              <button
                key={sw.id}
                type="button"
                onClick={() => handleSetCellBackground(sw.value)}
                className="w-5 h-5 rounded border border-white/[0.18] hover:scale-110 transition cursor-pointer flex items-center justify-center"
                style={{ backgroundColor: sw.value || 'transparent' }}
                title={sw.label}
                aria-label={sw.label}
              >
                {!sw.value && <span className="w-3 h-[1.5px] bg-[var(--text-tertiary)] -rotate-45 block" />}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="w-px h-4 bg-white/[0.08] mx-0.5" />

      {/* Delete Entire Table */}
      <button
        type="button"
        onClick={handleDeleteTable}
        className="w-7 h-7 rounded-lg flex items-center justify-center text-rose-400 hover:bg-rose-500/15 transition cursor-pointer shrink-0"
        title="표 전체 삭제"
        aria-label="표 전체 삭제"
      >
        <Trash2 className="w-3.5 h-3.5" />
      </button>
    </div>,
    document.body
  );
};
