import React, { useState, useEffect, useRef, useCallback, memo } from 'react';
import { TextFloatingBubbleMenu, TextFormatAction } from './TextFloatingBubbleMenu';
import type { LexicalEditorRef, ActiveEditorFormats } from './LexicalEditorEngine';
import type { PaperLayoutSettings } from './PaperLayoutConfig';
import type { EditorLocationInfo } from './lexical/LineGutterPlugin';
import type { QuickJumpMode } from './lexical/QuickJumpPlugin';
import { getTextareaSelectionCoordinates } from '../../utils/caretCoordinates';
import { getModelDisplayName } from '../../config/models.config';
import {
  executeInlineAiTextEdit,
  isTranslationEditPrompt,
  sanitizeAiTextEditReply,
} from '../../services/editorAiService';
import type { EditorSelectionContext } from '../../types';
import { useLanguage } from '../../context/LanguageContext';
import { useOptionalEditorEventBus } from '../../context/EditorEventBusContext';
import { getEditorTranslations } from '../../locales/editorLocale';

const LexicalEditorEngine = React.lazy(() =>
  import('./LexicalEditorEngine').then((module) => ({ default: module.LexicalEditorEngine }))
);

export { isTranslationEditPrompt, sanitizeAiTextEditReply };

export interface OptimizedEditorProps {
  value: string;
  onChange: (newValue: string) => void;
  onFocus?: () => void;
  onSelectionChange?: (selection: EditorSelectionContext | null) => void;
  onActiveFormatsChange?: (formats: ActiveEditorFormats) => void;
  editorRef?: React.RefObject<HTMLTextAreaElement | null>;
  tiptapRef?: React.Ref<LexicalEditorRef>;
  placeholder?: string;
  editorTab: 'wysiwyg' | 'vibe-canvas' | 'edit' | 'split' | 'preview';
  renderMarkdownToHtml?: (md: string) => string;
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
  activeProvider?: 'cloud' | 'local-pc' | 'local-server' | 'webllm';
  localEndpoint?: string;
  selectedModel?: string;
  onOpenInlineModelSettings?: () => void;
  cloudApiKey?: string;
  apiKeys?: Record<string, string>;
  onToast?: (message: string, type?: 'info' | 'warn' | 'error' | 'success') => void;
}

export const OptimizedEditor: React.FC<OptimizedEditorProps> = memo(({
  value,
  onChange,
  onFocus,
  onSelectionChange,
  onActiveFormatsChange,
  editorRef: externalRef,
  tiptapRef,
  placeholder,
  editorTab,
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
  activeProvider: propActiveProvider,
  localEndpoint: propLocalEndpoint,
  selectedModel: propSelectedModel,
  onOpenInlineModelSettings,
  cloudApiKey: propCloudApiKey,
  apiKeys: propApiKeys,
  onToast,
}) => {
  const [localValue, setLocalValue] = useState(value);
  const internalRef = useRef<HTMLTextAreaElement>(null);
  const refToUse = externalRef || internalRef;
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const { language } = useLanguage();
  const et = getEditorTranslations(language);
  const eventBus = useOptionalEditorEventBus();

  const [textBubblePos, setTextBubblePos] = useState<{ top: number; left: number }>({ top: 0, left: 0 });
  const [isTextBubbleVisible, setIsTextBubbleVisible] = useState(false);
  const [selectedText, setSelectedText] = useState('');
  const [isAiTextLoading, setIsAiTextLoading] = useState(false);
  const activeSelectionRangeRef = useRef<{ start: number; end: number; text: string } | null>(null);

  useEffect(() => {
    setLocalValue(value);
  }, [value]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const debouncedOnChange = useCallback(
    (newValue: string) => {
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        onChange(newValue);
      }, 120);
    },
    [onChange]
  );

  const handleAiTextEdit = useCallback(
    async (prompt: string, explicitTargetText?: string): Promise<string | false> => {
      const textarea = refToUse.current;
      let targetText = explicitTargetText ?? '';
      let selStart = 0;
      let selEnd = 0;

      if (!explicitTargetText && textarea) {
        selStart = textarea.selectionStart;
        selEnd = textarea.selectionEnd;
        if (selEnd > selStart) {
          targetText = localValue.slice(selStart, selEnd);
        } else if (activeSelectionRangeRef.current) {
          selStart = activeSelectionRangeRef.current.start;
          selEnd = activeSelectionRangeRef.current.end;
          targetText = activeSelectionRangeRef.current.text;
        }
      }

      if (!targetText.trim()) {
        onToast?.(et.errNoText, 'warn');
        return false;
      }

      setIsAiTextLoading(true);
      try {
        const result = await executeInlineAiTextEdit(prompt, targetText, {
          activeProvider: propActiveProvider,
          localEndpoint: propLocalEndpoint,
          selectedModel: propSelectedModel,
          cloudApiKey: propCloudApiKey,
          apiKeys: propApiKeys,
          errNoReply: et.errNoReply,
        });

        if (!result) {
          onToast?.(et.errNoReply, 'error');
          return false;
        }

        // If called from LexicalEditorEngine (explicitTargetText provided), return string directly
        if (explicitTargetText !== undefined) {
          return result;
        }

        // Otherwise apply directly to the code textarea
        const nextVal = localValue.slice(0, selStart) + result + localValue.slice(selEnd);
        setLocalValue(nextVal);
        onChange(nextVal);
        setIsTextBubbleVisible(false);
        eventBus?.emit('editor:rewrite-applied', {
          originalText: targetText,
          rewrittenText: result,
          prompt,
          mode: 'edit',
          createdAt: Date.now(),
        });
        return result;
      } catch (err: any) {
        onToast?.(err?.message || et.bubble.aiError, 'error');
        return false;
      } finally {
        setIsAiTextLoading(false);
      }
    },
    [
      refToUse,
      localValue,
      onChange,
      onToast,
      et,
      propActiveProvider,
      propLocalEndpoint,
      propSelectedModel,
      propCloudApiKey,
      propApiKeys,
      eventBus,
    ]
  );

  const updateCodeSelection = useCallback(
    (text: string, selStart: number, selEnd: number) => {
      const hasSel = selEnd > selStart;
      const selText = hasSel ? text.slice(selStart, selEnd) : '';
      const textarea = refToUse.current;

      if (hasSel && selText.trim()) {
        activeSelectionRangeRef.current = { start: selStart, end: selEnd, text: selText };
        setSelectedText(selText);
        onSelectionChange?.({
          text: selText,
          from: selStart,
          to: selEnd,
          startOffset: selStart,
          endOffset: selEnd,
          blockType: 'codeBlock',
          mode: 'edit',
          updatedAt: Date.now(),
        });

        if (textarea) {
          const coords = getTextareaSelectionCoordinates(textarea, selStart, selEnd);
          let bubbleTop = coords.top - 44;
          if (bubbleTop < 6) bubbleTop = coords.bottom + 8;
          const clampedTop = Math.max(4, Math.min(textarea.clientHeight - 44, bubbleTop));
          const maxLeft = Math.max(8, textarea.clientWidth - 460);
          const clampedLeft = Math.max(8, Math.min(maxLeft, coords.left - 220));
          setTextBubblePos({ top: clampedTop, left: clampedLeft });
          setIsTextBubbleVisible(coords.bottom >= 0 && coords.top <= textarea.clientHeight + 40);
        }
      } else {
        activeSelectionRangeRef.current = null;
        setSelectedText('');
        setIsTextBubbleVisible(false);
        if (!textarea || document.activeElement === textarea) {
          onSelectionChange?.(null);
        }
      }
    },
    [refToUse, onSelectionChange]
  );

  const handleApplyCodeFormat = useCallback(
    (action: TextFormatAction) => {
      const textarea = refToUse.current;
      if (!textarea) return;
      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      const sel = localValue.slice(start, end);
      let wrapped = sel;
      if (action === 'bold') wrapped = `**${sel}**`;
      else if (action === 'italic') wrapped = `*${sel}*`;
      else if (action === 'strikethrough') wrapped = `~~${sel}~~`;
      else if (action === 'code') wrapped = `\`${sel}\``;
      else if (action === 'codeblock') wrapped = `\`\`\`\n${sel}\n\`\`\``;
      const nextVal = localValue.slice(0, start) + wrapped + localValue.slice(end);
      setLocalValue(nextVal);
      onChange(nextVal);
    },
    [refToUse, localValue, onChange]
  );

  const trimmed = (localValue || '').trim();
  const isHtmlDoc =
    trimmed.startsWith('<!DOCTYPE') ||
    trimmed.startsWith('<html') ||
    (trimmed.startsWith('<div') && trimmed.includes('class="sheet-card"'));

  // 1. HTML document iframe preview (only for .html artifacts, NOT Markdown viewer)
  if (editorTab === 'preview' && isHtmlDoc) {
    return (
      <iframe
        id="html-preview-frame"
        srcDoc={localValue}
        title="Interactive Document Preview"
        style={{ background: 'var(--bg-editor)' }}
        className="w-full h-full border-none"
        sandbox="allow-scripts allow-modals"
      />
    );
  }

  // 2. Lexical Editor Engine: '대화 에디터' (memo) and '바이브 캔버스' (vibe-canvas)
  if (editorTab === 'wysiwyg' || editorTab === 'vibe-canvas' || editorTab === 'preview' || editorTab === 'split') {
    const lexicalMode: 'memo' | 'vibe-canvas' = editorTab === 'vibe-canvas' ? 'vibe-canvas' : 'memo';
    return (
      <React.Suspense
        fallback={
          <div className="flex-1 min-h-0 flex items-center justify-center text-xs text-[var(--text-tertiary)]">
            편집기 불러오는 중...
          </div>
        }
      >
        <LexicalEditorEngine
          ref={tiptapRef}
          value={localValue}
          editorMode={lexicalMode}
          onChange={(newMd) => {
            setLocalValue(newMd);
            onChange(newMd);
          }}
          onFocus={onFocus}
          onSelectionChange={(sel) => {
            if (sel && sel.text.trim()) {
              onSelectionChange?.({
                text: sel.text,
                from: sel.from,
                to: sel.to,
                startOffset: sel.from,
                endOffset: sel.to,
                blockType: sel.blockType || 'paragraph',
                mode: lexicalMode === 'vibe-canvas' ? 'vibe-canvas' : 'wysiwyg',
                updatedAt: Date.now(),
              });
            } else {
              onSelectionChange?.(null);
            }
          }}
          onActiveFormatsChange={onActiveFormatsChange}
          onAiEditText={(prompt, targetText) => handleAiTextEdit(prompt, targetText)}
          onAiEditApplied={(info) => {
            eventBus?.emit('editor:rewrite-applied', {
              ...info,
              mode: lexicalMode === 'vibe-canvas' ? 'vibe-canvas' : 'wysiwyg',
              createdAt: Date.now(),
            });
          }}
          isAiLoading={isAiTextLoading}
          activeModelLabel={getModelDisplayName(propSelectedModel || 'gemini-2.5-flash')}
          onOpenModelSettings={onOpenInlineModelSettings}
          onToast={onToast}
          placeholder={placeholder}
          fontSize={fontSize}
          fontFamily={fontFamily}
          lineHeight={lineHeight}
          canvasWidth={canvasWidth}
          paperLayout={paperLayout}
          showOutline={showOutline}
          onCloseOutline={onCloseOutline}
          showMinimap={showMinimap}
          typewriterScroll={typewriterScroll}
          isFindReplaceOpen={isFindReplaceOpen}
          onOpenFindReplace={onOpenFindReplace}
          onCloseFindReplace={onCloseFindReplace}
          showLineNumbers={showLineNumbers}
          showIndentGuides={showIndentGuides}
          showStickyScroll={showStickyScroll}
          quickJumpMode={quickJumpMode}
          onOpenQuickJump={onOpenQuickJump}
          onCloseQuickJump={onCloseQuickJump}
          onLocationChange={onLocationChange}
        />
      </React.Suspense>
    );
  }

  // 3. Plain Source Code Editor (strictly for code files opened from local folders via editorTab === 'edit')
  return (
    <div
      style={{ background: 'var(--bg-editor)' }}
      className="relative w-full h-full flex flex-col overflow-hidden"
    >
      <div className="w-full h-full flex flex-col max-w-5xl mx-auto px-8 py-6 relative flex-1 min-h-0">
        <textarea
          id="source-code-editor"
          ref={refToUse}
          value={localValue}
          onFocus={(e) => {
            onFocus?.();
            updateCodeSelection(localValue, e.currentTarget.selectionStart, e.currentTarget.selectionEnd);
          }}
          onChange={(e) => {
            const nextVal = e.target.value;
            setLocalValue(nextVal);
            debouncedOnChange(nextVal);
          }}
          onKeyUp={(e) => updateCodeSelection(localValue, e.currentTarget.selectionStart, e.currentTarget.selectionEnd)}
          onMouseUp={(e) => updateCodeSelection(localValue, e.currentTarget.selectionStart, e.currentTarget.selectionEnd)}
          onSelect={(e) => updateCodeSelection(localValue, e.currentTarget.selectionStart, e.currentTarget.selectionEnd)}
          placeholder={placeholder || '코드를 입력하세요...'}
          spellCheck={false}
          style={{
            background: 'var(--bg-editor)',
            color: 'var(--text-main)',
            fontSize: fontSize ? `${fontSize}px` : '13px',
            lineHeight: 1.6,
          }}
          className="w-full flex-1 font-mono resize-none border-none focus:outline-none selection:bg-[var(--selection-bg)] selection:text-[var(--selection-text)] placeholder:opacity-40 whitespace-pre overflow-auto custom-scrollbar"
        />

        {isTextBubbleVisible && (
          <TextFloatingBubbleMenu
            position={textBubblePos}
            selectedText={selectedText}
            onApplyFormat={handleApplyCodeFormat}
            onCleanText={() => {}}
            onClose={() => setIsTextBubbleVisible(false)}
            onAiEditText={(prompt) => handleAiTextEdit(prompt).then((r) => r !== false)}
            onToast={onToast}
            isAiLoading={isAiTextLoading}
            activeModelLabel={getModelDisplayName(propSelectedModel || 'gemini-2.5-flash')}
            onOpenModelSettings={onOpenInlineModelSettings}
          />
        )}
      </div>
    </div>
  );
});

OptimizedEditor.displayName = 'OptimizedEditor';
