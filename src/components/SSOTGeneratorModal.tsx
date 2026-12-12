import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  X,
  ChevronDown,
  Check,
  Paperclip,
  AtSign,
  Loader2
} from 'lucide-react';
import { convertDocumentToMarkdown } from '../services/documentConverterService';
import { DEFAULT_FALLBACK_MODELS } from '../config/models.config';
import { WEB_LLM_MODEL_ID } from '../utils/webllmService';
import { BaseModal } from './ui/BaseModal';
import { useTranslation } from '../context/LanguageContext';
import { getDocModalsTranslations } from '../locales/docModalsLocale';
import { getActiveLanguage } from '../locales/language';

export interface SSOTGeneratorConfig {
  selectedFolder: string;
  selectedFiles: string[];
  designTone: 'professional' | 'minimal' | 'technical' | string;
  docTitle: string;
  autoGenerateWithAi?: boolean;
  instruction?: string;
  templateDoc?: string;
  templateMarkdownContent?: string;
  model?: string;
  provider?: 'cloud' | 'local-pc' | 'webllm' | string;
  apiKey?: string;
  apiKeys?: Record<string, string>;
  ollamaEndpoint?: string;
  sourceContent?: string;
  chatContext?: string;
}

export type VibeCanvasConfig = SSOTGeneratorConfig;

export interface ModelOption {
  id: string;
  name: string;
  desc?: string;
  group: 'cloud' | 'local';
}

export interface GenericChatMessage {
  role?: string;
  sender?: string;
  content?: string;
  text?: string;
  [key: string]: any;
}

export interface GenericChatSession {
  id: string;
  title?: string;
  messages?: GenericChatMessage[];
  [key: string]: any;
}

export interface SSOTGeneratorModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialFolder?: string;
  availableFolders: string[];
  filesByFolder: Record<string, string[]>;
  availableTemplates?: string[];
  onGenerate: (config: SSOTGeneratorConfig) => void;
  availableModels?: ModelOption[];
  currentModel?: string;
  selectedModel?: string;
  currentProvider?: string;
  provider?: 'cloud' | 'local-pc' | 'webllm';
  apiKeys?: Record<string, string>;
  ollamaEndpoint?: string;
  onModelChange?: (modelId: string) => void;
  files?: Record<string, string>;
  editorContent?: string;
  sessions?: GenericChatSession[];
  activeSessionId?: string;
  onToast?: (message: string, type?: 'info' | 'success' | 'warn' | 'warning' | 'error') => void;
}

export function resolveSSOTProvider(params: {
  selectedModelId: string;
  modelOptions?: ModelOption[];
  activeProvider?: 'cloud' | 'local-pc' | 'webllm' | string;
}): 'cloud' | 'local-pc' | 'webllm' {
  const { selectedModelId, modelOptions = [], activeProvider = 'cloud' } = params;
  const selectedModelObj = modelOptions.find((m) => m.id === selectedModelId);

  if (selectedModelId === WEB_LLM_MODEL_ID || selectedModelObj?.id === WEB_LLM_MODEL_ID) {
    return 'webllm';
  }
  if (selectedModelObj?.group === 'local') {
    return 'local-pc';
  }
  if (activeProvider === 'local-pc' || activeProvider === 'webllm') {
    return activeProvider;
  }
  return 'cloud';
}

export function resolveSSOTSourceContext(params: {
  selectedFiles?: string[];
  availableFiles?: string[];
  files?: Record<string, string>;
  editorContent?: string;
  sessions?: GenericChatSession[];
  activeSessionId?: string;
}): { sourceContent: string; chatContext: string; isValid: boolean; errorMessage?: string } {
  const selectedFiles = params.selectedFiles || [];
  const files = params.files || {};
  const editorContent = params.editorContent || '';
  const sessions = params.sessions || [];
  const activeSessionId = params.activeSessionId;

  let sourceContent = '';
  if (selectedFiles.length > 0) {
    sourceContent = selectedFiles.map((fn) => `### File: ${fn}\n${files[fn] || ''}`).join('\n\n');
  } else if (editorContent && editorContent.trim().length > 0) {
    sourceContent = `### Active Editor Content:\n${editorContent.trim()}`;
  }

  const activeSession = sessions.find((s) => s.id === activeSessionId) || sessions[0];
  const chatContext = activeSession?.messages
    ?.filter((m) => m.role === 'assistant' || m.sender === 'ai')
    ?.map((m) => m.content || m.text || '')
    ?.filter(Boolean)
    ?.join('\n\n') || '';

  const isValid = Boolean(sourceContent.trim() || chatContext.trim());
  return {
    sourceContent,
    chatContext,
    isValid,
    errorMessage: isValid ? undefined : getDocModalsTranslations(getActiveLanguage()).generator.noContent
  };
}

interface MentionItem {
  id: string;
  label: string;
  tag: string;
  desc: string;
}

export const getVendorForModel = (modelId: string): string => {
  const m = (modelId || '').toLowerCase();
  if (m.startsWith('gpt-') || m.startsWith('o3-') || m.includes('openai')) return 'openai';
  if (m.startsWith('claude-') || m.includes('anthropic')) return 'anthropic';
  if (m.startsWith('deepseek-') || m.includes('deepseek')) return 'deepseek';
  if (m.startsWith('llama-') || m.startsWith('groq-') || m.includes('groq')) return 'groq';
  if (m.includes('qwen') || m.includes('webllm')) return 'webllm';
  if (m.includes(':') || m.includes('ollama')) return 'ollama';
  return 'gemini';
};

export function isModelConnected(
  model: ModelOption & { hasApiKey?: boolean; vendor?: string },
  keys: Record<string, string> = {}
): boolean {
  if (model.group === 'local') {
    return true;
  }
  const vendor = model.vendor || getVendorForModel(model.id);
  if (vendor === 'gemini') {
    return true; // Gemini is built-in default engine
  }
  const key = keys[vendor]?.trim() || (model as any).hasApiKey;
  return Boolean(key);
}

const DEFAULT_FALLBACK_MODEL_OPTIONS: ModelOption[] = DEFAULT_FALLBACK_MODELS
  .filter((m) => isModelConnected(m as any, {}))
  .map((m) => ({
    id: m.id,
    name: m.name,
    desc: m.desc || '',
    group: m.group
  }));

const DEFAULT_MODEL_ID = DEFAULT_FALLBACK_MODELS[0]?.id || 'gemini-2.5-flash';

// Clean sanitized helper for filenames without consecutive underscores
const sanitizeFolderName = (name: string, defaultFile: string, suffix: string): string => {
  if (!name) return defaultFile;
  const clean = name
    .trim()
    .replace(/[^\w가-힣\s-]/g, '')
    .replace(/[\s_-]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return clean ? `${clean}_${suffix}` : defaultFile;
};

export const SSOTGeneratorModal: React.FC<SSOTGeneratorModalProps> = ({
  isOpen,
  onClose,
  initialFolder = '',
  availableFolders,
  filesByFolder,
  onGenerate,
  availableModels,
  currentModel,
  selectedModel,
  currentProvider,
  provider,
  apiKeys = {},
  ollamaEndpoint,
  onModelChange,
  files = {},
  editorContent = '',
  sessions = [],
  activeSessionId = '',
  onToast
}) => {
  const { t: { docModals: { generator: t } } } = useTranslation();
  const activeSelectedModel = selectedModel || currentModel;
  const activeProvider = provider || (currentProvider as ('cloud' | 'local-pc' | 'webllm')) || 'cloud';

  const [selectedFolder, setSelectedFolder] = useState<string>('');
  const [docBaseName, setDocBaseName] = useState<string>(t.defaultFile);
  const [selectedFiles, setSelectedFiles] = useState<string[]>([]);
  const [showFilePicker, setShowFilePicker] = useState<boolean>(false);
  const [customPrompt, setCustomPrompt] = useState<string>('');

  // Attached Template State (Word, Excel, PPT, PDF, Markdown, Text)
  const [templateFileName, setTemplateFileName] = useState<string>('');
  const [templateMarkdownContent, setTemplateMarkdownContent] = useState<string>('');
  const [isParsingTemplate, setIsParsingTemplate] = useState<boolean>(false);
  const [parsingError, setParsingError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // AI Model Selection State
  const [selectedModelId, setSelectedModelId] = useState<string>(() => activeSelectedModel || DEFAULT_MODEL_ID);
  const [isModelDropdownOpen, setIsModelDropdownOpen] = useState<boolean>(false);
  const modelDropdownRef = useRef<HTMLDivElement | null>(null);

  // Custom Dropdown Open States (matching Main Menu design)
  const [isFolderDropdownOpen, setIsFolderDropdownOpen] = useState<boolean>(false);
  const folderDropdownRef = useRef<HTMLDivElement | null>(null);

  // Mention State
  const [showMentionPopup, setShowMentionPopup] = useState<boolean>(false);
  const [mentionQuery, setMentionQuery] = useState<string>('');
  const [mentionActiveIndex, setMentionActiveIndex] = useState<number>(0);
  const [mentionMatchStart, setMentionMatchStart] = useState<number>(-1);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  // Effective API keys across session and local storage
  const effectiveApiKeys = useMemo<Record<string, string>>(() => {
    let saved: Record<string, string> = {};
    try {
      const sess = sessionStorage.getItem('aipodium_api_keys');
      if (sess) saved = { ...saved, ...JSON.parse(sess) };
    } catch {}
    try {
      const loc = localStorage.getItem('aipodium_api_keys');
      if (loc) saved = { ...saved, ...JSON.parse(loc) };
    } catch {}
    return {
      ...saved,
      ...apiKeys,
    };
  }, [apiKeys]);

  // Dynamically filter models to only those that are actively connected (API key configured or local)
  const connectedModelOptions = useMemo<ModelOption[]>(() => {
    const rawList: (ModelOption & { vendor?: string; hasApiKey?: boolean })[] =
      (availableModels && availableModels.length > 0)
        ? availableModels
        : DEFAULT_FALLBACK_MODEL_OPTIONS;

    // Filter to connected models only
    const filtered = rawList.filter((m) => isModelConnected(m, effectiveApiKeys));

    // If activeSelectedModel is set, ensure it exists in options
    const currentId = activeSelectedModel || selectedModelId;
    if (currentId && !filtered.some((m) => m.id === currentId)) {
      const found = rawList.find((m) => m.id === currentId);
      if (found) {
        filtered.unshift(found);
      }
    }

    return filtered.length > 0
      ? filtered
      : DEFAULT_FALLBACK_MODEL_OPTIONS;
  }, [availableModels, effectiveApiKeys, activeSelectedModel, selectedModelId]);

  const modelOptions = connectedModelOptions;

  // Close custom dropdowns on outside click or Escape key
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (folderDropdownRef.current && !folderDropdownRef.current.contains(e.target as Node)) {
        setIsFolderDropdownOpen(false);
      }
      if (modelDropdownRef.current && !modelDropdownRef.current.contains(e.target as Node)) {
        setIsModelDropdownOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsFolderDropdownOpen(false);
        setIsModelDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  // Initialize or reset state when modal opens
  useEffect(() => {
    if (isOpen) {
      const folder = initialFolder || (availableFolders.length > 0 ? availableFolders[0] : 'Main Project');
      setSelectedFolder(folder);
      const generator = getDocModalsTranslations(getActiveLanguage()).generator;
      setDocBaseName(sanitizeFolderName(folder, generator.defaultFile, generator.fileSuffix));

      const files = folder && filesByFolder[folder] ? filesByFolder[folder] : [];
      setSelectedFiles(files);
      setShowFilePicker(false);

      // Reset template state
      setTemplateFileName('');
      setTemplateMarkdownContent('');
      setIsParsingTemplate(false);
      setParsingError(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }

      // Default Prompt
      setCustomPrompt(generator.defaultPrompt);

      // Bind initial model: activeSelectedModel if connected, or first connected model, or fallback
      const initialModel =
        activeSelectedModel && connectedModelOptions.some((m) => m.id === activeSelectedModel)
          ? activeSelectedModel
          : connectedModelOptions[0]?.id || DEFAULT_MODEL_ID;
      setSelectedModelId(initialModel);

      setIsFolderDropdownOpen(false);
      setIsModelDropdownOpen(false);
      setShowMentionPopup(false);
    }
  }, [isOpen, initialFolder, availableFolders, filesByFolder, activeSelectedModel, connectedModelOptions]);

  // Handle template file upload and client-side conversion
  const handleTemplateFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsParsingTemplate(true);
    setParsingError(null);
    setTemplateFileName(file.name);

    try {
      const result = await convertDocumentToMarkdown(file);
      if (result && result.markdown && result.markdown.trim()) {
        setTemplateMarkdownContent(result.markdown.trim());
      } else {
        throw new Error(t.emptyTemplate);
      }
    } catch (err: any) {
      console.error('Template conversion failed:', err);
      setParsingError(err?.message || t.templateError);
      setTemplateFileName('');
      setTemplateMarkdownContent('');
    } finally {
      setIsParsingTemplate(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  // Remove attached template
  const handleRemoveTemplate = () => {
    setTemplateFileName('');
    setTemplateMarkdownContent('');
    setParsingError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // Trigger @ mention from button
  const handleTriggerMention = () => {
    if (!textareaRef.current) return;
    const cursor = textareaRef.current.selectionStart || customPrompt.length;
    const before = customPrompt.slice(0, cursor);
    const after = customPrompt.slice(cursor);
    const updated = `${before}@${after}`;
    setCustomPrompt(updated);
    setMentionQuery('');
    setMentionMatchStart(cursor);
    setShowMentionPopup(true);
    setMentionActiveIndex(0);
    setTimeout(() => {
      if (textareaRef.current) {
        textareaRef.current.focus();
        textareaRef.current.setSelectionRange(cursor + 1, cursor + 1);
      }
    }, 10);
  };

  // Handle folder change
  const handleFolderChange = (newFolder: string) => {
    setSelectedFolder(newFolder);
    const files = newFolder && filesByFolder[newFolder] ? filesByFolder[newFolder] : [];
    setSelectedFiles(files);
    setDocBaseName(sanitizeFolderName(newFolder, t.defaultFile, t.fileSuffix));
    setIsFolderDropdownOpen(false);
  };

  const handleToggleFile = (fname: string) => {
    setSelectedFiles((prev) =>
      prev.includes(fname) ? prev.filter((f) => f !== fname) : [...prev, fname]
    );
  };

  const currentFolderFiles = selectedFolder && filesByFolder[selectedFolder] ? filesByFolder[selectedFolder] : [];
  const availableFiles = currentFolderFiles;

  const fileMentions: MentionItem[] = currentFolderFiles.map((f) => ({
    id: f,
    label: f,
    tag: `@${f}`,
    desc: t.sourceFile
  }));

  const filteredMentions = mentionQuery
    ? fileMentions.filter((m) =>
        m.label.toLowerCase().includes(mentionQuery.toLowerCase()) ||
        m.tag.toLowerCase().includes(mentionQuery.toLowerCase())
      )
    : fileMentions;

  const handleTextareaChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    const cursor = e.target.selectionStart;
    setCustomPrompt(val);

    const textBeforeCursor = val.slice(0, cursor);
    const atIndex = textBeforeCursor.lastIndexOf('@');

    if (atIndex !== -1 && !/\s/.test(textBeforeCursor.slice(atIndex + 1))) {
      const q = textBeforeCursor.slice(atIndex + 1);
      setMentionQuery(q);
      setMentionMatchStart(atIndex);
      setShowMentionPopup(true);
      setMentionActiveIndex(0);
    } else {
      setShowMentionPopup(false);
    }
  };

  const insertMention = (item: MentionItem) => {
    if (mentionMatchStart === -1 || !textareaRef.current) return;
    const cursor = textareaRef.current.selectionStart;
    const before = customPrompt.slice(0, mentionMatchStart);
    const after = customPrompt.slice(cursor);
    const inserted = `${item.tag} `;
    const updated = before + inserted + after;

    setCustomPrompt(updated);
    setShowMentionPopup(false);

    if (!selectedFiles.includes(item.id)) {
      setSelectedFiles((prev) => [...prev, item.id]);
    }

    setTimeout(() => {
      if (textareaRef.current) {
        textareaRef.current.focus();
        const nextPos = before.length + inserted.length;
        textareaRef.current.setSelectionRange(nextPos, nextPos);
      }
    }, 10);
  };

  const handleTextareaKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (!showMentionPopup || filteredMentions.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setMentionActiveIndex((prev) => (prev + 1) % filteredMentions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setMentionActiveIndex((prev) => (prev - 1 + filteredMentions.length) % filteredMentions.length);
    } else if (e.key === 'Enter' || e.key === 'Tab') {
      e.preventDefault();
      insertMention(filteredMentions[mentionActiveIndex]);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setShowMentionPopup(false);
    }
  };

  const handleGenerate = (e?: React.FormEvent) => {
    if (e) e.preventDefault();

    let sourceContent = '';
    if (selectedFiles.length > 0) {
      sourceContent = selectedFiles.map((fn) => `### File: ${fn}\n${files[fn] || ''}`).join('\n\n');
    } else if (editorContent && editorContent.trim().length > 0) {
      sourceContent = `### Active Editor Content:\n${editorContent.trim()}`;
    }

    const activeSession = sessions.find((s) => s.id === activeSessionId) || sessions[0];
    const chatContext = activeSession?.messages
      ?.filter((m) => m.role === 'assistant' || m.sender === 'ai')
      ?.map((m) => m.content || m.text || '')
      ?.filter(Boolean)
      ?.join('\n\n') || '';

    if (!sourceContent.trim() && !chatContext.trim()) {
      if (onToast) {
        onToast(t.noContent, 'warn');
      }
      return;
    }

    const finalFiles = selectedFiles.length > 0 ? selectedFiles : availableFiles;
    const cleanBase = docBaseName.trim().replace(/\.md$/i, '') || t.defaultFile;
    const finalTitle = `${cleanBase}.md`;

    // Dynamically resolve provider based on selected model and active provider context
    const resolvedProvider = resolveSSOTProvider({
      selectedModelId,
      modelOptions,
      activeProvider
    });

    const vendor = getVendorForModel(selectedModelId);
    const targetApiKey = effectiveApiKeys[vendor] || (vendor === 'gemini' ? (effectiveApiKeys.gemini || '') : '');

    onGenerate({
      selectedFolder: selectedFolder || 'Main Project',
      selectedFiles: finalFiles,
      designTone: 'professional',
      docTitle: finalTitle,
      autoGenerateWithAi: true,
      instruction: customPrompt.trim(),
      templateMarkdownContent: templateMarkdownContent.trim() || undefined,
      model: selectedModelId,
      provider: resolvedProvider,
      apiKey: resolvedProvider === 'cloud' ? targetApiKey : undefined,
      apiKeys,
      ollamaEndpoint: ollamaEndpoint || 'http://localhost:11434',
      sourceContent,
      chatContext
    });
  };

  const handleSubmit = handleGenerate;

  if (!isOpen) return null;

  const folderOptions = Array.from(new Set([selectedFolder, ...availableFolders])).filter(Boolean);

  const selectedModelObj = modelOptions.find((m) => m.id === selectedModelId);

  const cloudModels = modelOptions.filter((m) => m.group === 'cloud');
  const localModels = modelOptions.filter((m) => m.group === 'local');

  return (
    <BaseModal titleId="ssot-generator-title" onClose={onClose} nested className="max-w-[620px] w-full p-6 space-y-4 flex flex-col font-sans">
        {/* Header */}
        <div className="px-6 py-4 bg-[var(--bg-surface)] border-b border-white/[0.07] flex items-center justify-between -mx-6 -mt-6 mb-1 rounded-t-xl">
          <div>
            <h2 id="ssot-generator-title" className="text-sm font-medium text-[var(--text-main)] tracking-tight">
              {t.title}
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              {t.description}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-[var(--text-muted)] hover:text-[var(--text-main)] p-1.5 rounded-md hover:bg-white/[0.06] transition cursor-pointer"
            title={t.close}
            aria-label={t.close}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
          
          {/* Target Folder and Save Filename (1:1 Ratio Grid) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Target Folder */}
            <div className="space-y-1.5 relative" ref={folderDropdownRef}>
              <div className="flex items-center justify-between h-5">
                <label className="text-xs text-[var(--text-muted)] font-medium">
                  {t.folder}
                </label>
                {currentFolderFiles.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowFilePicker((prev) => !prev)}
                    className="text-[0.6875rem] text-[var(--accent-primary)] hover:text-sky-300 font-normal flex items-center gap-0.5 cursor-pointer"
                  >
                    <span>{showFilePicker ? t.hide : t.selectedCount(selectedFiles.length, currentFolderFiles.length)}</span>
                    <ChevronDown className={`w-3 h-3 transition-transform ${showFilePicker ? 'rotate-180' : ''}`} />
                  </button>
                )}
              </div>

              {/* Trigger Button */}
              <button
                type="button"
                onClick={() => {
                  setIsFolderDropdownOpen((prev) => !prev);
                }}
                className="w-full bg-[var(--bg-surface)] border border-white/[0.07] hover:border-white/[0.14] rounded-md px-3 py-1.5 text-xs text-[var(--text-main)] flex items-center justify-between transition-colors cursor-pointer text-left focus:outline-none focus:border-white/[0.16]"
              >
                <span className="truncate font-sans leading-none">
                  {selectedFolder} · {t.fileCount(filesByFolder[selectedFolder]?.length || 0)}
                </span>
                <ChevronDown className={`w-3.5 h-3.5 text-[var(--text-muted)] shrink-0 transition-transform duration-150 ${isFolderDropdownOpen ? 'rotate-180' : ''}`} />
              </button>

              {/* Dropdown Menu (absolute top-full, isolated from layout flow) */}
              {isFolderDropdownOpen && (
                <div className="absolute top-full left-0 w-full z-[var(--z-dropdown)] mt-1.5 shadow-[0_20px_40px_-15px_rgba(0,0,0,0.85)] bg-[var(--bg-elevated)]/95 backdrop-blur-xl border border-white/[0.08] rounded-lg overflow-hidden max-h-48 overflow-y-auto p-1 text-xs text-[var(--text-muted)]">
                  <div className="space-y-0.5">
                    {folderOptions.map((f) => {
                      const isCurrent = f === selectedFolder;
                      const count = filesByFolder[f] ? filesByFolder[f].length : 0;
                      return (
                        <button
                          key={f}
                          type="button"
                          onClick={() => handleFolderChange(f)}
                          className={`w-full px-2.5 py-1.5 rounded-md text-xs flex items-center justify-between transition-colors text-left cursor-pointer ${
                            isCurrent
                              ? 'bg-white/[0.07] text-[var(--text-main)] font-medium'
                              : 'text-[var(--text-muted)] hover:bg-white/[0.05] hover:text-[var(--text-main)]'
                          }`}
                        >
                          <span className="truncate">{f} · {t.fileCount(count)}</span>
                          {isCurrent && <Check className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Save Filename */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between h-5">
                <label className="text-xs text-[var(--text-muted)] font-medium">
                  {t.filename}
                </label>
              </div>
              <div className="flex items-center w-full h-8 bg-[var(--bg-surface)] border border-white/[0.07] rounded-md overflow-hidden focus-within:border-[rgba(var(--accent-rgb),0.45)] transition">
                <input
                  type="text"
                  value={docBaseName}
                  onChange={(e) => setDocBaseName(e.target.value.replace(/\.md$/i, ''))}
                  placeholder={t.defaultFile}
                  className="flex-1 h-full bg-transparent px-2.5 text-xs font-mono text-[var(--text-main)] placeholder:text-[var(--text-tertiary)] focus:outline-none min-w-0"
                />
                <span className="h-full bg-[var(--bg-editor)] border-l border-white/[0.07] px-2 flex items-center text-xs text-[var(--text-muted)] font-mono select-none shrink-0">
                  .md
                </span>
              </div>
            </div>
          </div>

          {/* Collapsible Detailed File Picker */}
          {showFilePicker && currentFolderFiles.length > 0 && (
            <div className="bg-[var(--bg-surface)] border border-white/[0.07] rounded-md p-2.5 space-y-1.5 max-h-28 overflow-y-auto">
              <div className="text-[0.6875rem] text-[var(--text-muted)] font-normal px-0.5">
                {t.chooseFiles}
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {currentFolderFiles.map((file) => {
                  const isChecked = selectedFiles.includes(file);
                  return (
                    <label
                      key={file}
                      className={`flex items-center gap-1.5 p-1.5 rounded-md text-[0.6875rem] border cursor-pointer transition ${
                        isChecked
                          ? 'border-[var(--accent-primary)]/50 bg-[var(--accent-primary)]/15 text-[var(--text-main)]'
                          : 'border-white/[0.07] bg-[var(--bg-editor)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => handleToggleFile(file)}
                        className="rounded-sm border-white/[0.15] bg-[var(--bg-surface)] accent-[var(--accent-primary)] focus:ring-0 w-3 h-3"
                      />
                      <span className="truncate font-mono">{file}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          {/* Prompt & Instructions with Integrated Attachment Bar */}
          <div className="space-y-1.5 relative">
            <div className="flex items-center justify-between">
              <label className="text-xs text-[var(--text-muted)] font-medium">
                {t.instructions}
              </label>
              <span className="text-[0.6875rem] bg-[var(--bg-surface)] text-[var(--accent-primary)] border border-white/[0.07] px-1.5 py-0.5 rounded-sm font-mono select-none">
                {t.mentions}
              </span>
            </div>

            <div className="relative rounded-md border border-white/[0.07] bg-[var(--bg-surface)] focus-within:border-[rgba(var(--accent-rgb),0.45)] transition flex flex-col">
              {/* Textarea */}
              <textarea
                ref={textareaRef}
                value={customPrompt}
                onChange={handleTextareaChange}
                onKeyDown={handleTextareaKeyDown}
                rows={4}
                placeholder={t.promptPlaceholder}
                className="w-full bg-transparent p-3 pb-1 text-xs font-mono text-[var(--text-main)] placeholder:text-[var(--text-tertiary)] focus:outline-none resize-none leading-relaxed min-h-[96px]"
              />

              {/* Integrated Bottom Action Bar */}
              <div className="flex items-center justify-between px-2.5 pb-2 pt-1 border-t border-white/[0.07]">
                <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                  {/* Hidden File Input */}
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.docx,.xlsx,.xls,.pptx,.ppt,.md,.markdown,.txt"
                    onChange={handleTemplateFileUpload}
                    className="hidden"
                  />

                  {/* Paperclip Button */}
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isParsingTemplate}
                    className="p-1 hover:bg-white/[0.06] text-[var(--text-muted)] hover:text-[var(--text-main)] rounded transition flex items-center justify-center cursor-pointer disabled:opacity-50"
                    title={t.attach}
                    aria-label={t.attach}
                  >
                    <Paperclip className="w-3.5 h-3.5" />
                  </button>

                  {/* @ Mention Trigger Button */}
                  <button
                    type="button"
                    onClick={handleTriggerMention}
                    className="p-1 hover:bg-white/[0.06] text-[var(--text-muted)] hover:text-[var(--text-main)] rounded transition flex items-center justify-center cursor-pointer"
                    title={t.mention}
                    aria-label={t.mention}
                  >
                    <AtSign className="w-3.5 h-3.5" />
                  </button>

                  {/* Parsing in progress */}
                  {isParsingTemplate && (
                    <div className="flex items-center gap-1.5 text-[11px] text-[var(--accent-primary)] bg-[var(--accent-primary)]/10 border border-[var(--accent-primary)]/25 px-2 py-0.5 rounded select-none animate-pulse">
                      <Loader2 className="w-3 h-3 animate-spin text-[var(--accent-primary)]" />
                      <span>{t.parsing}</span>
                    </div>
                  )}

                  {/* Parsing complete chip */}
                  {!isParsingTemplate && templateFileName && (
                    <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-main)] bg-[var(--bg-editor)] border border-[var(--border-structural)] px-2 py-0.5 rounded max-w-[360px] select-none">
                      <span className="truncate">{templateFileName} · {t.templateReady}</span>
                      <button
                        type="button"
                        onClick={handleRemoveTemplate}
                        className="text-[var(--text-muted)] hover:text-rose-400 p-0.5 rounded transition cursor-pointer shrink-0"
                        title={t.removeTemplate}
                        aria-label={t.removeTemplate}
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  )}

                  {/* Parsing error notice */}
                  {!isParsingTemplate && parsingError && (
                    <div className="flex items-center gap-1 text-[11px] text-rose-400 bg-rose-500/10 border border-rose-500/20 px-2 py-0.5 rounded select-none">
                      <span className="truncate">{parsingError}</span>
                      <button
                        type="button"
                        onClick={() => setParsingError(null)}
                        aria-label={t.close}
                        className="text-rose-400 hover:text-rose-200 p-0.5 rounded cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Interactive @ Mention Dropdown */}
              {showMentionPopup && filteredMentions.length > 0 && (
                <div className="absolute left-0 bottom-full mb-1 w-full bg-[var(--bg-elevated)]/95 backdrop-blur-xl border border-white/[0.08] rounded-lg shadow-[0_20px_40px_-15px_rgba(0,0,0,0.85)] max-h-48 overflow-y-auto z-[var(--z-dropdown)] p-1 divide-y divide-white/[0.07]">
                  <div className="px-2.5 py-1.5 text-xs font-medium text-[var(--text-muted)] flex items-center justify-between bg-[var(--bg-surface)] rounded-t-md">
                    <span>{t.mentionHelp}</span>
                    <span className="text-xs text-[var(--accent-primary)] font-mono">@{mentionQuery}</span>
                  </div>
                  <div className="py-1 space-y-0.5">
                    {filteredMentions.map((item, idx) => {
                      const isActive = idx === mentionActiveIndex;
                      return (
                        <div
                          key={`file_${item.id}`}
                          onClick={() => insertMention(item)}
                          className={`px-2.5 py-1.5 rounded-md cursor-pointer flex items-center justify-between transition ${
                            isActive
                              ? 'bg-[var(--accent-primary)]/15 text-[var(--text-main)] border border-[var(--accent-primary)]/30'
                              : 'hover:bg-white/[0.06] text-[var(--text-muted)] hover:text-[var(--text-main)]'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0 flex-1">
                            <span className="text-xs font-mono font-medium truncate">
                              {item.tag}
                            </span>
                            <span className="text-[0.6875rem] opacity-70 truncate">
                              {item.label}
                            </span>
                          </div>
                          <span className="text-[0.625rem] opacity-60 ml-2 shrink-0 font-mono">
                            {t.file}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Modal Footer with Model Selector & Action Buttons */}
          <div className="pt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-white/[0.07]">
            {/* Left: Model Selector Trigger & Popover strictly anchored */}
            <div className="flex items-center gap-2">
              <span className="text-xs text-[var(--text-muted)] shrink-0 select-none font-medium">
                {t.model}
              </span>

              <div className="relative" ref={modelDropdownRef}>
                <button
                  type="button"
                  onClick={() => setIsModelDropdownOpen((prev) => !prev)}
                  className="bg-[var(--bg-surface)] border border-white/[0.07] hover:border-white/[0.14] rounded-md px-3 py-1.5 text-xs text-[var(--text-main)] flex items-center justify-between transition-colors cursor-pointer gap-2 max-w-[260px] focus:outline-none"
                >
                  <span className="truncate font-sans font-medium">
                    {selectedModelObj?.name || selectedModelId}
                  </span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/[0.04] border border-white/[0.07] text-[var(--text-muted)] shrink-0 font-medium">
                    {selectedModelObj?.group === 'local' ? t.local : t.cloud}
                  </span>
                  <ChevronDown className={`w-3.5 h-3.5 text-[var(--text-muted)] shrink-0 transition-transform duration-150 ${isModelDropdownOpen ? 'rotate-180' : ''}`} />
                </button>

                {/* Dropdown Options Popup */}
                {isModelDropdownOpen && (
                  <div className="absolute bottom-full left-0 mb-2 w-64 max-h-56 overflow-y-auto bg-[var(--bg-elevated)]/95 backdrop-blur-xl border border-white/[0.08] rounded-lg shadow-[0_20px_40px_-15px_rgba(0,0,0,0.85)] p-1 z-[var(--z-dropdown)]">
                    {cloudModels.length > 0 && (
                      <div className="space-y-0.5 pb-1">
                        <div className="px-2.5 py-1 text-[10px] text-[var(--text-tertiary)] font-medium select-none">
                          {t.cloudModels}
                        </div>
                        <div className="space-y-0.5">
                          {cloudModels.map((m) => {
                            const isSelected = selectedModelId === m.id;
                            return (
                              <button
                                key={m.id}
                                type="button"
                                onClick={() => {
                                  setSelectedModelId(m.id);
                                  onModelChange?.(m.id);
                                  setIsModelDropdownOpen(false);
                                }}
                                className={`w-full px-2.5 py-1.5 rounded-md text-xs flex items-center justify-between transition-colors text-left cursor-pointer ${
                                  isSelected
                                    ? 'bg-white/[0.07] text-[var(--text-main)] font-medium'
                                    : 'text-[var(--text-muted)] hover:bg-white/[0.05] hover:text-[var(--text-main)]'
                                }`}
                              >
                                <span className="truncate">{m.name}</span>
                                {isSelected && <Check className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0 ml-1" />}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {localModels.length > 0 && (
                      <div className={`space-y-0.5 pt-1 ${cloudModels.length > 0 ? 'border-t border-[var(--border-structural)]' : ''}`}>
                        <div className="px-2.5 py-1 text-[10px] text-[var(--text-tertiary)] font-medium select-none">
                          {t.localAi}
                        </div>
                        <div className="space-y-0.5">
                          {localModels.map((m) => {
                            const isSelected = selectedModelId === m.id;
                            return (
                              <button
                                key={m.id}
                                type="button"
                                onClick={() => {
                                  setSelectedModelId(m.id);
                                  onModelChange?.(m.id);
                                  setIsModelDropdownOpen(false);
                                }}
                                className={`w-full px-2.5 py-1.5 rounded-md text-xs flex items-center justify-between transition-colors text-left cursor-pointer ${
                                  isSelected
                                    ? 'bg-white/[0.07] text-[var(--text-main)] font-medium'
                                    : 'text-[var(--text-muted)] hover:bg-white/[0.05] hover:text-[var(--text-main)]'
                                }`}
                              >
                                <span className="truncate">{m.name}</span>
                                {isSelected && <Check className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0 ml-1" />}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Right: Action Buttons */}
            <div className="flex items-center justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-1.5 rounded-md text-xs text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.06] transition whitespace-nowrap cursor-pointer shrink-0"
              >
                {t.cancel}
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-md text-xs font-semibold bg-[#F1F5F9] hover:bg-white text-[#0F172A] transition shadow-sm flex items-center gap-1.5 whitespace-nowrap cursor-pointer shrink-0"
                title={t.generateTitle}
              >
                <span>{t.generate}</span>
              </button>
            </div>
          </div>

        </form>
    </BaseModal>
  );
};
