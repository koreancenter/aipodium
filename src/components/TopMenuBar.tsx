import React, { useState, useRef, useEffect } from 'react';
import {
  ChevronRight,
  Check,
  ZoomIn,
  ZoomOut,
  Menu,
  Save,
  X
} from 'lucide-react';
import { useTranslation } from '../context/LanguageContext';
import { getCoreTranslations } from '../locales/coreLocale';
import { SEASON_THEMES, resolveSeasonTheme } from '../utils/themeManager';
import type { SeasonThemeId } from '../types/preferences';

export interface TopMenuBarProps {
  handleCreateNewSession: () => void;
  handleCreateNewFile: () => void;
  handleTriggerOpenLocalFile: () => void;
  handleTriggerDocImport: () => void;
  handleSaveDocument: () => void;
  handleSaveAsFile: (format: 'markdown' | 'html' | 'txt' | 'json') => void;
  handleExportPdf: () => void;
  handleExportDocx: () => void;
  handleExportPptx: () => void;
  handleExportCsv: () => void;
  setIsWorkspaceModalOpen: (open: boolean) => void;
  activeWorkspace: any;
  handleOpenGoogleDrive: () => void;
  googleUser: any;
  setIsTrashOpen: (open: boolean) => void;
  trashSessionsCount: number;
  handleCopyToClipboard: () => void;
  handleFormatDocument: () => void;
  effectivePrompts?: any[];
  handleInstantInjectPrompt?: (prompt: any) => void;
  setIsPromptLibraryModalOpen: (open: boolean) => void;
  handleClearChat: () => void;
  messagesCount: number;
  handleDeleteFile: (fileName: string) => void;
  currentActiveFile: string;
  isSection1Collapsed: boolean;
  setIsSection1Collapsed: (val: boolean | ((prev: boolean) => boolean)) => void;
  isSection3Collapsed: boolean;
  setIsSection3Collapsed: (val: boolean | ((prev: boolean) => boolean)) => void;
  applyDefaultPanelsForCurrentDevice: () => void;
  isTocOpen: boolean;
  setIsTocOpen: (val: boolean | ((prev: boolean) => boolean)) => void;
  showLineNumbers?: boolean;
  setShowLineNumbers?: (val: boolean | ((prev: boolean) => boolean)) => void;
  showIndentGuides?: boolean;
  setShowIndentGuides?: (val: boolean | ((prev: boolean) => boolean)) => void;
  showStickyScroll?: boolean;
  setShowStickyScroll?: (val: boolean | ((prev: boolean) => boolean)) => void;
  onOpenQuickJump?: (mode: 'line' | 'page') => void;
  editorTab: any;
  setEditorTab?: (tab: any) => void;
  onUpdateSessionEditorTab: (tab: any) => void;
  editorFontSize: any;
  handleEditorZoomIn: () => void;
  handleEditorZoomOut: () => void;
  handleEditorZoomReset: () => void;
  preferences: any;
  handleQuickFontSize: (size: 'sm' | 'md' | 'lg' | 'xl') => void;
  handleQuickCompactness: (compactness: 'dense' | 'spacious') => void;
  handleQuickSeasonTheme?: (season: SeasonThemeId) => void;
  handleOpenSSOTGeneratorModal: (title?: string) => void;
  activeSessionTitle?: string;
  setIsSsotAuditorOpen: (open: boolean) => void;
  ssotAuditScore?: number;
  setIsCouncilModalOpen: (open: boolean) => void;
  councilScore?: number;
  pdfViewerRef: any;
  handleOpenFile: (file: string) => void;
  setPreferencesInitialTab: (tab: any) => void;
  setIsPreferencesModalOpen: (open: boolean) => void;
  setIsAiRoleModalOpen: (open: boolean) => void;
  provider?: any;
  currentModelName?: string;
  sidebarModels?: any[];
  selectedModel?: string;
  handleQuickDefaultModel?: (id: string, name: string) => void;
  ghostWriterLevel: any;
  currentGhostLabel?: string;
  handleQuickGhostWriter: (level: any) => void;
  lockNow: () => void;
  setIsShortcutsModalOpen: (open: boolean) => void;
  setIsAboutModalOpen: (open: boolean) => void;
  showToast: (msg: string, type?: any) => void;
  mode?: 'single' | 'routing' | 'multi';
  onModeChange?: (mode: 'single' | 'routing' | 'multi') => void;
}

type MenuKey = 'file' | 'edit' | 'view' | 'tools' | 'settings' | 'help' | null;

export const TopMenuBar: React.FC<TopMenuBarProps> = ({
  handleCreateNewSession,
  handleCreateNewFile,
  handleTriggerOpenLocalFile,
  handleTriggerDocImport,
  handleSaveDocument,
  handleSaveAsFile,
  handleExportPdf,
  handleExportDocx,
  handleExportPptx,
  handleExportCsv,
  setIsWorkspaceModalOpen,
  activeWorkspace,
  handleOpenGoogleDrive,
  googleUser,
  setIsTrashOpen,
  trashSessionsCount,
  handleCopyToClipboard,
  handleFormatDocument,
  setIsPromptLibraryModalOpen,
  handleClearChat,
  messagesCount,
  handleDeleteFile,
  currentActiveFile,
  isSection1Collapsed,
  setIsSection1Collapsed,
  isSection3Collapsed,
  setIsSection3Collapsed,
  applyDefaultPanelsForCurrentDevice,
  isTocOpen,
  setIsTocOpen,
  showLineNumbers = true,
  setShowLineNumbers,
  showIndentGuides = true,
  setShowIndentGuides,
  showStickyScroll = true,
  setShowStickyScroll,
  onOpenQuickJump,
  editorTab,
  onUpdateSessionEditorTab,
  editorFontSize,
  handleEditorZoomIn,
  handleEditorZoomOut,
  preferences,
  handleQuickFontSize,
  handleQuickCompactness,
  handleQuickSeasonTheme,
  handleOpenSSOTGeneratorModal,
  activeSessionTitle,
  setIsSsotAuditorOpen,
  setIsCouncilModalOpen,
  pdfViewerRef,
  handleOpenFile,
  setPreferencesInitialTab,
  setIsPreferencesModalOpen,
  setIsAiRoleModalOpen,
  ghostWriterLevel,
  handleQuickGhostWriter,
  lockNow,
  setIsShortcutsModalOpen,
  setIsAboutModalOpen,
  showToast,
  mode = 'single',
  onModeChange,
}) => {
  const { t: dict, language } = useTranslation();
  const t = dict?.core?.menu ?? getCoreTranslations(language).menu;
  const [activeMenu, setActiveMenu] = useState<MenuKey>(null);
  const [activeSubmenu, setActiveSubmenu] = useState<string | null>(null);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const mobileMenuTriggerRef = useRef<HTMLButtonElement>(null);
  const mobileMenuRef = useRef<HTMLDivElement>(null);
  const [windowWidth, setWindowWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1280
  );

  useEffect(() => {
    const onResize = () => {
      setWindowWidth(window.innerWidth);
      if (window.innerWidth >= 768) setIsMobileMenuOpen(false);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    if (isMobileMenuOpen && windowWidth < 768) {
      mobileMenuRef.current?.querySelector<HTMLButtonElement>('button')?.focus();
    }
  }, [isMobileMenuOpen, windowWidth]);

  // Close menus on outside click or Escape
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setActiveMenu(null);
        setActiveSubmenu(null);
        setIsMobileMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveMenu(null);
        setActiveSubmenu(null);
        if (isMobileMenuOpen) {
          setIsMobileMenuOpen(false);
          mobileMenuTriggerRef.current?.focus();
        }
      } else if (e.key === 'Tab' && isMobileMenuOpen && windowWidth < 768) {
        const buttons = mobileMenuRef.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)');
        if (!buttons?.length) return;
        const first = buttons[0];
        const last = buttons[buttons.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isMobileMenuOpen, windowWidth]);

  const closeMenu = () => {
    if (isMobileMenuOpen) mobileMenuTriggerRef.current?.focus();
    setActiveMenu(null);
    setActiveSubmenu(null);
    setIsMobileMenuOpen(false);
  };

  const handleMenuClick = (key: MenuKey) => {
    setActiveMenu(activeMenu === key ? null : key);
    setActiveSubmenu(null);
  };

  const handleMenuHover = (key: MenuKey) => {
    if (windowWidth >= 768 && activeMenu !== null) {
      setActiveMenu(key);
      setActiveSubmenu(null);
    }
  };



const MENU_POPOVER_CLASS = windowWidth < 768
  ? 'p-1 text-[13px] text-[var(--text-secondary)]'
  : 'absolute left-0 top-full mt-1.5 min-w-[220px] ap-glass-popover rounded-lg p-1 z-[var(--z-floating-menu)] text-[13px] text-[var(--text-secondary)]';
const SUBMENU_POPOVER_CLASS = windowWidth < 768
  ? 'pl-3 border-l border-[var(--border-color)] text-[13px] text-[var(--text-secondary)]'
  : 'absolute top-0 left-full ml-1.5 min-w-[190px] ap-glass-popover rounded-lg p-1 z-[var(--z-floating-menu)] text-[13px] text-[var(--text-secondary)]';
const MENU_ITEM_CLASS =
  'w-full flex items-center justify-between gap-6 px-2.5 py-1.5 rounded text-[13px] text-[var(--text-secondary)] hover:bg-white/[0.06] hover:text-[var(--text-main)] text-left transition-colors cursor-pointer';
const MENU_ITEM_ACTIVE_CLASS =
  'w-full flex items-center justify-between gap-6 px-2.5 py-1.5 rounded text-[13px] bg-white/[0.07] text-[var(--text-main)] font-medium text-left transition-colors cursor-pointer';
const MENU_HEADER_CLASS =
  'px-2.5 py-1 text-[11px] text-[var(--text-tertiary)] font-medium select-none';
const MENU_DIVIDER_CLASS =
  'h-px bg-white/[0.07] my-1';

  return (
    <div ref={containerRef} className="flex items-center select-none text-[13px] gap-1 min-w-0 flex-1 md:flex-none md:ml-1">
      <div className="flex md:hidden items-center gap-2 min-w-0 flex-1">
        <button
          ref={mobileMenuTriggerRef}
          type="button"
          onClick={() => {
            setActiveMenu(null);
            setIsMobileMenuOpen(true);
          }}
          className="h-7 w-7 shrink-0 flex items-center justify-center rounded text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)]"
          aria-label={t.openMenu}
          aria-expanded={isMobileMenuOpen}
          aria-haspopup="dialog"
        >
          <Menu className="w-4 h-4" />
        </button>
        <span className="min-w-0 flex-1 truncate text-[var(--text-main)]" title={currentActiveFile || activeSessionTitle}>
          {currentActiveFile || activeSessionTitle}
        </span>
        <button
          type="button"
          onClick={handleSaveDocument}
          className="h-7 w-7 shrink-0 flex items-center justify-center rounded text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)]"
          aria-label={t.saveDocument}
          title={t.saveDocument}
        >
          <Save className="w-4 h-4" />
        </button>
      </div>
      {(windowWidth >= 768 || isMobileMenuOpen) && (
        <>
          {windowWidth < 768 && (
            <button type="button" className="fixed inset-0 z-[var(--z-dropdown)] bg-black/50" aria-label={t.closeMenu} onClick={closeMenu} />
          )}
          <div
            ref={windowWidth < 768 ? mobileMenuRef : undefined}
            role={windowWidth < 768 ? 'dialog' : undefined}
            aria-modal={windowWidth < 768 ? true : undefined}
            aria-label={windowWidth < 768 ? t.openMenu : undefined}
            className={windowWidth < 768
              ? 'fixed inset-y-0 left-0 z-[var(--z-dropdown)] w-[min(320px,calc(100vw-16px))] overflow-y-auto bg-[var(--bg-surface)] border-r border-[var(--border-color)] p-2 whitespace-normal'
              : 'flex items-center gap-1'}
          >
      {windowWidth < 768 && (
        <div className="flex items-center justify-between px-2 py-1 text-[var(--text-main)]">
          <span className="font-medium">{t.openMenu}</span>
          <button type="button" onClick={closeMenu} aria-label={t.closeMenu} className="p-2 rounded hover:bg-white/[0.06]">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
      {/* 1. File */}
      <div className="relative">
        <button
          type="button"
          onClick={() => handleMenuClick('file')}
          onMouseEnter={() => handleMenuHover('file')}
          aria-expanded={activeMenu === 'file'}
          className={`max-md:w-full max-md:text-left h-7 px-2.5 inline-flex items-center rounded transition-colors duration-150 ${
            activeMenu === 'file'
              ? 'bg-white/[0.08] text-[var(--text-main)] font-medium'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-main)] hover:bg-white/[0.04]'
          }`}
        >
          {t.file}
        </button>

        {activeMenu === 'file' && (
          <div
            className={MENU_POPOVER_CLASS}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => {
                closeMenu();
                handleCreateNewSession();
              }}
              className={MENU_ITEM_CLASS}
            >
              <span>{t.newProject}</span>
              <span className="text-[11px] text-[var(--text-tertiary)] font-mono tabular-nums shrink-0">Ctrl+Shift+N</span>
            </button>

            <button
              type="button"
              onClick={() => {
                closeMenu();
                handleCreateNewFile();
              }}
              className={MENU_ITEM_CLASS}
            >
              <span>{t.newMarkdown}</span>
              <span className="text-[11px] text-[var(--text-tertiary)] font-mono tabular-nums shrink-0">Ctrl+N</span>
            </button>

            <div className={MENU_DIVIDER_CLASS} />

            <button
              type="button"
              onClick={() => {
                closeMenu();
                handleTriggerOpenLocalFile();
              }}
              className={MENU_ITEM_CLASS}
            >
              <span>{t.openLocalFile}</span>
              <span className="text-[11px] text-[var(--text-tertiary)] font-mono tabular-nums shrink-0">Ctrl+O</span>
            </button>

            <button
              type="button"
              onClick={() => {
                closeMenu();
                handleTriggerDocImport();
              }}
              className={MENU_ITEM_CLASS}
            >
              <span>{t.importDocuments}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                closeMenu();
                handleSaveDocument();
              }}
              className={MENU_ITEM_CLASS}
            >
              <span>{t.saveDocument}</span>
              <span className="text-[11px] text-[var(--text-tertiary)] font-mono tabular-nums shrink-0">Ctrl+S</span>
            </button>

            {/* Export submenu */}
            <div
              className="relative"
              onMouseEnter={() => { if (windowWidth >= 768) setActiveSubmenu('export'); }}
              onMouseLeave={() => { if (windowWidth >= 768) setActiveSubmenu(null); }}
            >
              <button type="button" onClick={() => setActiveSubmenu(windowWidth < 768 && activeSubmenu === 'export' ? null : 'export')} aria-expanded={activeSubmenu === 'export'} className="w-full flex items-center justify-between gap-6 px-2.5 py-1.5 rounded text-[13px] text-[var(--text-secondary)] hover:bg-white/[0.06] hover:text-[var(--text-main)] text-left cursor-pointer transition-colors">
                <span>{t.exportOther}</span>
                <ChevronRight className="w-3.5 h-3.5 text-[var(--text-tertiary)] shrink-0" />
              </button>

              {activeSubmenu === 'export' && (
                <div className={SUBMENU_POPOVER_CLASS}>
                  <button
                    type="button"
                    onClick={() => {
                      closeMenu();
                      handleSaveAsFile('markdown');
                    }}
                    className={MENU_ITEM_CLASS}
                  >
                    <span>{t.markdownDocument}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      closeMenu();
                      handleSaveAsFile('html');
                    }}
                    className={MENU_ITEM_CLASS}
                  >
                    <span>{t.htmlDocument}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      closeMenu();
                      handleSaveAsFile('txt');
                    }}
                    className={MENU_ITEM_CLASS}
                  >
                    <span>{t.textFile}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      closeMenu();
                      handleSaveAsFile('json');
                    }}
                    className={MENU_ITEM_CLASS}
                  >
                    <span>{t.jsonData}</span>
                  </button>
                  <div className={MENU_DIVIDER_CLASS} />
                  <button
                    type="button"
                    onClick={() => {
                      closeMenu();
                      handleExportPdf();
                    }}
                    className={MENU_ITEM_CLASS}
                  >
                    <span>{t.pdfDocument}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      closeMenu();
                      handleExportDocx();
                    }}
                    className={MENU_ITEM_CLASS}
                  >
                    <span>{t.wordDocument}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      closeMenu();
                      handleExportPptx();
                    }}
                    className={MENU_ITEM_CLASS}
                  >
                    <span>{t.slides}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      closeMenu();
                      handleExportCsv();
                    }}
                    className={MENU_ITEM_CLASS}
                  >
                    <span>{t.spreadsheet}</span>
                  </button>
                </div>
              )}
            </div>

            <div className={MENU_DIVIDER_CLASS} />

            <button
              type="button"
              onClick={() => {
                closeMenu();
                setIsWorkspaceModalOpen(true);
              }}
              className={MENU_ITEM_CLASS}
            >
              <span>{t.workspaceIntegration}</span>
              <span className="text-[11px] text-[var(--text-tertiary)] shrink-0">{activeWorkspace?.type || t.local}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                closeMenu();
                handleOpenGoogleDrive();
              }}
              className={MENU_ITEM_CLASS}
            >
              <span>Google Drive</span>
              {googleUser && <span className="text-[11px] text-emerald-400 shrink-0">{t.connected}</span>}
            </button>

            <button
              type="button"
              onClick={() => {
                closeMenu();
                setIsTrashOpen(true);
              }}
              className={MENU_ITEM_CLASS}
            >
              <span>{t.openTrash}</span>
              {trashSessionsCount > 0 && (
                <span className="text-[11px] text-[var(--text-tertiary)] shrink-0">{t.count(trashSessionsCount)}</span>
              )}
            </button>

            {currentActiveFile && (
              <button
                type="button"
                onClick={() => {
                  closeMenu();
                  handleDeleteFile(currentActiveFile);
                }}
                className="w-full flex items-center justify-between gap-6 px-2.5 py-1.5 rounded text-[13px] hover:bg-rose-950/40 hover:text-rose-300 text-left text-rose-400 transition-colors cursor-pointer"
              >
                <span>{t.currentFileDelete}</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* 2. Edit */}
      <div className="relative">
        <button
          type="button"
          onClick={() => handleMenuClick('edit')}
          onMouseEnter={() => handleMenuHover('edit')}
          aria-expanded={activeMenu === 'edit'}
          className={`max-md:w-full max-md:text-left h-7 px-2.5 inline-flex items-center rounded transition-colors duration-150 ${
            activeMenu === 'edit'
              ? 'bg-white/[0.08] text-[var(--text-main)] font-medium'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-main)] hover:bg-white/[0.04]'
          }`}
        >
          {t.edit}
        </button>

        {activeMenu === 'edit' && (
          <div
            className={MENU_POPOVER_CLASS}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => {
                closeMenu();
                handleCopyToClipboard();
              }}
              className={MENU_ITEM_CLASS}
            >
              <span>{t.copyBody}</span>
              <span className="text-[11px] text-[var(--text-tertiary)] font-mono tabular-nums shrink-0">Ctrl+A, Ctrl+C</span>
            </button>

            <button
              type="button"
              onClick={() => {
                closeMenu();
                handleFormatDocument();
              }}
              className={MENU_ITEM_CLASS}
            >
              <span>{t.formatMarkdown}</span>
              <span className="text-[11px] text-[var(--text-tertiary)] font-mono tabular-nums shrink-0">Alt+Shift+F</span>
            </button>

            <div className={MENU_DIVIDER_CLASS} />

            <button
              type="button"
              onClick={() => {
                closeMenu();
                setIsPromptLibraryModalOpen(true);
              }}
              className={MENU_ITEM_CLASS}
            >
              <span>{t.promptLibrary}</span>
              <span className="text-[11px] text-[var(--text-tertiary)] font-mono tabular-nums shrink-0">Alt+P</span>
            </button>

            <button
              type="button"
              onClick={() => {
                closeMenu();
                handleClearChat();
              }}
              className={MENU_ITEM_CLASS}
            >
              <span>{t.clearChat}</span>
              {messagesCount > 0 && (
                <span className="text-[11px] text-[var(--text-tertiary)] shrink-0">{t.count(messagesCount)}</span>
              )}
            </button>
          </div>
        )}
      </div>

      {/* 3. View */}
      <div className="relative">
        <button
          type="button"
          onClick={() => handleMenuClick('view')}
          onMouseEnter={() => handleMenuHover('view')}
          aria-expanded={activeMenu === 'view'}
          className={`max-md:w-full max-md:text-left h-7 px-2.5 inline-flex items-center rounded transition-colors duration-150 ${
            activeMenu === 'view'
              ? 'bg-white/[0.08] text-[var(--text-main)] font-medium'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-main)] hover:bg-white/[0.04]'
          }`}
        >
          {t.view}
        </button>

        {activeMenu === 'view' && (
          <div
            className={MENU_POPOVER_CLASS}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => {
                closeMenu();
                setIsSection1Collapsed((prev: boolean) => !prev);
              }}
              className={MENU_ITEM_CLASS}
            >
              <span>{t.leftChatPanel}</span>
              <span className="text-[11px] text-[var(--text-tertiary)] shrink-0">{isSection1Collapsed ? t.hide : t.show}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                closeMenu();
                setIsSection3Collapsed((prev: boolean) => !prev);
              }}
              className={MENU_ITEM_CLASS}
            >
              <span>{t.rightExplorerPanel}</span>
              <span className="text-[11px] text-[var(--text-tertiary)] shrink-0">{isSection3Collapsed ? t.hide : t.show}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                closeMenu();
                setIsTocOpen((prev: boolean) => !prev);
              }}
              className={MENU_ITEM_CLASS}
            >
              <span>{t.documentToc}</span>
              <span className="text-[11px] text-[var(--text-tertiary)] shrink-0">{isTocOpen ? t.open : t.closed}</span>
            </button>

            {setShowLineNumbers && (
              <button
                id="view-menu-toggle-line-numbers"
                type="button"
                onClick={() => {
                  closeMenu();
                  setShowLineNumbers((prev: boolean) => !prev);
                }}
                className={MENU_ITEM_CLASS}
              >
                <span>줄 번호 표시</span>
                <span className="text-[11px] text-[var(--text-tertiary)] shrink-0">
                  {showLineNumbers ? t.show : t.hide}
                </span>
              </button>
            )}

            {setShowIndentGuides && (
              <button
                id="view-menu-toggle-indent-guides"
                type="button"
                onClick={() => {
                  closeMenu();
                  setShowIndentGuides((prev: boolean) => !prev);
                }}
                className={MENU_ITEM_CLASS}
              >
                <span>들여쓰기 안내선</span>
                <span className="text-[11px] text-[var(--text-tertiary)] shrink-0">
                  {showIndentGuides ? t.show : t.hide}
                </span>
              </button>
            )}

            {setShowStickyScroll && (
              <button
                id="view-menu-toggle-sticky-scroll"
                type="button"
                onClick={() => {
                  closeMenu();
                  setShowStickyScroll((prev: boolean) => !prev);
                }}
                className={MENU_ITEM_CLASS}
              >
                <span>고정 스크롤</span>
                <span className="text-[11px] text-[var(--text-tertiary)] shrink-0">
                  {showStickyScroll ? t.show : t.hide}
                </span>
              </button>
            )}

            {onOpenQuickJump && (
              <>
                <button
                  id="view-menu-jump-line"
                  type="button"
                  onClick={() => {
                    closeMenu();
                    onOpenQuickJump('line');
                  }}
                  className={MENU_ITEM_CLASS}
                >
                  <span>줄 번호로 이동</span>
                  <span className="text-[10px] font-mono text-[var(--text-tertiary)] shrink-0">Ctrl+G</span>
                </button>
                <button
                  id="view-menu-jump-page"
                  type="button"
                  onClick={() => {
                    closeMenu();
                    onOpenQuickJump('page');
                  }}
                  className={MENU_ITEM_CLASS}
                >
                  <span>페이지로 이동</span>
                  <span className="text-[10px] font-mono text-[var(--text-tertiary)] shrink-0">Ctrl+Shift+G</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => {
                closeMenu();
                applyDefaultPanelsForCurrentDevice();
              }}
              className={MENU_ITEM_CLASS}
            >
              <span>{t.restoreLayout}</span>
            </button>

            <div className={MENU_DIVIDER_CLASS} />

            <div className={MENU_HEADER_CLASS}>
              {t.editorViewMode}
            </div>

            {[
              { id: 'wysiwyg', label: t.wysiwygEditor },
              { id: 'vibe-canvas', label: t.vibeCanvas },
            ].map((tab) => {
              const normalizedActiveTab =
                editorTab === 'vibe' || editorTab === 'vibe-canvas'
                  ? 'vibe-canvas'
                  : 'wysiwyg';
              const isSelected = normalizedActiveTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    closeMenu();
                    onUpdateSessionEditorTab(tab.id as any);
                  }}
                  className={isSelected ? MENU_ITEM_ACTIVE_CLASS : MENU_ITEM_CLASS}
                >
                  <span>{tab.label}</span>
                  {isSelected && <Check className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" />}
                </button>
              );
            })}

            <div className={MENU_DIVIDER_CLASS} />

            <div className={MENU_HEADER_CLASS}>
              {t.fontSize}
            </div>

            <div className="flex items-center justify-between px-2.5 py-1">
              <button
                type="button"
                onClick={handleEditorZoomOut}
                className="h-7 w-7 inline-flex items-center justify-center hover:bg-white/[0.06] text-[var(--text-secondary)] hover:text-[var(--text-main)] rounded transition-colors cursor-pointer"
                title={t.decreaseFont}
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="text-[var(--text-secondary)] font-mono tabular-nums text-[11px]">
                {editorFontSize === 'sm' ? '14px' : editorFontSize === 'md' ? '16px' : editorFontSize === 'lg' ? '18px' : '20px'}
              </span>
              <button
                type="button"
                onClick={handleEditorZoomIn}
                className="h-7 w-7 inline-flex items-center justify-center hover:bg-white/[0.06] text-[var(--text-secondary)] hover:text-[var(--text-main)] rounded transition-colors cursor-pointer"
                title={t.increaseFont}
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </div>

            {(['sm', 'md', 'lg', 'xl'] as const).map((size) => (
              <button
                key={size}
                type="button"
                onClick={() => {
                  closeMenu();
                  handleQuickFontSize(size);
                }}
                className={editorFontSize === size ? MENU_ITEM_ACTIVE_CLASS : MENU_ITEM_CLASS}
              >
                <span>
                  {size === 'sm' ? t.small : size === 'md' ? t.normal : size === 'lg' ? t.large : t.extraLarge}
                </span>
                  {editorFontSize === size && <Check className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" />}
              </button>
            ))}

            <div className={MENU_DIVIDER_CLASS} />

            <button
              type="button"
              onClick={() => {
                closeMenu();
                handleQuickCompactness(preferences?.compactness === 'dense' ? 'spacious' : 'dense');
              }}
              className={MENU_ITEM_CLASS}
            >
              <span>{t.layoutDensity}</span>
              <span className="text-[11px] text-[var(--text-tertiary)] shrink-0">
                {preferences?.compactness === 'dense' ? t.compact : t.spacious}
              </span>
            </button>

            {handleQuickSeasonTheme && (
              <div
                className="relative"
                onMouseEnter={() => { if (windowWidth >= 768) setActiveSubmenu('season-theme'); }}
                onMouseLeave={() => { if (windowWidth >= 768) setActiveSubmenu(null); }}
              >
                <button type="button" onClick={() => setActiveSubmenu(windowWidth < 768 && activeSubmenu === 'season-theme' ? null : 'season-theme')} aria-expanded={activeSubmenu === 'season-theme'} className={MENU_ITEM_CLASS}>
                  <span>{t.seasonTheme}</span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{
                        backgroundColor:
                          SEASON_THEMES[resolveSeasonTheme(preferences?.seasonTheme || 'default')].accentPrimary,
                      }}
                    />
                    <ChevronRight className="w-3.5 h-3.5 text-[var(--text-tertiary)] shrink-0" />
                  </div>
                </button>

                {activeSubmenu === 'season-theme' && (
                  <div className={SUBMENU_POPOVER_CLASS}>
                    {(['default', 'spring', 'summer', 'autumn', 'winter', 'auto'] as SeasonThemeId[]).map((seasonId) => {
                      const activeSeasonSetting = preferences?.seasonTheme || 'default';
                      const isSelected = activeSeasonSetting === seasonId;
                      const swatchColor = SEASON_THEMES[resolveSeasonTheme(seasonId)].accentPrimary;
                      const label = t.seasons[seasonId];
                      return (
                        <button
                          key={seasonId}
                          type="button"
                          onClick={() => {
                            closeMenu();
                            handleQuickSeasonTheme(seasonId);
                          }}
                          className={isSelected ? MENU_ITEM_ACTIVE_CLASS : MENU_ITEM_CLASS}
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: swatchColor }}
                            />
                            <span className="truncate">{label}</span>
                          </span>
                          {isSelected && <Check className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* 4. Tools */}
      <div className="relative">
        <button
          type="button"
          onClick={() => handleMenuClick('tools')}
          onMouseEnter={() => handleMenuHover('tools')}
          aria-expanded={activeMenu === 'tools'}
          className={`max-md:w-full max-md:text-left h-7 px-2.5 inline-flex items-center rounded transition-colors duration-150 ${
            activeMenu === 'tools'
              ? 'bg-white/[0.08] text-[var(--text-main)] font-medium'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-main)] hover:bg-white/[0.04]'
          }`}
        >
          {t.tools}
        </button>

        {activeMenu === 'tools' && (
          <div
            className={MENU_POPOVER_CLASS}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => {
                closeMenu();
                handleOpenSSOTGeneratorModal(activeSessionTitle || 'Main Project');
              }}
              className={MENU_ITEM_CLASS}
            >
              <span>{t.ssotGenerator}</span>
              <span className="text-[11px] text-[var(--text-tertiary)] font-mono tabular-nums shrink-0">Alt+C</span>
            </button>

            <button
              type="button"
              onClick={() => {
                closeMenu();
                setIsSsotAuditorOpen(true);
              }}
              className={MENU_ITEM_CLASS}
            >
              <span>{t.documentAudit}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                closeMenu();
                setIsCouncilModalOpen(true);
              }}
              className={MENU_ITEM_CLASS}
            >
              <span>{t.councilReview}</span>
            </button>

            <div className={MENU_DIVIDER_CLASS} />

            {/* Ghostwriter submenu and toggle */}
            <div
              className="relative"
              onMouseEnter={() => { if (windowWidth >= 768) setActiveSubmenu('ghost-writer'); }}
              onMouseLeave={() => { if (windowWidth >= 768) setActiveSubmenu(null); }}
            >
              <div
                onClick={() => {
                  closeMenu();
                  const isOff = !ghostWriterLevel || ghostWriterLevel === 'off';
                  const nextLevel = isOff ? '50' : 'off';
                  handleQuickGhostWriter(nextLevel);
                  showToast(
                    isOff ? t.ghostWriterOn : t.ghostWriterOff,
                    'info'
                  );
                }}
                className="w-full flex items-center justify-between gap-6 px-2.5 py-1.5 rounded text-[13px] text-[var(--text-secondary)] hover:bg-white/[0.06] hover:text-[var(--text-main)] text-left cursor-pointer transition-colors"
              >
                <div className="flex items-center gap-2">
                  <span>{t.ghostWriter}</span>
                  <span className="text-[11px] text-[var(--text-tertiary)] font-mono tabular-nums">
                    {ghostWriterLevel && ghostWriterLevel !== 'off' ? t.enabled : t.disabled}
                  </span>
                </div>
                <ChevronRight className="w-3.5 h-3.5 text-[var(--text-tertiary)] shrink-0" />
              </div>

              {activeSubmenu === 'ghost-writer' && (
                <div className={SUBMENU_POPOVER_CLASS}>
                  <button
                    type="button"
                    onClick={() => {
                      closeMenu();
                      handleQuickGhostWriter('off');
                      showToast(t.ghostWriterOff, 'info');
                    }}
                    className={!ghostWriterLevel || ghostWriterLevel === 'off' ? MENU_ITEM_ACTIVE_CLASS : MENU_ITEM_CLASS}
                  >
                    <span>{t.turnOff}</span>
                    {(!ghostWriterLevel || ghostWriterLevel === 'off') && (
                      <Check className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      closeMenu();
                      handleQuickGhostWriter('50');
                      showToast(t.ghostWriterOn, 'info');
                    }}
                    className={ghostWriterLevel && ghostWriterLevel !== 'off' ? MENU_ITEM_ACTIVE_CLASS : MENU_ITEM_CLASS}
                  >
                    <span>{t.turnOn}</span>
                    {ghostWriterLevel && ghostWriterLevel !== 'off' && (
                      <Check className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" />
                    )}
                  </button>
                </div>
              )}
            </div>

            <div className={MENU_DIVIDER_CLASS} />

            <button
              type="button"
              onClick={() => {
                closeMenu();
                if (pdfViewerRef?.current?.triggerOptimize) {
                  pdfViewerRef.current.triggerOptimize();
                } else {
                  showToast(t.pdfViewerRequired, 'info');
                }
              }}
              className={MENU_ITEM_CLASS}
            >
              <span>{t.pdfOptimize}</span>
            </button>
          </div>
        )}
      </div>

      {/* 5. Settings */}
      <div className="relative">
        <button
          type="button"
          onClick={() => handleMenuClick('settings')}
          onMouseEnter={() => handleMenuHover('settings')}
          aria-expanded={activeMenu === 'settings'}
          className={`max-md:w-full max-md:text-left h-7 px-2.5 inline-flex items-center rounded transition-colors duration-150 ${
            activeMenu === 'settings'
              ? 'bg-white/[0.08] text-[var(--text-main)] font-medium'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-main)] hover:bg-white/[0.04]'
          }`}
        >
          {t.settings}
        </button>

        {activeMenu === 'settings' && (
          <div
            className={MENU_POPOVER_CLASS}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => {
                closeMenu();
                setPreferencesInitialTab('general');
                setIsPreferencesModalOpen(true);
              }}
              className={MENU_ITEM_CLASS}
            >
              <span>{t.preferences}</span>
              <span className="text-[11px] text-[var(--text-tertiary)] font-mono tabular-nums shrink-0">Ctrl+,</span>
            </button>

            <button
              type="button"
              onClick={() => {
                closeMenu();
                setPreferencesInitialTab('ai-engine');
                setIsPreferencesModalOpen(true);
              }}
              className={MENU_ITEM_CLASS}
            >
              <span>{t.aiEngine}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                closeMenu();
                setPreferencesInitialTab('storage');
                setIsPreferencesModalOpen(true);
              }}
              className={MENU_ITEM_CLASS}
            >
              <span>{t.storageBackup}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                closeMenu();
                setPreferencesInitialTab('security');
                setIsPreferencesModalOpen(true);
              }}
              className={MENU_ITEM_CLASS}
            >
              <span>{t.securityPin}</span>
            </button>

            <div className={MENU_DIVIDER_CLASS} />

            <button
              type="button"
              onClick={() => {
                closeMenu();
                lockNow();
              }}
              className="w-full flex items-center justify-between gap-6 px-2.5 py-1.5 rounded text-[13px] hover:bg-amber-950/40 hover:text-amber-300 text-left text-amber-400 transition-colors cursor-pointer"
            >
              <span>{t.lockWorkspace}</span>
            </button>
          </div>
        )}
      </div>

      {/* 6. Help */}
      <div className="relative">
        <button
          type="button"
          onClick={() => handleMenuClick('help')}
          onMouseEnter={() => handleMenuHover('help')}
          aria-expanded={activeMenu === 'help'}
          className={`max-md:w-full max-md:text-left h-7 px-2.5 inline-flex items-center rounded transition-colors duration-150 ${
            activeMenu === 'help'
              ? 'bg-white/[0.08] text-[var(--text-main)] font-medium'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-main)] hover:bg-white/[0.04]'
          }`}
        >
          {t.help}
        </button>

        {activeMenu === 'help' && (
          <div
            className={MENU_POPOVER_CLASS}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => {
                closeMenu();
                setIsShortcutsModalOpen(true);
              }}
              className={MENU_ITEM_CLASS}
            >
              <span>{t.shortcuts}</span>
              <span className="text-[11px] text-[var(--text-tertiary)] font-mono tabular-nums shrink-0">Ctrl+/</span>
            </button>

            <button
              type="button"
              onClick={() => {
                closeMenu();
                handleOpenFile('welcome.md');
              }}
              className={MENU_ITEM_CLASS}
            >
              <span>{t.startGuide}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                closeMenu();
                handleOpenFile('ai_guide.md');
              }}
              className={MENU_ITEM_CLASS}
            >
              <span>{t.aiGuide}</span>
            </button>

            <div className={MENU_DIVIDER_CLASS} />

            <button
              type="button"
              onClick={() => {
                closeMenu();
                setIsAboutModalOpen(true);
              }}
              className={MENU_ITEM_CLASS}
            >
              <span>{t.about}</span>
              <span className="text-[11px] text-[var(--text-tertiary)] font-mono tabular-nums shrink-0">v0.1.0</span>
            </button>
          </div>
        )}
      </div>
          </div>
        </>
      )}
    </div>
  );
};
