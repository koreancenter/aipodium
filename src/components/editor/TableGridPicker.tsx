import React, { useState, useEffect, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';
import { Table, Plus, X } from 'lucide-react';

interface TableGridPickerProps {
  onInsertTable: (rows: number, cols: number) => void;
  onClose: () => void;
  anchorRef?: React.RefObject<HTMLElement | null>;
}

const MAX_GRID_ROWS = 8;
const MAX_GRID_COLS = 8;

export const TableGridPicker: React.FC<TableGridPickerProps> = ({
  onInsertTable,
  onClose,
  anchorRef,
}) => {
  const [hoverRows, setHoverRows] = useState(3);
  const [hoverCols, setHoverCols] = useState(3);
  const [customRows, setCustomRows] = useState(4);
  const [customCols, setCustomCols] = useState(4);

  const presets = [
    { name: '기본표', size: '3 × 3', rows: 3, cols: 3 },
    { name: '비교표', size: '2 × 2', rows: 2, cols: 2 },
    { name: '데이터표', size: '4 × 4', rows: 4, cols: 4 },
    { name: '계획/일정', size: '5 × 3', rows: 5, cols: 3 },
  ];

  // Compute position relative to trigger button
  const getCoords = () => {
    if (anchorRef?.current && typeof window !== 'undefined') {
      const rect = anchorRef.current.getBoundingClientRect();
      const popoverWidth = 288; // w-72 = 288px
      let left = rect.left;
      if (left + popoverWidth > window.innerWidth - 12) {
        left = Math.max(12, window.innerWidth - popoverWidth - 12);
      }
      return {
        top: rect.bottom + 6,
        left: Math.max(12, left),
      };
    }
    return { top: 60, left: 100 };
  };

  const [coords, setCoords] = useState(getCoords);

  useLayoutEffect(() => {
    const updatePosition = () => {
      setCoords(getCoords());
    };
    updatePosition();
    const handleScroll = (e: Event) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.closest?.('#table-grid-picker-popover') || target.id === 'table-grid-picker-popover')) {
        return;
      }
      updatePosition();
    };
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', handleScroll, true);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', handleScroll, true);
    };
  }, [anchorRef]);

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  if (typeof document === 'undefined') return null;

  const content = (
    <div
      className="fixed inset-0 z-[var(--z-floating-menu)] pointer-events-auto"
      onWheel={(e) => e.stopPropagation()}
    >
      {/* Invisible backdrop to capture outside clicks and close popover */}
      <div
        className="fixed inset-0 bg-black/25 backdrop-blur-[1px] cursor-default transition-opacity"
        onClick={onClose}
        onMouseDown={(e) => {
          e.stopPropagation();
        }}
        onWheel={(e) => {
          e.preventDefault();
          e.stopPropagation();
        }}
      />

      {/* Popover */}
      <div
        id="table-grid-picker-popover"
        style={{
          position: 'fixed',
          top: `${coords.top}px`,
          left: `${coords.left}px`,
        }}
        className="w-72 bg-[var(--bg-elevated)]/95 backdrop-blur-xl border border-white/[0.08] rounded-xl shadow-[0_20px_40px_-15px_rgba(0,0,0,0.85)] z-[var(--z-floating-menu)] p-3 text-[var(--text-main)] text-xs animate-in fade-in zoom-in-95 duration-100 season-shell"
        onMouseDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        onWheel={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-2 mb-2 border-b border-white/[0.07]">
          <div className="flex items-center gap-1.5 font-medium text-[var(--text-main)] whitespace-nowrap">
            <Table className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
            <span>표 삽입</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="whitespace-nowrap font-mono text-[0.6875rem] text-[var(--accent-primary)] font-medium">
              {hoverCols}열 × {hoverRows}행
            </span>
            <button
              type="button"
              onClick={onClose}
              className="text-[var(--text-muted)] hover:text-[var(--text-main)] p-0.5 rounded-md hover:bg-white/[0.06] transition cursor-pointer"
              title="닫기"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Interactive Hover Grid */}
        <div className="flex flex-col items-center justify-center p-2.5 bg-[var(--bg-surface)] border border-[var(--border-structural)] rounded-lg mb-2.5">
          <div className="grid grid-cols-8 gap-1 select-none">
            {Array.from({ length: MAX_GRID_ROWS }).map((_, rIdx) => {
              const r = rIdx + 1;
              return (
                <div key={`row-${r}`} className="contents">
                  {Array.from({ length: MAX_GRID_COLS }).map((_, cIdx) => {
                    const c = cIdx + 1;
                    const isHighlighted = r <= hoverRows && c <= hoverCols;
                    return (
                      <button
                        key={`cell-${r}-${c}`}
                        type="button"
                        onMouseEnter={() => {
                          setHoverRows(r);
                          setHoverCols(c);
                        }}
                        onClick={() => {
                          onInsertTable(r, c);
                          onClose();
                        }}
                        className={`w-5 h-5 rounded transition-colors cursor-pointer border ${
                          isHighlighted
                            ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)]'
                            : 'bg-[var(--bg-editor)] border-[var(--border-structural)] hover:bg-white/[0.08]'
                        }`}
                      />
                    );
                  })}
                </div>
              );
            })}
          </div>
          <div className="mt-1.5 text-[0.625rem] text-[var(--text-muted)] font-mono text-center">
            크기: <span className="text-[var(--accent-primary)] font-semibold">{hoverCols}열 × {hoverRows}행</span> (클릭하여 삽입)
          </div>
        </div>

        {/* Quick Presets */}
        <div className="mb-2.5">
          <div className="text-[0.625rem] font-medium text-[var(--text-tertiary)] mb-1.5">
            빠른 프리셋
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {presets.map((p) => (
              <button
                key={p.name}
                type="button"
                onClick={() => {
                  onInsertTable(p.rows, p.cols);
                  onClose();
                }}
                className="px-2.5 py-1.5 bg-[var(--bg-surface)] hover:bg-white/[0.06] text-[var(--text-muted)] hover:text-[var(--text-main)] rounded-lg text-[0.6875rem] font-medium transition flex items-center justify-between text-left cursor-pointer border border-[var(--border-structural)] hover:border-[var(--border-luminous)]"
              >
                <span>{p.name}</span>
                <span className="font-mono text-[0.625rem] text-[var(--accent-primary)]">
                  {p.size}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Custom Rows / Cols Input */}
        <div className="pt-2 border-t border-[var(--border-structural)] flex items-center justify-between gap-2">
          <div className="flex items-center gap-1 text-[0.6875rem]">
            <span className="text-[var(--text-muted)]">열:</span>
            <input
              type="number"
              min={1}
              max={12}
              value={customCols}
              onChange={(e) => setCustomCols(Math.max(1, parseInt(e.target.value) || 1))}
              className="w-10 bg-[var(--bg-surface)] border border-[var(--border-structural)] rounded-md px-1 py-0.5 text-center font-mono text-xs text-[var(--text-main)] focus:outline-none focus:border-[var(--border-luminous)]"
            />
            <span className="text-[var(--text-muted)] ml-1">행:</span>
            <input
              type="number"
              min={1}
              max={30}
              value={customRows}
              onChange={(e) => setCustomRows(Math.max(1, parseInt(e.target.value) || 1))}
              className="w-10 bg-[var(--bg-surface)] border border-[var(--border-structural)] rounded-md px-1 py-0.5 text-center font-mono text-xs text-[var(--text-main)] focus:outline-none focus:border-[var(--border-luminous)]"
            />
          </div>
          <button
            type="button"
            onClick={() => {
              onInsertTable(customRows, customCols);
              onClose();
            }}
            className="px-2.5 py-1 bg-[#F1F5F9] hover:bg-white text-[#0F172A] rounded-md text-[0.6875rem] font-medium transition flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <span>생성</span>
            <Plus className="w-3 h-3" />
          </button>
        </div>
      </div>
    </div>
  );

  return createPortal(content, document.body);
};
