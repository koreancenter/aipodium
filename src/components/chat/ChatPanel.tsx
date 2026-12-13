/**
 * - Real-time streaming AI message list view
 * - Auto-scroll management with user scroll-up lock/release
 * - Bottom-Flush UniversalPromptInput
 */

import React, { useRef, useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  User,
  ArrowDown,
  Link2,
  FileText,
  Ghost,
  Globe,
  Loader2,
  ChevronRight,
  MessageSquare,
  Quote,
  SquarePen,
  X
} from 'lucide-react';
import type {
  ChatMessage,
  ChatAttachment,
  GhostWriterLevel,
  MentionItem,
  EditorSelectionContext,
  SessionRewriteHistoryItem,
} from '../../types';
import { AiMessageBubble } from '../AiMessageBubble';
import { WebLlmBanner } from '../WebLlmBanner';
import { UniversalPromptInput } from './UniversalPromptInput';
import { AIThinkingIndicator } from './AIThinkingIndicator';
import { WEB_LLM_MODEL_ID, WEB_LLM_MODEL_DISPLAY_NAME } from '../../utils/webllmService';

import { useTranslation } from '../../context/LanguageContext';

export interface ChatActivityRailProps {
  onOpen: () => void;
  isEngineActive?: boolean;
  className?: string;
}

export const ChatActivityRail: React.FC<ChatActivityRailProps> = ({
  onOpen,
  isEngineActive = true,
  className = ''
}) => {
  const { t: dict } = useTranslation();
  const t = dict.core.chat;

  return (
    <div
      id="chat-activity-rail"
      className={`w-10 shrink-0 bg-[var(--bg-surface)] season-shell border-r border-white/[0.07] flex flex-col items-center py-3 justify-between z-20 select-none transition-all duration-200 h-full ${className}`}
    >
      {/* Top item: Clean ghost button with MessageSquare */}
      <div className="flex flex-col items-center gap-3">
        <button
          type="button"
          id="chat-rail-open-btn"
          onClick={onOpen}
          className="p-2 rounded-md hover:bg-white/[0.06] text-[var(--text-secondary)] hover:text-[var(--text-main)] transition-colors cursor-pointer"
          title={t.open}
          aria-label={t.open}
        >
          <MessageSquare className="w-4 h-4" />
        </button>
      </div>

      {/* Bottom item: Active engine status indicator dot */}
      <div className="flex flex-col items-center gap-2 pb-1" title={t.engineActive}>
        <span
          className={`w-2 h-2 rounded-full ${
            isEngineActive ? 'bg-[var(--secondary-accent)]' : 'bg-[#475569]'
          }`}
        />
      </div>
    </div>
  );
};

export interface ChatPanelProps {
  // Project Drawer slot & Container
  projectDrawer?: React.ReactNode;
  children?: React.ReactNode;
  isProjectDrawerOpen?: boolean;
  onToggleProjectDrawer?: () => void;
  headerLeft?: React.ReactNode;
  headerRight?: React.ReactNode;
  header?: React.ReactNode;
  onNewChat?: () => void;


  // Session & Message Data
  activeSessionId: string;
  sessionTitle?: string;
  messages: ChatMessage[];
  isAiLoading: boolean;

  // Prompt Input & Attachments
  chatInput: string;
  onChatInputChange: (val: string) => void;
  chatAttachments: ChatAttachment[];
  onRemoveAttachment: (id: string) => void;
  onAddAttachment: (att: ChatAttachment) => void;
  onAddFiles?: (files: FileList | File[]) => void;
  onSendMessage: (overrideText?: string, meta?: any) => void;
  selectedContext?: string | null;
  editorSelection?: EditorSelectionContext | null;
  onClearEditorSelection?: () => void;

  // Message & Rewrite History Actions
  onSendToEditor: (text: string) => void;
  onDiff: (text: string, model?: string) => void;
  sessionRewriteHistory?: SessionRewriteHistoryItem[];
  onApplyRewrite?: (historyOrMsgId: string, rewrittenText: string) => void;
  onRevertRewrite?: (historyOrMsgId: string, previousText?: string) => void;
  onActionChipClick?: (chipType: string) => void;
  onOpenSettings?: (tab?: string) => void;
  onTranslate?: (msgId: string, text: string) => Promise<string> | void;
  onToast: (msg: string, type?: 'info' | 'warn' | 'error' | 'success') => void;

  // Mentions
  allMentionItems?: MentionItem[];
  renderFormattedMessageText?: (text: string) => React.ReactNode;

  // Engine & Model State
  selectedModel: string;
  onSelectModel: (model: string) => void;
  selectedMultiModels: string[];
  onSelectMultiModels: (models: string[]) => void;
  mode: 'single' | 'multi' | 'routing';
  onModeChange: (mode: 'single' | 'multi' | 'routing') => void;
  availableChatModels: any[];
  provider: 'cloud' | 'local-pc' | 'local-server' | string;
  activeProvider?: 'webllm' | 'cloud' | 'local-pc' | string;
  onSelectProvider: (provider: any) => void;
  onRefreshOllama?: () => Promise<void>;
  localEndpointAddress?: string;
  onSelectDefaultLocalTag?: (tag: string) => void;
  onOpenRoleModal?: () => void;
  apiKeys?: Record<string, string>;
  onModelSelectorOpenChange?: (isOpen: boolean) => void;
  isOnboardingMode?: boolean;

  // WebLLM State
  webllmProgress?: {
    isSupported?: boolean;
    isLoading: boolean;
    isReady: boolean;
    progressText: string;
    progressPercent?: number;
  };
  onStartWebLlmDownload?: () => void;
  isWebLlmBannerDismissed?: boolean;
  onDismissWebLlmBanner?: () => void;

  // Ghost Writer State
  ghostWriterLevel?: GhostWriterLevel;
  ghostTargetEnglish?: string;
  ghostTemplateText?: string;
  ghostUserInput?: string;
  ghostShowFullAnswer?: boolean;
  isGhostLoading?: boolean;
  onGenerateGhostText?: () => void;
  onGhostUserInputChange?: (val: string) => void;
  onGhostInputKeyDown?: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  onSendGhostMessage?: () => void;
  onSetGhostTargetEnglish?: (val: string) => void;
  onSetGhostTemplateText?: (val: string) => void;
  onSetGhostUserInput?: (val: string) => void;
  onSetGhostShowFullAnswer?: (val: boolean) => void;

  // Focus & Ref
  chatInputRef?: React.RefObject<HTMLTextAreaElement | null>;
  onInputFocus?: () => void;
  className?: string;

  // Collapsible Activity Rail Support
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
}

export const ChatPanel: React.FC<ChatPanelProps> = ({
  projectDrawer,
  children,
  isProjectDrawerOpen,
  onToggleProjectDrawer,
  headerLeft,
  headerRight,
  header,
  onNewChat,

  activeSessionId,
  sessionTitle,
  messages,
  isAiLoading,
  chatInput,
  onChatInputChange,
  chatAttachments,
  onRemoveAttachment,
  onAddAttachment,
  onAddFiles,
  onSendMessage,
  selectedContext,
  editorSelection,
  onClearEditorSelection,
  onSendToEditor,
  onDiff,
  onApplyRewrite,
  onRevertRewrite,
  onActionChipClick,
  onOpenSettings,
  onTranslate,
  onToast,
  allMentionItems = [],
  renderFormattedMessageText = (t) => t,
  selectedModel,
  onSelectModel,
  selectedMultiModels,
  onSelectMultiModels,
  mode,
  onModeChange,
  availableChatModels,
  provider,
  activeProvider,
  onSelectProvider,
  onRefreshOllama,
  localEndpointAddress,
  onSelectDefaultLocalTag,
  onOpenRoleModal,
  apiKeys,
  onModelSelectorOpenChange,
  isOnboardingMode = false,
  webllmProgress,
  onStartWebLlmDownload,
  isWebLlmBannerDismissed = false,
  onDismissWebLlmBanner,
  ghostWriterLevel = 'off',
  ghostTargetEnglish = '',
  ghostTemplateText = '',
  ghostUserInput = '',
  ghostShowFullAnswer = false,
  isGhostLoading = false,
  onGenerateGhostText,
  onGhostUserInputChange,
  onGhostInputKeyDown,
  onSendGhostMessage,
  onSetGhostTargetEnglish,
  onSetGhostTemplateText,
  onSetGhostUserInput,
  onSetGhostShowFullAnswer,
  chatInputRef,
  onInputFocus,
  className = '',
  isCollapsed = false,
  onToggleCollapse,
}) => {
  const { t: dict, language } = useTranslation();
  const t = dict.core.chat;

  const chatContainerRef = useRef<HTMLDivElement>(null);
  const isUserScrolledUpRef = useRef<boolean>(false);
  const [isScrolledUp, setIsScrolledUp] = useState<boolean>(false);
  const prevScrollMetaRef = useRef<{ sessionId: string; count: number }>({
    sessionId: activeSessionId,
    count: messages.length,
  });

  // Smart Auto scroll chat: locks to bottom during generation, releases if user scrolls up
  const handleChatScroll = useCallback(() => {
    const container = chatContainerRef.current;
    if (!container) return;
    const distanceFromBottom = container.scrollHeight - container.scrollTop - container.clientHeight;
    if (distanceFromBottom > 40) {
      isUserScrolledUpRef.current = true;
      setIsScrolledUp(true);
    } else {
      isUserScrolledUpRef.current = false;
      setIsScrolledUp(false);
    }
  }, []);

  const scrollToChatBottom = useCallback((smooth = false) => {
    const container = chatContainerRef.current;
    if (!container) return;
    if (smooth) {
      container.scrollTo({ top: container.scrollHeight, behavior: 'smooth' });
    } else {
      container.scrollTop = container.scrollHeight;
    }
  }, []);

  useEffect(() => {
    const container = chatContainerRef.current;
    const prev = prevScrollMetaRef.current;
    const isSameSession = prev.sessionId === activeSessionId;
    const hasNewMessages = isSameSession && messages.length > prev.count;
    const lastMsg = messages[messages.length - 1];
    const isNewInlineResult = Boolean(
      hasNewMessages && lastMsg?.sender === 'ai' && (lastMsg.originalText || lastMsg.rewriteHistory)
    );

    prevScrollMetaRef.current = {
      sessionId: activeSessionId,
      count: messages.length,
    };

    if (!container) return;

    if (isNewInlineResult) {
      isUserScrolledUpRef.current = false;
      setIsScrolledUp(false);
      requestAnimationFrame(() => {
        scrollToChatBottom(true);
      });
      return;
    }

    if (!isUserScrolledUpRef.current) {
      if (hasNewMessages && !isAiLoading) {
        requestAnimationFrame(() => {
          scrollToChatBottom(true);
        });
      } else {
        container.scrollTop = container.scrollHeight;
      }
    }
  }, [messages, isAiLoading, activeSessionId, scrollToChatBottom]);

  if (isCollapsed) {
    return (
      <ChatActivityRail
        onOpen={onToggleCollapse || (() => {})}
        isEngineActive={!isAiLoading}
        className={className}
      />
    );
  }

  return (
    <div className={`flex-1 flex flex-row min-w-0 bg-transparent relative overflow-hidden h-full ${className}`}>
      {/* Confined Project Drawer Container / Aside (full height, beside Chat column) */}
      {(projectDrawer || children) && (
        <div className="relative shrink-0 h-full z-20 flex">
          {projectDrawer || children}
          {/* Bookmark tab protruding from the drawer's right edge: always visible */}
          {projectDrawer && onToggleProjectDrawer && (
            <button
              type="button"
              id="project-drawer-edge-tab"
              onClick={onToggleProjectDrawer}
              className={`absolute left-full top-12 w-4 h-12 flex items-center justify-center rounded-r-md border border-l-0 transition-colors duration-200 cursor-pointer hover:w-5 ${
                isProjectDrawerOpen
                  ? 'bg-[var(--bg-editor)] border-white/[0.08] text-[var(--accent-primary)]'
                  : 'bg-[var(--bg-elevated)] border-white/[0.07] text-[var(--text-muted)] hover:text-[var(--text-main)] hover:border-white/[0.14]'
              }`}
              title={t.toggleProjectDrawer}
              aria-label={t.toggleProjectDrawer}
              aria-pressed={!!isProjectDrawerOpen}
            >
              <ChevronRight className={`w-3 h-3 transition-transform duration-[350ms] ease-[cubic-bezier(0.16,1,0.3,1)] ${isProjectDrawerOpen ? 'rotate-180' : 'rotate-0'}`} />
            </button>
          )}
        </div>
      )}

      {/* Chat Column: 36px Header + Scrollable Messages + Scoped UniversalPromptInput */}
      <div className="flex-1 min-w-0 h-full flex flex-col relative overflow-hidden">
        {/* Top Header: 36px (h-9) aligned across all 3 workbench panes */}
        {header !== undefined ? header : (
          <div className="h-9 border-b border-[var(--border-hairline)] bg-[var(--bg-sidebar)] season-shell px-3 flex items-center justify-between shrink-0 select-none">
            <div className="flex items-center gap-1.5 min-w-0">
              {headerLeft}
              <span className="text-[13px] font-medium text-[var(--text-main)] truncate">
                {t.title}
              </span>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {headerRight}
              <button
                type="button"
                id="chat-new-session-btn"
                onClick={() => onNewChat?.()}
                className="p-1 rounded-md hover:bg-white/[0.06] text-[var(--text-secondary)] hover:text-[var(--text-main)] transition-colors cursor-pointer"
                title={t.newChat}
                aria-label={t.newChat}
              >
                <SquarePen className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Middle Message Viewport */}
        <div className="flex-1 min-h-0 relative flex flex-col overflow-hidden">
          {/* Scrollable Message List View */}
          <div
            id="chat-messages"
            ref={chatContainerRef}
            onScroll={handleChatScroll}
            className="flex-1 min-w-0 h-full overflow-y-auto px-4 py-3 flex flex-col select-text custom-scrollbar"
          >
          <AnimatePresence mode="wait">
            <motion.div
              key={activeSessionId}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.15, ease: 'easeOut' }}
              className="flex-1 min-h-full w-full flex flex-col select-text"
            >
              {messages.length === 0 ? (
                webllmProgress?.isLoading ? (
                  <div
                    id="webllm-chat-download-progress"
                    className="w-full max-w-md mx-auto my-auto flex flex-col items-center justify-center text-center px-0 py-8 select-none animate-in fade-in duration-200"
                  >
                    <div className="w-12 h-12 rounded-full bg-white/[0.04] border border-white/[0.08] flex items-center justify-center mb-4 text-[var(--accent-primary)]">
                      <Loader2 className="w-6 h-6 animate-spin text-[var(--accent-primary)]" />
                    </div>
                    <h3 className="text-[13px] font-semibold text-[var(--text-main)] mb-1">
                      {t.downloadTitle}
                    </h3>
                    <p className="text-[13px] text-[var(--text-secondary)] mb-5 leading-relaxed break-keep">
                      {t.downloadDescription}
                    </p>

                    {/* 0~100% 게이지 바 */}
                    <div className="w-full bg-[var(--bg-editor)] border border-white/[0.07] rounded-full h-2 overflow-hidden mb-2.5">
                      <div
                        className="bg-[var(--accent-primary)] h-full w-full rounded-full origin-left transition-transform duration-200 ease-out"
                        style={{ transform: `scaleX(${Math.max(0.02, Math.min(1, (webllmProgress.progressPercent ?? 0) / 100))})` }}
                      />
                    </div>

                    <div className="flex items-center justify-between w-full text-[11px] text-[var(--text-secondary)] font-mono tabular-nums">
                      <span className="truncate max-w-[75%] text-left text-[11px]" title={webllmProgress.progressText}>
                        {webllmProgress.progressText || t.downloadProgress}
                      </span>
                      <span className="font-bold text-[var(--accent-primary)] text-[11px] shrink-0">
                        {webllmProgress.progressPercent ?? 0}%
                      </span>
                    </div>
                    <div className="mt-3 text-[11px] text-[var(--text-muted)] font-mono tabular-nums">
                      {t.memoryRecommendation}
                    </div>
                  </div>
                ) : (
                  <div className="w-full max-w-md mx-auto my-auto flex flex-col justify-center px-0 py-8 select-none">
                    <p className="w-full text-[13px] font-semibold text-[var(--text-main)] break-keep">{t.startConversation}</p>
                    <p className="w-full text-[13px] text-[var(--text-secondary)] mt-1.5 leading-relaxed break-keep">{t.supportedTasks}</p>
                    <ul className="w-full mt-5 border-t border-white/[0.06]">
                      {t.starterActions.map((action: string) => (
                        <li key={action} className="w-full border-b border-white/[0.06]">
                          <button
                            type="button"
                            onClick={() => onSendMessage(action)}
                            className="w-full text-left py-2 text-[13px] text-[var(--text-secondary)] hover:text-[var(--text-main)] hover:bg-white/[0.04] transition cursor-pointer break-keep"
                          >
                            {action}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )
              ) : (
                <div className="w-full max-w-2xl mx-auto space-y-3">
                  {webllmProgress?.isLoading && (
                    <div className="p-3 bg-[var(--bg-editor)] border border-white/[0.07] rounded-lg select-none mb-3">
                      <div className="flex items-center justify-between text-xs mb-1.5">
                        <span className="flex items-center gap-1.5 text-[var(--text-main)] font-medium">
                          <Loader2 className="w-3.5 h-3.5 text-[var(--accent-primary)] animate-spin" />
                          {t.downloading}
                        </span>
                        <span className="font-mono font-bold text-[var(--accent-primary)]">
                          {webllmProgress.progressPercent ?? 0}%
                        </span>
                      </div>
                      <div className="w-full bg-[var(--bg-main)] border border-white/[0.07] rounded-full h-1.5 overflow-hidden">
                        <div
                          className="bg-[var(--accent-primary)] h-full w-full rounded-full origin-left transition-transform duration-200 ease-out"
                          style={{ transform: `scaleX(${Math.max(0.02, Math.min(1, (webllmProgress.progressPercent ?? 0) / 100))})` }}
                        />
                      </div>
                    </div>
                  )}
                  {messages.map((msg) =>
                  msg.sender === 'ai' ? (
                    <div key={msg.id} id={`chat-msg-${msg.id}`}>
                      <AiMessageBubble
                        msg={msg}
                        language={language}
                        selectedModel={
                          selectedModel === WEB_LLM_MODEL_ID
                            ? WEB_LLM_MODEL_DISPLAY_NAME
                            : isOnboardingMode
                            ? t.onboardingAssistant
                            : selectedModel
                        }
                        onCopy={(text) => {
                          navigator.clipboard.writeText(text);
                          onToast(t.copySuccess);
                        }}
                        onDiff={(text, model) => {
                          onDiff(text, model);
                        }}
                        onSendToEditor={(text) => onSendToEditor(text)}
                        onApplyRewrite={onApplyRewrite}
                        onRevertRewrite={onRevertRewrite}
                        onActionChipClick={(chipType) => onActionChipClick?.(chipType)}
                        onOpenSettings={(tab) => onOpenSettings?.(tab)}
                        onTranslate={onTranslate}
                      />
                    </div>
                  ) : (
                    <div key={msg.id} id={`chat-msg-${msg.id}`} className="flex gap-2.5 items-start select-text justify-end">
                      <div className="min-w-0 rounded-lg p-3 text-[13px] leading-relaxed space-y-2 select-text cursor-text bg-[var(--bg-elevated)] border border-white/[0.07] text-[var(--text-main)] max-w-[85%]">
                        {/* Attachment Rendering */}
                        {msg.attachments && msg.attachments.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 pt-0.5 border-b border-white/[0.07] pb-1.5 select-none">
                            {msg.attachments.map((att) => (
                              <div
                                key={att.id}
                                className="rounded-md overflow-hidden border border-white/[0.07] bg-[var(--bg-surface)] p-1 flex items-center gap-1.5 max-w-full"
                              >
                                {att.type === 'image' && att.url ? (
                                  <img
                                    src={att.url}
                                    alt={att.name}
                                    className="max-h-36 rounded border border-white/[0.07] object-cover"
                                  />
                                ) : att.type === 'link' ? (
                                  <div className="flex min-w-0 max-w-full items-center gap-1 px-1 text-[0.6875rem] text-[var(--text-main)] font-mono">
                                    <Link2 className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" />
                                    <span className="min-w-0 flex-1 truncate font-medium">{att.name}</span>
                                    <span className="shrink-0 text-[0.625rem] text-[var(--text-secondary)]">({att.size})</span>
                                  </div>
                                ) : (
                                  <div className="flex min-w-0 max-w-full items-center gap-1.5 px-1 text-[0.6875rem] text-[var(--text-main)] font-mono">
                                    <FileText className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" />
                                    <span className="min-w-0 flex-1 truncate font-medium">{att.name}</span>
                                    <span className="shrink-0 text-[0.625rem] text-[var(--text-secondary)]">({att.size})</span>
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        )}

                        {/* Ghost Writer Level Indicator */}
                        {msg.ghostWriterLevel && msg.ghostWriterLevel !== 'off' && (
                          <div className="flex flex-col gap-1 pb-1.5 mb-1.5 border-b border-white/[0.07] select-none">
                            <div className="flex items-center justify-between gap-2 text-[0.625rem]">
                              <span className="inline-flex items-center gap-1.5 font-medium text-[var(--secondary-accent)] text-[0.625rem]">
                                <Ghost className="w-3 h-3 text-[var(--secondary-accent)]" />
                                Ghost Writer {msg.ghostWriterLevel}%
                              </span>
                              <span className="text-[0.625rem] text-[var(--accent-primary)] font-mono flex items-center gap-1">
                                <Globe className="w-3 h-3 text-[var(--accent-primary)]" />
                                {t.englishPrompt}
                              </span>
                            </div>
                            {msg.originalText && msg.originalText !== msg.text && (
                              <div className="text-[0.6875rem] text-[var(--text-secondary)] flex items-start gap-1 font-sans pt-0.5">
                                <span className="font-medium text-[var(--text-muted)] shrink-0">{t.koreanOriginal}</span>
                                <span className="italic text-[var(--text-main)]">{msg.originalText}</span>
                              </div>
                            )}
                          </div>
                        )}

                        {msg.selectionContext?.text && (
                          <div className="bg-[var(--bg-editor)] border border-white/[0.07] rounded-md px-2.5 py-1.5 text-[0.6875rem] text-[var(--text-secondary)] space-y-1">
                            <div className="flex items-center gap-1.5 text-[0.625rem] text-[var(--text-main)] font-medium">
                              <Quote className="w-3 h-3 text-[var(--accent-primary)] shrink-0" />
                              <span>{t.selectionContextLabel}</span>
                              {msg.selectionContext.fileName && (
                                <span className="min-w-0 flex-1 font-mono text-[var(--text-secondary)] truncate">
                                  {msg.selectionContext.fileName}
                                </span>
                              )}
                            </div>
                            <div className="text-[var(--text-secondary)] whitespace-pre-wrap line-clamp-3 font-sans leading-snug">
                              {msg.selectionContext.text}
                            </div>
                          </div>
                        )}

                        <div className="whitespace-pre-wrap font-sans space-y-1 select-text cursor-text selection:bg-[var(--selection-bg)] selection:text-[var(--selection-text)]">
                          {renderFormattedMessageText(msg.text)}
                        </div>
                      </div>

                      <div className="w-6 h-6 rounded-md bg-[var(--bg-editor)] border border-white/[0.07] flex items-center justify-center text-[var(--text-secondary)] text-xs shrink-0 mt-0.5 select-none">
                        <User className="w-3.5 h-3.5" />
                      </div>
                    </div>
                  )
                )}
                  {/* Minimalist AI Thinking State (Zero decorative icons, subtle shimmer) */}
                  {isAiLoading && !messages.some((m) => m.isStreaming) && (
                    <div className="py-1 select-none">
                      <AIThinkingIndicator isThinking={true} language={language} />
                    </div>
                  )}
                </div>
              )}

              {/* Thinking indicator when starting a conversation from empty state */}
              {messages.length === 0 && isAiLoading && (
                <div className="w-full max-w-2xl mx-auto py-1 select-none">
                  <AIThinkingIndicator isThinking={true} language={language} />
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Floating Scroll to Bottom Button */}
        {isScrolledUp && (
          <button
            type="button"
            onClick={() => {
              isUserScrolledUpRef.current = false;
              setIsScrolledUp(false);
              scrollToChatBottom(true);
            }}
            className="absolute bottom-4 right-6 z-20 flex items-center gap-1.5 px-3 h-7 rounded bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-[0.6875rem] text-[var(--text-secondary)] hover:text-[var(--text-main)] transition-colors cursor-pointer group select-none"
          >
            <ArrowDown className="w-3 h-3 text-[var(--accent-primary)] group-hover:translate-y-0.5 transition-transform" />
            <span>{t.scrollDown}</span>
          </button>
        )}
      </div>

        {/* Persistently Mounted Bottom UniversalPromptInput scoped inside ChatPanel's column */}
        <UniversalPromptInput
          className="relative z-30 w-full shrink-0 border-t border-white/[0.07]"
          chatInput={chatInput}
          onChatInputChange={onChatInputChange}
          chatAttachments={chatAttachments}
          onRemoveAttachment={onRemoveAttachment}
          onAddAttachment={onAddAttachment}
          onAddFiles={onAddFiles}
          onSendMessage={onSendMessage}
          isAiLoading={isAiLoading}
          selectedContext={selectedContext}
          editorSelection={editorSelection}
          onClearEditorSelection={onClearEditorSelection}
          allMentionItems={allMentionItems}
          selectedModel={selectedModel}
          onSelectModel={onSelectModel}
          selectedMultiModels={selectedMultiModels}
          onSelectMultiModels={onSelectMultiModels}
          mode={mode}
          onModeChange={onModeChange}
          availableChatModels={availableChatModels}
          provider={provider}
          onSelectProvider={onSelectProvider}
          onRefreshOllama={onRefreshOllama}
          localEndpointAddress={localEndpointAddress}
          onSelectDefaultLocalTag={onSelectDefaultLocalTag}
          onOpenRoleModal={onOpenRoleModal}
          onOpenSettings={onOpenSettings}
          apiKeys={apiKeys}
          onModelSelectorOpenChange={onModelSelectorOpenChange}
          ghostWriterLevel={ghostWriterLevel}
          ghostTargetEnglish={ghostTargetEnglish}
          ghostTemplateText={ghostTemplateText}
          ghostUserInput={ghostUserInput}
          ghostShowFullAnswer={ghostShowFullAnswer}
          isGhostLoading={isGhostLoading}
          onGenerateGhostText={onGenerateGhostText}
          onGhostUserInputChange={onGhostUserInputChange}
          onGhostInputKeyDown={onGhostInputKeyDown}
          onSendGhostMessage={onSendGhostMessage}
          onSetGhostTargetEnglish={onSetGhostTargetEnglish}
          onSetGhostTemplateText={onSetGhostTemplateText}
          onSetGhostUserInput={onSetGhostUserInput}
          onSetGhostShowFullAnswer={onSetGhostShowFullAnswer}
          onToast={onToast}
          onFocus={onInputFocus}
          chatInputRef={chatInputRef}
        />
      </div>
    </div>
  );
};
