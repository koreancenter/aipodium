import React, { useRef, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { GripHorizontal, Pin, ChevronDown, ChevronUp } from 'lucide-react';
import type { FloatingToolbarPosition, ToolbarGroupId } from './ToolbarModuleManager';

export const MAGNETIC_DOCK_THRESHOLD_PX = 86;

export interface FloatingToolbarWindowProps {
  groupId: ToolbarGroupId;
  title: string;
  position: FloatingToolbarPosition;
  onMove: (groupId: ToolbarGroupId, pos: { x: number; y: number }) => void;
  onToggleCollapse: (groupId: ToolbarGroupId) => void;
  onDock: (groupId: ToolbarGroupId) => void;
  children: React.ReactNode;
}

export const FloatingToolbarWindow: React.FC<FloatingToolbarWindowProps> = ({
  groupId,
  title,
  position,
  onMove,
  onToggleCollapse,
  onDock,
  children,
}) => {
  const [isNearDockZone, setIsNearDockZone] = useState(false);
  const dragRef = useRef<{
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    latestY: number;
  } | null>(null);

  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag) return;
      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;
      const nextX = Math.max(8, Math.min(window.innerWidth - 140, drag.originX + dx));
      const nextY = Math.max(36, Math.min(window.innerHeight - 48, drag.originY + dy));
      drag.latestY = nextY;
      setIsNearDockZone(nextY <= MAGNETIC_DOCK_THRESHOLD_PX);
      onMove(groupId, { x: Math.round(nextX), y: Math.round(nextY) });
    };

    const handlePointerUp = () => {
      const drag = dragRef.current;
      if (!drag) return;
      const shouldSnapDock = drag.latestY <= MAGNETIC_DOCK_THRESHOLD_PX;
      dragRef.current = null;
      setIsNearDockZone(false);
      if (shouldSnapDock) {
        onDock(groupId);
      }
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, [groupId, onDock, onMove]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      id={`floating-toolbar-${groupId}`}
      data-near-dock={isNearDockZone ? 'true' : 'false'}
      style={{
        position: 'fixed',
        left: `${position.x}px`,
        top: `${position.y}px`,
        zIndex: 9980,
      }}
      onMouseDown={(e) => e.preventDefault()}
      className={`rounded-xl bg-[var(--bg-elevated)]/95 backdrop-blur-xl border shadow-[0_18px_40px_-10px_rgba(0,0,0,0.85)] select-none print:hidden transition-colors ${
        isNearDockZone
          ? 'border-[var(--accent-primary)] ring-2 ring-[var(--accent-primary)]/35'
          : 'border-white/[0.1]'
      }`}
    >
      {/* Draggable Title Bar (Icon-Only controls + magnetic snap-dock hint) */}
      <div
        onPointerDown={(e) => {
          e.preventDefault();
          dragRef.current = {
            startX: e.clientX,
            startY: e.clientY,
            originX: position.x,
            originY: position.y,
            latestY: position.y,
          };
        }}
        title={isNearDockZone ? '놓으면 상단 툴바에 도킹됩니다' : `${title} 툴바 이동 (상단으로 끌면 자동 도킹)`}
        className="h-6 px-2 flex items-center justify-between gap-2 border-b border-white/[0.07] cursor-grab active:cursor-grabbing"
      >
        <div className="flex items-center gap-1 text-[10px] font-medium text-[var(--text-secondary)]">
          <GripHorizontal className="w-3 h-3 text-[var(--text-tertiary)]" />
          <span className={isNearDockZone ? 'text-[var(--accent-primary)]' : ''}>
            {isNearDockZone ? '상단에 도킹' : title}
          </span>
        </div>
        <div className="flex items-center gap-0.5" onPointerDown={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={() => onToggleCollapse(groupId)}
            className="w-4 h-4 rounded flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.08] transition cursor-pointer"
            title={position.collapsed ? '펼치기' : '접기'}
            aria-label={position.collapsed ? '펼치기' : '접기'}
          >
            {position.collapsed ? <ChevronDown className="w-3 h-3" /> : <ChevronUp className="w-3 h-3" />}
          </button>
          <button
            type="button"
            onClick={() => onDock(groupId)}
            className="w-4 h-4 rounded flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--accent-primary)] hover:bg-white/[0.08] transition cursor-pointer"
            title="상단 툴바에 다시 붙이기"
            aria-label="상단 툴바에 다시 붙이기"
          >
            <Pin className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Group Content */}
      {!position.collapsed && (
        <div className="p-1.5 flex items-center flex-wrap gap-0.5 max-w-[380px]">
          {children}
        </div>
      )}
    </div>,
    document.body
  );
};
