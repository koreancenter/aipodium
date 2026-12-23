/**
 * Complete right-side workspace project file explorer:
 * - VS Code standard file tree with recursive folder support
 * - Workspace header actions (New File, New Folder, SSOT Generator, Drift Auditor)
 * - Cloud & Git badges (Google Drive, GitHub sync)
 * - Context menu and inline rename handlers
 * - LocalStorage state synchronization ('aipodium_drawer_collapsed')
 */

import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import {
  FolderPlus,
  FilePlus,
  FolderOpen,
  Folder,
  Globe,
  FileUp,
  PanelRightClose,
  PanelRightOpen,
  ChevronDown,
  ChevronRight,
  GripVertical,
  Bot,
  Pencil,
  Trash2,
  ShieldCheck,
  Search,
  X,
  FileText,
  FolderTree,
  MoreHorizontal,
  Pin
} from 'lucide-react';
import type { ChatSession } from '../../types';
import type { GoogleUserProfile } from '../../services/googleDriveService';
import type { GithubConfig } from '../GithubIntegrationModal';
import type { GitHubSyncStatus } from '../GithubSyncStatusIndicator';
import { useTranslation } from '../../context/LanguageContext';

export interface WorkspaceActivityRailProps {
  onOpen: () => void;
  className?: string;
}

export const WorkspaceActivityRail: React.FC<WorkspaceActivityRailProps> = ({
  onOpen,
  className = ''
}) => {
  const { t: dict } = useTranslation();
  const t = dict.core.explorer;

  return (
    <div
      id="explorer-activity-rail"
      className={`w-10 h-full flex flex-col items-center py-3 justify-between select-none ${className}`}
    >
      {/* Top items: Ghost button with FolderTree */}
      <div className="flex flex-col items-center gap-3">
        <button
          type="button"
          id="explorer-rail-open-btn"
          onClick={onOpen}
          className="p-2 rounded-md hover:bg-white/[0.06] text-[var(--text-secondary)] hover:text-[var(--text-main)] transition-colors cursor-pointer"
          title={t.open}
          aria-label={t.open}
        >
          <FolderTree className="w-4 h-4" />
        </button>
      </div>

      {/* Middle/Bottom items: Quick action button with FileText */}
      <div className="flex flex-col items-center gap-3">
        <button
          type="button"
          id="explorer-rail-file-btn"
          onClick={onOpen}
          className="p-2 rounded-md hover:bg-white/[0.06] text-[var(--text-secondary)] hover:text-[var(--text-main)] transition-colors cursor-pointer"
          title={t.browseDocuments}
          aria-label={t.browseDocuments}
        >
          <FileText className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
import {
  RecursiveFolderTree,
  buildFileTreeFromPaths,
  InlineRenameInput,
  RenameTarget
} from '../RecursiveFolderTree';
import {
  FileTreeContextMenu,
  FileTreeContextMenuTarget
} from '../FileTreeContextMenu';

export interface WorkspaceDrawerProps {
  files: Record<string, string>;
  currentFile: string;
  onSelectFile: (fileName: string) => void;
  onCreateFile: (fileName?: string) => void;
  onDeleteFile: (fileName: string) => void;
  onRenameFile: (oldName: string, newName: string) => void;
  onOpenSSOTModal: (folderOrTitle?: string) => void;
  onOpenDriftModal?: () => void;
  isOpen: boolean;
  onToggleOpen: () => void;
  isPinned?: boolean;
  onTogglePin?: () => void;
  onResizeStart?: (e: React.MouseEvent) => void;
  width?: number;
  isMobile?: boolean;
  isResizing?: boolean;
  className?: string;

  // Integrated Workspace State Props
  sessions?: ChatSession[];
  activeSessionId?: string;
  onSelectSession?: (sessionId: string) => void;
  onCreateSession?: () => void;
  onDeleteSession?: (sessionId: string) => void;
  onRenameSession?: (sessionId: string, newTitle: string) => void;
  fileFolders?: Record<string, string>;
  isCurrentFileDirty?: boolean;
  searchQuery?: string;
  onSearchQueryChange?: (query: string) => void;
  googleUser?: GoogleUserProfile | null;
  onOpenGoogleDrive?: (mode: 'open' | 'save') => void;
  onOpenWorkspaceModal?: () => void;
  githubConfig?: GithubConfig;
  githubSyncStatus?: GitHubSyncStatus;
  openFolders?: Record<string, boolean>;
  onToggleFolder?: (folderKey: string) => void;
  docFileInputRef?: React.RefObject<HTMLInputElement | null>;
  onImportDocumentFiles?: (files: File[]) => void;
  onContextMenu?: (e: React.MouseEvent, target: FileTreeContextMenuTarget) => void;
  onSendReferenceToOmnibar?: (target: {
    type: 'file' | 'folder' | 'session';
    path: string;
    name: string;
    sessionId?: string;
    folder?: string;
  }) => void;
}

export const WorkspaceDrawer: React.FC<WorkspaceDrawerProps> = ({
  files,
  currentFile,
  onSelectFile,
  onCreateFile,
  onDeleteFile,
  onRenameFile,
  onOpenSSOTModal,
  onOpenDriftModal,
  isOpen,
  onToggleOpen,
  isPinned = false,
  onTogglePin,
  onResizeStart,
  width = 240,
  isMobile = false,
  isResizing = false,
  className = '',
  sessions = [],
  activeSessionId,
  onSelectSession,
  onCreateSession,
  onDeleteSession,
  onRenameSession,
  fileFolders = {},
  isCurrentFileDirty = false,
  searchQuery: externalSearchQuery,
  onSearchQueryChange,
  googleUser,
  onOpenGoogleDrive,
  onOpenWorkspaceModal,
  githubConfig,
  githubSyncStatus,
  openFolders: externalOpenFolders,
  onToggleFolder: onExternalToggleFolder,
  docFileInputRef,
  onImportDocumentFiles,
  onContextMenu: externalContextMenu,
  onSendReferenceToOmnibar,
}) => {
  const { t: dict } = useTranslation();
  const t = dict.core.explorer;

  // Sync collapsed state to localStorage
  useEffect(() => {
    try {
      localStorage.setItem('aipodium_right_drawer_open', String(isOpen));

      localStorage.setItem('aipodium_drawer_collapsed', String(!isOpen));
      localStorage.setItem('aipodium_right_panel_visible', String(isOpen));
    } catch {}
  }, [isOpen]);

  // Local search filter state if not externally controlled
  const [internalSearchQuery, setInternalSearchQuery] = useState('');
  const activeSearchQuery = externalSearchQuery !== undefined ? externalSearchQuery : internalSearchQuery;
  const handleSearchChange = (val: string) => {
    if (onSearchQueryChange) {
      onSearchQueryChange(val);
    } else {
      setInternalSearchQuery(val);
    }
  };

  // Open/closed state of directory nodes
  const [openFolders, setOpenFolders] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem('aipodium_open_folders');
      if (saved) return JSON.parse(saved);
    } catch {}
    return {};
  });

  useEffect(() => {
    try {
      localStorage.setItem('aipodium_open_folders', JSON.stringify(openFolders));
    } catch {}
  }, [openFolders]);

  // Auto-expand folder when currentFile is selected or created inside a folder
  useEffect(() => {
    let folderToOpen: string | null = null;
    if (currentFile && currentFile.includes('/')) {
      folderToOpen = currentFile.split('/')[0];
    } else if (currentFile && fileFolders && fileFolders[currentFile]) {
      folderToOpen = fileFolders[currentFile];
    }
    if (folderToOpen) {
      setOpenFolders((prev) => {
        if (prev[folderToOpen!] === true) return prev;
        const next = { ...prev, [folderToOpen!]: true };
        try {
          localStorage.setItem('aipodium_open_folders', JSON.stringify(next));
        } catch {}
        return next;
      });
    }
  }, [currentFile, fileFolders]);

  // Sync external openFolders if provided
  useEffect(() => {
    if (externalOpenFolders) {
      setOpenFolders((prev) => ({ ...prev, ...externalOpenFolders }));
    }
  }, [externalOpenFolders]);

  const fileTreeRef = useRef<HTMLDivElement>(null);
  const moreMenuRef = useRef<HTMLDivElement>(null);
  const [isMoreMenuOpen, setIsMoreMenuOpen] = useState(false);
  const [focusedTreeItemId, setFocusedTreeItemId] = useState<string | null>(null);
  const [editingTreeTarget, setEditingTreeTarget] = useState<RenameTarget | null>(null);

  useEffect(() => {
    if (!isMoreMenuOpen) return;
    const handleOutsideClick = (e: MouseEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
        setIsMoreMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsMoreMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isMoreMenuOpen]);

  // Context Menu State
  const [contextMenu, setContextMenu] = useState<{
    isOpen: boolean;
    x: number;
    y: number;
    target: FileTreeContextMenuTarget | null;
  }>({
    isOpen: false,
    x: 0,
    y: 0,
    target: null,
  });

  const handleOpenContextMenu = useCallback((e: React.MouseEvent, target: FileTreeContextMenuTarget) => {
    e.preventDefault();
    e.stopPropagation();
    if (externalContextMenu) {
      externalContextMenu(e, target);
      return;
    }
    setContextMenu({
      isOpen: true,
      x: e.clientX,
      y: e.clientY,
      target,
    });
  }, [externalContextMenu]);

  const handleCloseContextMenu = useCallback(() => {
    setContextMenu((prev) => ({ ...prev, isOpen: false }));
  }, []);

  // Drag and drop states
  const [draggedType, setDraggedType] = useState<'project' | 'file' | null>(null);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverTargetId, setDragOverTargetId] = useState<string | null>(null);
  const [dragDropPosition, setDragDropPosition] = useState<'before' | 'after' | 'inside' | null>(null);

  const handleDragEnd = useCallback(() => {
    setDraggedType(null);
    setDraggedId(null);
    setDragOverTargetId(null);
    setDragDropPosition(null);
  }, []);

  const handleCommitRename = useCallback(
    (newVal: string) => {
      if (!editingTreeTarget) return;
      const target = editingTreeTarget;
      setEditingTreeTarget(null);

      if (target.type === 'session' && target.sessionId) {
        onRenameSession?.(target.sessionId, newVal);
      } else if (target.type === 'file') {
        onRenameFile(target.path, newVal);
      }
    },
    [editingTreeTarget, onRenameSession, onRenameFile]
  );

  const activeSession = useMemo(() => {
    return sessions.find((s) => s.id === activeSessionId) || sessions[0];
  }, [sessions, activeSessionId]);

  return (
    <>
      {/* Explorer Overlay Mode: Permanent 40px Right Activity Rail keeps Center Editor width 100% stable */}
      {!isMobile && !isPinned && (
        <div
          id="workspace-activity-rail-placeholder"
          className="relative w-10 h-full min-h-0 shrink-0 bg-[var(--bg-surface)] season-shell border-l border-white/[0.07] z-20 select-none"
        >
          <button
            type="button"
            id="workspace-drawer-rail-open-btn"
            onClick={onToggleOpen}
            className="absolute top-1.5 right-2 z-30 w-6 h-6 rounded hover:bg-white/[0.06] text-[var(--text-secondary)] hover:text-[var(--accent-primary)] transition flex items-center justify-center cursor-pointer"
            title={isOpen ? t.collapse : t.expand}
            aria-label={isOpen ? t.collapse : t.expand}
          >
            <PanelRightOpen className="w-4 h-4" />
          </button>
          <WorkspaceActivityRail onOpen={onToggleOpen} className="!pt-10" />
        </div>
      )}

      {/* Explorer Drawer Container (Overlay by default on z-30; docked flex pane when Pinned) */}
      <aside
        data-panel-mode={!isMobile && !isPinned ? 'overlay' : 'pinned'}
        style={{
          width: isMobile
            ? '100%'
            : !isPinned
            ? `${width}px`
            : isOpen
            ? `${width}px`
            : '40px',
          transitionTimingFunction: isResizing ? undefined : 'cubic-bezier(0.16, 1, 0.3, 1)',
        }}
        className={`h-full min-h-0 flex flex-col bg-[var(--bg-surface)] season-shell shrink-0 overflow-hidden max-w-[calc(100vw-32px)] sm:max-w-none ${
          isMobile
            ? `!relative !w-full !max-w-none !flex-1 !shrink !inset-auto !shadow-none !border-l-0 ${className}`
            : !isPinned
            ? `absolute inset-y-0 right-0 z-30 border-l border-white/[0.09] ${
                isResizing
                  ? 'transition-none'
                  : 'transition-[transform,opacity] duration-[300ms] ease-[cubic-bezier(0.16,1,0.3,1)]'
              } ${
                isOpen
                  ? 'translate-x-0 opacity-100 pointer-events-auto shadow-[-16px_0_40px_-12px_rgba(0,0,0,0.75)]'
                  : 'translate-x-full opacity-0 pointer-events-none shadow-none'
              } ${className}`
            : `relative ${
                isResizing
                  ? 'transition-none'
                  : 'transition-[width] duration-[350ms] ease-[cubic-bezier(0.16,1,0.3,1)]'
              } ${
                isOpen
                  ? 'z-10 opacity-100 pointer-events-auto border-l border-white/[0.07]'
                  : 'z-20 select-none border-l border-white/[0.07]'
              } ${className}`
        }`}
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes('Files')) {
            e.preventDefault();
          }
        }}
        onDrop={(e) => {
          if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
            e.preventDefault();
            e.stopPropagation();
            onImportDocumentFiles?.(Array.from(e.dataTransfer.files));
          }
        }}
      >
        {/* Overlay Left-Edge Resize Handle */}
        {!isMobile && !isPinned && isOpen && onResizeStart && (
          <div
            id="explorer-resizer-handle"
            onMouseDown={onResizeStart}
            className="hidden lg:flex absolute top-0 left-0 bottom-0 w-2 z-40 cursor-col-resize items-center justify-center select-none group"
            title="드래그하여 파일 탐색기 너비 조절"
          >
            <div
              className={`w-[1px] h-full transition-colors duration-150 ${
                isResizing
                  ? 'bg-[var(--accent-primary)]'
                  : 'bg-transparent group-hover:bg-[var(--accent-primary)]/60'
              }`}
            />
            <div
              className={`absolute top-1/2 -translate-y-1/2 flex flex-col items-center justify-center gap-1 w-2 h-7 rounded-full border transition-all duration-150 pointer-events-none ${
                isResizing
                  ? 'opacity-100 bg-[var(--accent-primary)] border-[var(--accent-primary)] scale-110'
                  : 'opacity-0 group-hover:opacity-100 bg-[var(--bg-elevated)] border-white/[0.14]'
              }`}
            >
              <div
                className={`w-0.5 h-2 rounded-full transition-colors ${
                  isResizing ? 'bg-[var(--bg-main)]' : 'bg-[var(--text-muted)] group-hover:bg-[var(--accent-primary)]'
                }`}
              />
            </div>
          </div>
        )}

        {/* Persistent toggle: same top-right slot in both open and collapsed states */}
        {!isMobile && (
          <button
            type="button"
            id="workspace-drawer-toggle-btn"
            onClick={onToggleOpen}
            className="absolute top-1.5 right-2 z-30 w-6 h-6 rounded hover:bg-white/[0.06] text-[var(--text-secondary)] hover:text-[var(--text-main)] transition flex items-center justify-center cursor-pointer"
            title={isOpen ? t.collapse : t.expand}
            aria-label={isOpen ? t.collapse : t.expand}
          >
            {isOpen ? (
              <PanelRightClose className="w-4 h-4" />
            ) : (
              <PanelRightOpen className="w-4 h-4 hover:text-[var(--accent-primary)]" />
            )}
          </button>
        )}

        {/* Collapsed 40px Activity Rail Layer (Pinned mode only) */}
        {!isMobile && isPinned && (
          <div
            aria-hidden={isOpen}
            style={{ transitionTimingFunction: 'cubic-bezier(0.16, 1, 0.3, 1)' }}
            className={`absolute inset-y-0 right-0 w-10 h-full z-20 transition-opacity duration-[350ms] ease-[cubic-bezier(0.16,1,0.3,1)] ${
              isOpen ? 'opacity-0 pointer-events-none' : 'opacity-100 pointer-events-auto'
            }`}
          >
            <WorkspaceActivityRail onOpen={onToggleOpen} className="!pt-10" />
          </div>
        )}

        {/* Expanded Fixed-Width Explorer Panel Content */}
        <div
          aria-hidden={!isOpen && !isMobile}
          style={{
            width: isMobile ? '100%' : `${width}px`,
            transitionTimingFunction: isResizing ? undefined : 'cubic-bezier(0.16, 1, 0.3, 1)',
          }}
          className={`h-full flex flex-col min-h-0 overflow-hidden shrink-0 ${
            isResizing
              ? 'transition-none'
              : 'transition-[transform,opacity] duration-[350ms] ease-[cubic-bezier(0.16,1,0.3,1)]'
          } ${
            isOpen || isMobile
              ? 'translate-x-0 opacity-100 pointer-events-auto'
              : 'translate-x-3 opacity-0 pointer-events-none'
          }`}
        >
            {/* Explorer Header Toolbar (36px h-9 - aligned with Project Drawer, Chat Panel & Editor Tabs) */}
            <div className={`flex items-center justify-between h-9 pl-3 ${isMobile ? 'pr-2' : 'pr-9'} bg-[var(--bg-sidebar)] season-shell border-b border-[var(--border-hairline)] shrink-0 text-[var(--text-secondary)] select-none`}>
              <span className="text-[13px] font-medium text-[var(--text-main)] truncate">
                {t.shortTitle}
              </span>
              <div className="flex items-center gap-0.5 shrink-0">
                {/* [Pin / Overlay Mode Toggle] */}
                {!isMobile && onTogglePin && (
                  <button
                    type="button"
                    id="workspace-drawer-pin-btn"
                    onClick={onTogglePin}
                    className={`p-1 rounded transition cursor-pointer ${
                      isPinned
                        ? 'bg-white/[0.08] text-[var(--accent-primary)]'
                        : 'hover:bg-white/[0.06] text-[var(--text-secondary)] hover:text-[var(--text-main)]'
                    }`}
                    title={isPinned ? '오버레이 모드로 전환' : '화면에 고정'}
                    aria-label={isPinned ? '오버레이 모드로 전환' : '화면에 고정'}
                    aria-pressed={isPinned}
                  >
                    <Pin className={`w-3.5 h-3.5 transition-transform ${isPinned ? 'rotate-0' : 'rotate-45 opacity-75'}`} />
                  </button>
                )}

                {/* [+ New File] */}
                <button
                  type="button"
                  onClick={() => onCreateFile()}
                  className="p-1 rounded hover:bg-white/[0.06] text-[var(--text-secondary)] hover:text-[var(--text-main)] transition cursor-pointer"
                  title={t.addFile}
                  aria-label={t.addFile}
                >
                  <FilePlus className="w-3.5 h-3.5" />
                </button>

                {/* [+ New Folder] */}
                <button
                  type="button"
                  onClick={() => onCreateSession?.()}
                  className="p-1 rounded hover:bg-white/[0.06] text-[var(--text-secondary)] hover:text-[var(--text-main)] transition cursor-pointer"
                  title={t.addFolder}
                  aria-label={t.addFolder}
                >
                  <FolderPlus className="w-3.5 h-3.5" />
                </button>

                {/* [More Actions Overflow Menu] */}
                <div ref={moreMenuRef} className="relative">
                  <button
                    type="button"
                    id="workspace-drawer-more-btn"
                    onClick={() => setIsMoreMenuOpen((prev) => !prev)}
                    aria-expanded={isMoreMenuOpen}
                    aria-haspopup="menu"
                    className={`p-1 rounded transition cursor-pointer ${
                      isMoreMenuOpen
                        ? 'bg-white/[0.08] text-[var(--text-main)]'
                        : 'hover:bg-white/[0.06] text-[var(--text-secondary)] hover:text-[var(--text-main)]'
                    }`}
                    title={t.moreActions}
                    aria-label={t.moreActions}
                  >
                    <MoreHorizontal className="w-3.5 h-3.5" />
                  </button>

                  {isMoreMenuOpen && (
                    <div
                      role="menu"
                      className="absolute right-0 top-full mt-1.5 min-w-[210px] bg-[var(--bg-elevated)] border border-[var(--border-hairline)] rounded-lg p-1 z-[var(--z-dropdown)] text-[13px] text-[var(--text-secondary)] shadow-lg shadow-black/40"
                    >
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setIsMoreMenuOpen(false);
                          onOpenWorkspaceModal?.();
                        }}
                        className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded text-[13px] text-[var(--text-secondary)] hover:bg-white/[0.06] hover:text-[var(--text-main)] text-left transition-colors cursor-pointer"
                      >
                        <FolderOpen className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{t.manageWorkspace}</span>
                      </button>

                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setIsMoreMenuOpen(false);
                          onOpenSSOTModal(activeSession?.title);
                        }}
                        className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded text-[13px] text-[var(--text-secondary)] hover:bg-white/[0.06] hover:text-[var(--text-main)] text-left transition-colors cursor-pointer"
                      >
                        <Bot className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{t.createSsot}</span>
                      </button>

                      {onOpenDriftModal && (
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setIsMoreMenuOpen(false);
                            onOpenDriftModal();
                          }}
                          className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded text-[13px] text-[var(--text-secondary)] hover:bg-white/[0.06] hover:text-[var(--text-main)] text-left transition-colors cursor-pointer"
                        >
                          <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{t.auditDocuments}</span>
                        </button>
                      )}

                      {onOpenGoogleDrive && (
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setIsMoreMenuOpen(false);
                            onOpenGoogleDrive('open');
                          }}
                          className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded text-[13px] text-[var(--text-secondary)] hover:bg-white/[0.06] hover:text-[var(--text-main)] text-left transition-colors cursor-pointer"
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <Globe className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">{t.googleDrive}</span>
                          </span>
                          {googleUser && (
                            <span className="w-1.5 h-1.5 rounded-full bg-[var(--secondary-accent)] shrink-0" />
                          )}
                        </button>
                      )}

                      {docFileInputRef && (
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setIsMoreMenuOpen(false);
                            docFileInputRef.current?.click();
                          }}
                          className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded text-[13px] text-[var(--text-secondary)] hover:bg-white/[0.06] hover:text-[var(--text-main)] text-left transition-colors cursor-pointer"
                        >
                          <FileUp className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{t.importOfficePdf}</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>

          {/* Search Filter Bar (Row 2) */}
          <div className="px-2 py-1.5 bg-[var(--bg-surface)] border-b border-white/[0.07] shrink-0">
            <div className="relative">
              <Search className="w-3 h-3 text-[var(--text-tertiary)] absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={activeSearchQuery}
                onChange={(e) => handleSearchChange(e.target.value)}
                placeholder={t.searchPlaceholder}
                className="w-full bg-[var(--bg-editor)] border border-white/[0.07] focus:border-[rgba(var(--accent-rgb),0.45)] rounded-md pl-6 pr-6 py-1 text-[0.6875rem] text-[var(--text-main)] placeholder:text-[var(--text-tertiary)] outline-none transition"
              />
              {activeSearchQuery && (
                <button
                  type="button"
                  onClick={() => handleSearchChange('')}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[var(--text-secondary)] hover:text-[var(--text-main)] p-0.5 cursor-pointer"
                  title={t.clearSearch}
                >
                  <X className="w-2.5 h-2.5" />
                </button>
              )}
            </div>

          </div>

          {/* Continuous Tree Structure */}
          <div
            id="file-tree"
            ref={fileTreeRef}
            tabIndex={0}
            onContextMenu={(e) => {
              e.preventDefault();
              handleOpenContextMenu(e, {
                type: 'root',
                path: activeSession?.title || 'docs',
                name: activeSession?.title || t.title,
                sessionId: activeSession?.id,
                folder: activeSession?.title || 'docs',
              });
            }}
            className="flex-1 overflow-y-auto py-1 text-[13px] select-none bg-transparent custom-scrollbar focus:outline-none"
          >
            {activeSearchQuery.trim() &&
              Object.keys(files).filter((f) =>
                f.toLowerCase().includes(activeSearchQuery.trim().toLowerCase())
              ).length === 0 && (
                  <div className="py-8 text-center text-[var(--text-secondary)] text-xs space-y-2">
                  <p>{t.noResults(activeSearchQuery)}</p>
                  <button
                    type="button"
                    onClick={() => handleSearchChange('')}
                    className="text-[var(--accent-primary)] hover:underline text-xs cursor-pointer"
                  >
                    {t.resetSearch}
                  </button>
                </div>
              )}

            {/* Project / Workspace Folders */}
            {sessions.map((session) => {
              const isFolderOpen = openFolders[session.title] ?? true;
              const isCurrentActiveSession = session.id === activeSessionId;
              const memoFileName = session.fileName || `${session.title}.md`;

              const folderFiles = Object.keys(files).filter((f) => {
                if (
                  f.startsWith('01_SSOT_Sources/') ||
                  f.startsWith('02_Studio_Outputs/') ||
                  f.startsWith('.podium/')
                ) {
                  return false;
                }
                if (f === 'welcome.md' || f === 'ai_guide.md' || fileFolders[f] === '가이드 & 도움말') {
                  return false;
                }
                if (fileFolders[f] === session.title) return true;
                if (fileFolders[f] && fileFolders[f] !== session.title) return false;
                if (f.startsWith(`${session.title}/`)) return true;
                if (f === memoFileName || (session.fileName && f === session.fileName)) {
                  const isOtherSessionMemo = sessions.some(
                    (s) => s.id !== session.id && (s.fileName === f || f === `${s.title}.md`)
                  );
                  return !isOtherSessionMemo;
                }
                return false;
              });

              const matchingFiles = folderFiles.filter(
                (f) => !activeSearchQuery.trim() || f.toLowerCase().includes(activeSearchQuery.trim().toLowerCase())
              );

              return (
                <div key={session.id} className="relative transition-colors px-1">
                  {/* Folder Item Row */}
                  <div
                    id={`tree-item-session:${session.id}`}
                    onClick={() => {
                      setFocusedTreeItemId(`session:${session.id}`);
                      fileTreeRef.current?.focus({ preventScroll: true });
                      setOpenFolders((prev) => ({ ...prev, [session.title]: !isFolderOpen }));
                      if (session.id !== activeSessionId) {
                        onSelectSession?.(session.id);
                      }
                    }}
                    onContextMenu={(e) => {
                      handleOpenContextMenu(e, {
                        type: 'session',
                        path: session.title,
                        name: session.title,
                        sessionId: session.id,
                        folder: session.title,
                      });
                    }}
                    className={`relative flex items-center justify-between px-2 h-7 cursor-pointer group transition-colors rounded-md ${
                      focusedTreeItemId === `session:${session.id}`
                        ? 'bg-white/[0.08] text-[var(--text-main)] border border-[var(--accent-primary)]/50 font-medium'
                        : isCurrentActiveSession
                        ? 'bg-white/[0.06] text-[var(--text-main)] font-medium hover:bg-white/[0.08]'
                        : 'text-[var(--text-secondary)] hover:bg-white/[0.04] hover:text-[var(--text-main)]'
                    }`}
                  >
                    {(isCurrentActiveSession || focusedTreeItemId === `session:${session.id}`) && (
                      <span className="absolute left-0 top-1 bottom-1 w-[2px] nav-active-rail rounded-r" />
                    )}
                    <div className="flex items-center gap-1.5 min-w-0 flex-1">
                      {/* Folder Chevron */}
                      {isFolderOpen ? (
                        <ChevronDown className="w-3.5 h-3.5 text-[var(--text-secondary)] shrink-0" />
                      ) : (
                        <ChevronRight className="w-3.5 h-3.5 text-[var(--text-secondary)] shrink-0" />
                      )}

                      {/* Folder Icon */}
                      {isFolderOpen ? (
                        <FolderOpen className={`w-4 h-4 shrink-0 ${isCurrentActiveSession ? 'text-[var(--accent-primary)]' : 'text-[var(--text-secondary)]'}`} />
                      ) : (
                        <Folder className={`w-4 h-4 shrink-0 ${isCurrentActiveSession ? 'text-[var(--accent-primary)]' : 'text-[var(--text-secondary)]'}`} />
                      )}

                      {/* Folder Title */}
                      {editingTreeTarget?.id === `session:${session.id}` ? (
                        <div className="flex-1 min-w-0" onClick={(e) => e.stopPropagation()}>
                          <InlineRenameInput
                            initialValue={session.title}
                            isFolder={true}
                            onCommit={handleCommitRename}
                            onCancel={() => setEditingTreeTarget(null)}
                          />
                        </div>
                      ) : (
                        <span className={`truncate text-[13px] ${isCurrentActiveSession ? 'text-[var(--text-main)]' : 'text-[var(--text-secondary)] group-hover:text-[var(--text-main)]'}`}>
                          {session.title}
                        </span>
                      )}
                    </div>

                    {/* Right Folder Actions & Badge */}
                    <div className="flex items-center gap-1 shrink-0">
                      <span className="text-[11px] text-[var(--text-tertiary)] font-mono tabular-nums group-hover:hidden">
                        {matchingFiles.length}
                      </span>

                      {/* Hover Action Icons */}
                      <div className="hidden group-hover:flex items-center gap-0.5 text-[var(--text-secondary)]">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenSSOTModal(session.title);
                          }}
                          className="p-1 rounded hover:bg-white/[0.08] text-[var(--text-secondary)] hover:text-[var(--accent-primary)] transition cursor-pointer"
                          title={t.createSsot}
                        >
                          <Bot className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setFocusedTreeItemId(`session:${session.id}`);
                            setEditingTreeTarget({
                              id: `session:${session.id}`,
                              type: 'session',
                              name: session.title,
                              path: session.title,
                              sessionId: session.id,
                            });
                          }}
                          className="p-1 rounded hover:bg-white/[0.08] hover:text-[var(--text-main)] transition cursor-pointer"
                          title={t.rename}
                        >
                          <Pencil className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteSession?.(session.id);
                          }}
                          className="p-1 rounded hover:bg-white/[0.08] hover:text-rose-400 transition cursor-pointer"
                          title={t.delete}
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Nested Files / Subdirectories */}
                  {isFolderOpen && (
                    <div className="relative pl-5 before:absolute before:left-3 before:top-0 before:bottom-1 before:w-[1px] before:bg-white/[0.07]">
                      {matchingFiles.length === 0 ? (
                        <div className="text-[0.6875rem] text-[var(--text-tertiary)] py-1 pl-3 font-mono select-none">
                          {t.noDocuments}
                        </div>
                      ) : (
                        (() => {
                          const treeRoot = buildFileTreeFromPaths(matchingFiles, session.title);
                          return (
                            <div className="py-0.5">
                              <RecursiveFolderTree
                                node={treeRoot}
                                level={0}
                                sessionTitle={session.title}
                                sessionId={session.id}
                                currentActiveFile={currentFile}
                                isCurrentFileDirty={isCurrentFileDirty}
                                draggedType={draggedType}
                                draggedId={draggedId}
                                searchQuery={activeSearchQuery}
                                focusedTreeItemId={focusedTreeItemId}
                                editingTreeItemId={editingTreeTarget?.id}
                                openFolders={openFolders}
                                onToggleFolder={(folderKey) =>
                                  setOpenFolders((prev) => ({
                                    ...prev,
                                    [folderKey]: !(prev[folderKey] ?? true),
                                  }))
                                }
                                onSetFocusedItem={(id) => {
                                  setFocusedTreeItemId(id);
                                  fileTreeRef.current?.focus({ preventScroll: true });
                                }}
                                onStartRename={(target) => setEditingTreeTarget(target)}
                                onCommitRename={handleCommitRename}
                                onCancelRename={() => setEditingTreeTarget(null)}
                                onDeleteFolder={(folderPath) => {
                                  // Find files under this folder and delete
                                  Object.keys(files).forEach((f) => {
                                    if (f.startsWith(`${folderPath}/`)) {
                                      onDeleteFile(f);
                                    }
                                  });
                                }}
                                onOpenFile={(fpath) => {
                                  if (session.id !== activeSessionId) {
                                    onSelectSession?.(session.id);
                                  }
                                  onSelectFile(fpath);
                                }}
                                onRenameFile={(fpath) => {
                                  const parts = fpath.split('/');
                                  const name = parts[parts.length - 1];
                                  setEditingTreeTarget({
                                    id: `file:${fpath}`,
                                    type: 'file',
                                    name,
                                    path: fpath,
                                  });
                                }}
                                onDeleteFile={onDeleteFile}
                                onDragStart={(_e, fpath) => {
                                  setDraggedType('file');
                                  setDraggedId(fpath);
                                }}
                                onDragEnd={handleDragEnd}
                                onContextMenu={handleOpenContextMenu}
                              />
                            </div>
                          );
                        })()
                      )}
                    </div>
                  )}
                </div>
              );
            })}

            {/* Dedicated "가이드 & 도움말" Section */}
            {(() => {
              const guideFiles = Object.keys(files).filter(
                (f) => f === 'welcome.md' || f === 'ai_guide.md' || fileFolders[f] === '가이드 & 도움말'
              );
              if (guideFiles.length === 0) return null;
              const isHelpSectionOpen = openFolders['가이드 & 도움말'] ?? true;
              const guideTree = buildFileTreeFromPaths(guideFiles, '가이드 & 도움말');

              return (
                <div className="mt-2 pt-2 border-t border-white/[0.07] px-1">
                  <div
                    id="tree-item-section:guide-help"
                    onClick={() => {
                      setOpenFolders((prev) => ({
                        ...prev,
                        '가이드 & 도움말': !isHelpSectionOpen,
                      }));
                    }}
                    onContextMenu={(e) => {
                      handleOpenContextMenu(e, {
                        type: 'folder',
                        path: '가이드 & 도움말',
                        name: '가이드 & 도움말',
                        folder: '가이드 & 도움말',
                      });
                    }}
                    className="flex items-center justify-between px-2 h-7 cursor-pointer group transition-colors rounded-md text-[var(--text-secondary)] hover:bg-white/[0.04] hover:text-[var(--text-main)] select-none"
                  >
                    <div className="flex items-center gap-1.5 min-w-0 flex-1">
                      {isHelpSectionOpen ? (
                        <ChevronDown className="w-3.5 h-3.5 text-[var(--text-secondary)] shrink-0" />
                      ) : (
                        <ChevronRight className="w-3.5 h-3.5 text-[var(--text-secondary)] shrink-0" />
                      )}
                      {isHelpSectionOpen ? (
                        <FolderOpen className="w-4 h-4 text-[var(--text-secondary)] shrink-0" />
                      ) : (
                        <Folder className="w-4 h-4 text-[var(--text-secondary)] shrink-0" />
                      )}
                      <span className="truncate text-[13px] font-medium text-[var(--text-secondary)] group-hover:text-[var(--text-main)]">
                        {t.guideHelp}
                      </span>
                    </div>
                    <span className="text-[11px] text-[var(--text-tertiary)] font-mono tabular-nums">
                      {guideFiles.length}
                    </span>
                  </div>

                  {isHelpSectionOpen && (
                    <div className="relative pl-5 before:absolute before:left-3 before:top-0 before:bottom-1 before:w-[1px] before:bg-white/[0.07] py-0.5">
                      <RecursiveFolderTree
                        node={guideTree}
                        level={0}
                        sessionTitle="가이드 & 도움말"
                        currentActiveFile={currentFile}
                        isCurrentFileDirty={isCurrentFileDirty}
                        draggedType={draggedType}
                        draggedId={draggedId}
                        searchQuery={activeSearchQuery}
                        focusedTreeItemId={focusedTreeItemId}
                        editingTreeItemId={editingTreeTarget?.id}
                        openFolders={openFolders}
                        onToggleFolder={(folderKey) =>
                          setOpenFolders((prev) => ({
                            ...prev,
                            [folderKey]: !(prev[folderKey] ?? true),
                          }))
                        }
                        onSetFocusedItem={(id) => {
                          setFocusedTreeItemId(id);
                          fileTreeRef.current?.focus({ preventScroll: true });
                        }}
                        onStartRename={(target) => setEditingTreeTarget(target)}
                        onCommitRename={handleCommitRename}
                        onCancelRename={() => setEditingTreeTarget(null)}
                        onDeleteFolder={() => {}}
                        onOpenFile={onSelectFile}
                        onRenameFile={(fpath) => {
                          const parts = fpath.split('/');
                          const name = parts[parts.length - 1];
                          setEditingTreeTarget({
                            id: `file:${fpath}`,
                            type: 'file',
                            name,
                            path: fpath,
                          });
                        }}
                        onDeleteFile={onDeleteFile}
                        onDragStart={(_e, fpath) => {
                          setDraggedType('file');
                          setDraggedId(fpath);
                        }}
                        onDragEnd={handleDragEnd}
                        onContextMenu={handleOpenContextMenu}
                      />
                    </div>
                  )}
                </div>
              );
            })()}

            {/* Loose/Unassigned Files */}
            {(() => {
              const allProjectTitles = new Set(sessions.map((s) => s.title));
              const allSessionMemoFiles = new Set(
                sessions.flatMap((s) => [s.fileName, `${s.title}.md`].filter(Boolean) as string[])
              );
              const unassignedFiles = Object.keys(files).filter((f) => {
                if (
                  f.startsWith('01_SSOT_Sources/') ||
                  f.startsWith('02_Studio_Outputs/') ||
                  f.startsWith('.podium/')
                ) {
                  return false;
                }
                if (f === 'welcome.md' || f === 'ai_guide.md' || fileFolders[f] === '가이드 & 도움말') {
                  return false;
                }
                if (allSessionMemoFiles.has(f)) return false;
                const folder = fileFolders[f];
                if (folder && allProjectTitles.has(folder)) return false;
                return true;
              });

              if (unassignedFiles.length === 0) return null;
              const unassignedTree = buildFileTreeFromPaths(unassignedFiles, 'OTHER FILES');

              return (
                <div className="mt-2 pt-2 border-t border-white/[0.07] px-1">
                  <div
                    onContextMenu={(e) => {
                      handleOpenContextMenu(e, {
                        type: 'folder',
                        path: '기타 파일',
                        name: '기타 파일',
                        folder: '기타 파일',
                      });
                    }}
                    className="flex items-center justify-between px-2 h-7 cursor-pointer group transition-colors rounded-md text-[var(--text-secondary)] hover:bg-white/[0.04] hover:text-[var(--text-main)] select-none"
                  >
                    <div className="flex items-center gap-1.5 min-w-0 flex-1">
                      <Folder className="w-4 h-4 text-[var(--text-secondary)] shrink-0" />
                      <span className="truncate text-[13px] font-medium text-[var(--text-secondary)] group-hover:text-[var(--text-main)]">
                        {t.otherFiles}
                      </span>
                    </div>
                    <span className="text-[11px] text-[var(--text-tertiary)] font-mono tabular-nums">
                      {unassignedFiles.length}
                    </span>
                  </div>
                  <div className="mt-0.5">
                    <RecursiveFolderTree
                      node={unassignedTree}
                      level={0}
                      sessionTitle="OTHER FILES"
                      currentActiveFile={currentFile}
                      isCurrentFileDirty={isCurrentFileDirty}
                      draggedType={draggedType}
                      draggedId={draggedId}
                      searchQuery={activeSearchQuery}
                      focusedTreeItemId={focusedTreeItemId}
                      editingTreeItemId={editingTreeTarget?.id}
                      openFolders={openFolders}
                      onToggleFolder={(folderKey) =>
                        setOpenFolders((prev) => ({
                          ...prev,
                          [folderKey]: !(prev[folderKey] ?? true),
                        }))
                      }
                      onSetFocusedItem={(id) => {
                        setFocusedTreeItemId(id);
                        fileTreeRef.current?.focus({ preventScroll: true });
                      }}
                      onStartRename={(target) => setEditingTreeTarget(target)}
                      onCommitRename={handleCommitRename}
                      onCancelRename={() => setEditingTreeTarget(null)}
                      onDeleteFolder={() => {}}
                      onOpenFile={onSelectFile}
                      onRenameFile={(fpath) => {
                        const parts = fpath.split('/');
                        const name = parts[parts.length - 1];
                        setEditingTreeTarget({
                          id: `file:${fpath}`,
                          type: 'file',
                          name,
                          path: fpath,
                        });
                      }}
                      onDeleteFile={onDeleteFile}
                      onDragStart={(_e, fpath) => {
                        setDraggedType('file');
                        setDraggedId(fpath);
                      }}
                      onDragEnd={handleDragEnd}
                      onContextMenu={handleOpenContextMenu}
                    />
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      </aside>

      {/* Context Menu Overlay */}
        <FileTreeContextMenu
          isOpen={contextMenu.isOpen}
          x={contextMenu.x}
          y={contextMenu.y}
          target={contextMenu.target}
          onClose={handleCloseContextMenu}
          onNewFile={(targetFolder) => {
            handleCloseContextMenu();
            onCreateFile(targetFolder ? `${targetFolder}/${t.newDocument}.md` : undefined);
          }}
          onNewFolder={() => {
            handleCloseContextMenu();
            onCreateSession?.();
          }}
          onRename={(target) => {
            handleCloseContextMenu();
            setEditingTreeTarget({
              id: target.id,
              type: target.type,
              name: target.name,
              path: target.path,
              sessionId: target.sessionId,
            });
          }}
          onDelete={(target) => {
            handleCloseContextMenu();
            if (target.type === 'session' && target.sessionId) {
              onDeleteSession?.(target.sessionId);
            } else if (target.type === 'file') {
              onDeleteFile(target.path);
            }
          }}
          onCopyPath={(p) => {
            navigator.clipboard.writeText(p);
          }}
          onOpenSSOTGenerator={(sessionTitle) => {
            handleCloseContextMenu();
            onOpenSSOTModal(sessionTitle);
          }}
          onSendReferenceToOmnibar={
            onSendReferenceToOmnibar
              ? (target) => {
                  handleCloseContextMenu();
                  onSendReferenceToOmnibar(target);
                }
              : undefined
          }
        />
    </>
  );
};
