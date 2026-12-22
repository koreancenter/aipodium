import React, { useEffect, useState, useCallback } from 'react';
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
  Plus,
  Trash2,
  Combine,
  Split,
  PaintBucket,
  Rows3,
  Columns3,
  MoveHorizontal,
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
}

export const TableActionPlugin: React.FC<TableActionPluginProps> = ({ enabled }) => {
  const [editor] = useLexicalComposerContext();
  const [isTableActive, setIsTableActive] = useState(false);
  const [canMerge, setCanMerge] = useState(false);
  const [canUnmerge, setCanUnmerge] = useState(false);
  const [showBgPicker, setShowBgPicker] = useState(false);

  const syncTableState = useCallback(() => {
    if (!enabled) {
      setIsTableActive(false);
      return;
    }

    editor.getEditorState().read(() => {
      const selection = $getSelection();
      if ($isTableSelection(selection)) {
        const nodes = selection.getNodes().filter($isTableCellNode);
        setIsTableActive(nodes.length > 0);
        setCanMerge(nodes.length > 1);
        setCanUnmerge(
          nodes.some((c) => c.getColSpan() > 1 || c.getRowSpan() > 1)
        );
        return;
      }

      if ($isRangeSelection(selection)) {
        const anchor = selection.anchor.getNode();
        const cell = $isTableCellNode(anchor)
          ? anchor
          : ($findMatchingParent(anchor, $isTableCellNode) as TableCellNode | null);
        if (cell) {
          setIsTableActive(true);
          setCanMerge(false);
          setCanUnmerge(cell.getColSpan() > 1 || cell.getRowSpan() > 1);
          return;
        }
      }

      setIsTableActive(false);
      setCanMerge(false);
      setCanUnmerge(false);
      setShowBgPicker(false);
    });
  }, [editor, enabled]);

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
    return () => {
      unregSel();
      unregUpdate();
    };
  }, [editor, syncTableState]);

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

  if (!enabled || !isTableActive) return null;

  return (
    <div
      id="lexical-word-table-toolbar"
      onMouseDown={(e) => e.preventDefault()}
      className="sticky top-2 z-30 mx-auto mb-3 w-fit max-w-full flex flex-wrap items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--bg-elevated)]/95 backdrop-blur-xl border border-white/[0.1] shadow-[0_12px_28px_-8px_rgba(0,0,0,0.85)] text-[11px] select-none print:hidden"
    >
      {/* Row & Column Add/Delete */}
      <button
        type="button"
        onClick={() => editor.update(() => $insertTableRowAtSelection(true))}
        className="h-6 px-1.5 rounded flex items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--text-main)] hover:bg-white/[0.06] transition cursor-pointer"
        title="아래에 행 추가"
      >
        <Plus className="w-3 h-3" />
        <span>행 추가</span>
      </button>
      <button
        type="button"
        onClick={() => editor.update(() => $insertTableColumnAtSelection(true))}
        className="h-6 px-1.5 rounded flex items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--text-main)] hover:bg-white/[0.06] transition cursor-pointer"
        title="오른쪽에 열 추가"
      >
        <Plus className="w-3 h-3" />
        <span>열 추가</span>
      </button>
      <button
        type="button"
        onClick={() => editor.update(() => $deleteTableRowAtSelection())}
        className="h-6 px-1.5 rounded flex items-center gap-1 text-[var(--text-muted)] hover:text-rose-400 hover:bg-rose-500/10 transition cursor-pointer"
        title="현재 행 삭제"
      >
        <Trash2 className="w-3 h-3" />
        <span>행 삭제</span>
      </button>
      <button
        type="button"
        onClick={() => editor.update(() => $deleteTableColumnAtSelection())}
        className="h-6 px-1.5 rounded flex items-center gap-1 text-[var(--text-muted)] hover:text-rose-400 hover:bg-rose-500/10 transition cursor-pointer"
        title="현재 열 삭제"
      >
        <Trash2 className="w-3 h-3" />
        <span>열 삭제</span>
      </button>

      <div className="w-px h-3.5 bg-white/[0.08] mx-0.5" />

      {/* Merge / Unmerge Cells */}
      <button
        type="button"
        onClick={handleMergeCells}
        disabled={!canMerge}
        className="h-6 px-1.5 rounded flex items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--text-main)] hover:bg-white/[0.06] disabled:opacity-35 transition cursor-pointer"
        title="선택한 셀 병합"
      >
        <Combine className="w-3 h-3" />
        <span>셀 병합</span>
      </button>
      <button
        type="button"
        onClick={handleUnmergeCell}
        disabled={!canUnmerge}
        className="h-6 px-1.5 rounded flex items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--text-main)] hover:bg-white/[0.06] disabled:opacity-35 transition cursor-pointer"
        title="병합된 셀 분할"
      >
        <Split className="w-3 h-3" />
        <span>셀 분할</span>
      </button>

      <div className="w-px h-3.5 bg-white/[0.08] mx-0.5" />

      {/* Header Row / Column Toggles */}
      <button
        type="button"
        onClick={handleToggleHeaderRow}
        className="h-6 px-1.5 rounded flex items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--text-main)] hover:bg-white/[0.06] transition cursor-pointer"
        title="제목 행 전환"
      >
        <Rows3 className="w-3 h-3" />
        <span>제목 행</span>
      </button>
      <button
        type="button"
        onClick={handleToggleHeaderCol}
        className="h-6 px-1.5 rounded flex items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--text-main)] hover:bg-white/[0.06] transition cursor-pointer"
        title="제목 열 전환"
      >
        <Columns3 className="w-3 h-3" />
        <span>제목 열</span>
      </button>

      <div className="w-px h-3.5 bg-white/[0.08] mx-0.5" />

      {/* Column Width Presets */}
      <div className="flex items-center gap-0.5">
        <MoveHorizontal className="w-3 h-3 text-[var(--text-tertiary)] mr-0.5" />
        {TABLE_COL_WIDTH_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            onClick={() => handleSetColumnWidth(preset.width)}
            className="h-6 px-1.5 rounded text-[10px] text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.06] transition cursor-pointer"
            title={`열 너비 ${preset.label}`}
          >
            {preset.label}
          </button>
        ))}
      </div>

      <div className="w-px h-3.5 bg-white/[0.08] mx-0.5" />

      {/* Cell Background Color Picker */}
      <div className="relative">
        <button
          type="button"
          onClick={() => setShowBgPicker((v) => !v)}
          className={`h-6 px-1.5 rounded flex items-center gap-1 transition cursor-pointer ${
            showBgPicker
              ? 'bg-white/[0.1] text-[var(--accent-primary)]'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-main)] hover:bg-white/[0.06]'
          }`}
          title="셀 배경색"
        >
          <PaintBucket className="w-3 h-3" />
          <span>셀 배경</span>
        </button>

        {showBgPicker && (
          <div className="absolute right-0 top-8 z-40 flex items-center gap-1.5 p-2 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-color)] shadow-xl">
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

      <div className="w-px h-3.5 bg-white/[0.08] mx-0.5" />

      {/* Delete Entire Table */}
      <button
        type="button"
        onClick={handleDeleteTable}
        className="h-6 px-1.5 rounded flex items-center gap-1 text-rose-400 hover:bg-rose-500/15 transition cursor-pointer"
        title="표 전체 삭제"
      >
        <Trash2 className="w-3 h-3" />
        <span>표 삭제</span>
      </button>
    </div>
  );
};
