import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
// import { UnifiedEditor } from './components/editor';
import type { UnifiedEditorRef } from './components/editor/UnifiedEditor';
import type { PdfViewerHandle, PdfViewerState } from './components/PdfViewer';
import { SAMPLE_PDF_DATA_URL } from './data/samplePdfData';
import { googleDriveService, GoogleUserProfile, DriveFolderInfo } from './services/googleDriveService';
import type { UserPreferences, AiInferenceParameters, PromptTemplate, SeasonThemeId } from './types/preferences';
import { DEFAULT_PREFERENCES, DEFAULT_AI_PARAMETERS } from './types/preferences';
import { applyThemeToDocument } from './utils/themeManager';
import { DEFAULT_SYSTEM_PROMPTS } from './data/defaultPrompts';
import type { GithubConfig } from './components/GithubIntegrationModal';
import { GithubSyncStatusIndicator, GitHubSyncStatus } from './components/GithubSyncStatusIndicator';
import type { SSOTGeneratorConfig } from './components/SSOTGeneratorModal';
import type { DocumentConversionResult } from './services/documentConverterService';
import {
  ActiveWorkspace,
  saveFileToLocalDirectory,
  deleteFileFromLocalDirectory,
  renameFileInLocalDirectory,
  saveVaultToIndexedDB,
  getMemoryDirectoryHandle,
  rescanLocalDirectory,
  syncDocumentToGithub,
  syncDocToGithub,
  pullDocumentsFromGithub,
  purgeGuestSession,
  purgeGuestWorkspaceData,
  createInitialEmptySession,
  getCleanGuestSampleWorkspace,
  getCleanGuestSampleFolders,
  blockStorageWrites,

  workspaceStorageService,
  createProject,
  generateProjectTitleFromPrompt,
  classifyWorkspaceFile,
  isCodeFileName,
  isMediaFileName,
} from './services/workspaceStorageService';
import {
  saveEncryptedGithubPat,
  loadEncryptedGithubPat,
  removeEncryptedGithubPat,
} from './utils/securityCrypto';
import {
  RecursiveFolderTree,
  TreeDirectoryNode,
  buildFileTreeFromPaths,
  InlineRenameInput,
  flattenTreeDirectoryNode,
  RenameTarget,
} from './components/RecursiveFolderTree';
import {
  FileTreeContextMenu,
  FileTreeContextMenuTarget,
} from './components/FileTreeContextMenu';
import {
  saveHybridStorage,
  getDbItem,
  clearDb,
  STORAGE_KEYS,
  migrateFromLocalStorageIfAvailable
} from './services/indexedDbService';
import { AuthPage } from './components/AuthPage';
import {
  PublicPages,
  PublicRoute,
  normalizePublicRoute,
} from './components/public/PublicPages';
import { UserProfileBadge } from './components/UserProfileBadge';
import { GUEST_SAMPLE_FILES, GUEST_SAMPLE_FOLDERS } from './data/guestSampleWorkspace';
import { authService, AuthUser } from './services/authService';
import type { LexicalEditorRef } from './components/editor/LexicalEditorEngine';
import { generateEmptyTable } from './utils/markdownTableHelper';
import { analyzeSSOTDriftLocally } from './utils/ssotDriftEngine';
import { evaluateDocumentLocally } from './utils/criticsEngine';
import { getOnboardingResponse } from './utils/onboardingBot';
import { TopMenuBar } from './components/TopMenuBar';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';
import { offlineSyncManager } from './services/offlineSyncService';
import {
  calculateDefaultPanelWidths,
  clampChatWidth,
  clampExplorerWidth,
  loadSavedPanelWidths,
  savePanelWidths,
  CHAT_PANEL_MIN_WIDTH,
  type PanelWidths,
} from './utils/panelLayoutEngine';
import {
  DEFAULT_FALLBACK_MODELS,
  RECOMMENDED_QUICK_MODELS,
  getModelDisplayName,
  fetchProviderActiveModels,
  fetchOllamaTags,
  isLocalOllamaModelId
} from './config/models.config';
import {
  WEB_LLM_MODEL_ID,
  WEB_LLM_MODEL_DISPLAY_NAME,
  isWebGPUSupported,
  getWebGPUDevice,
  initWebLLMEngine,
  getLoadedWebLLMEngine,
  streamWebLLMCompletion
} from './utils/webllmService';
import { parseTocItems, TocItem } from './utils/tocHelper';
import type {
  ChatAttachment,
  ChatMessage,
  ChatSession,
  MentionItem,
  GhostWriterLevel,
  MenuType,
  AiRoleModels,
  EditorSelectionContext,
  RewriteHistoryMetadata,
  SessionRewriteHistoryItem
} from './types';
import { DEFAULT_AI_ROLE_MODELS, resolveInlineAssistModel } from './types';
import { useToast } from './hooks/useToast';
import { useAppModals } from './hooks/useAppModals';
import { useWorkspaceDocuments } from './hooks/useWorkspaceDocuments';
import { Toast } from './components/Toast';
import { useProjectEvents } from './hooks/useProjectEvents';
import { useAutoLock } from './hooks/useAutoLock';
import { useAuth } from './context/AuthContext';
import { useLanguage, useTranslation } from './context/LanguageContext';
import { useEditorEventSubscription } from './context/EditorEventBusContext';
import { detectBrowserLanguage, LanguagePreference, AppLanguage } from './locales/language';
import { getCoreTranslations } from './locales/coreLocale';
import { translateMessage } from './locales/appMessages';
import { replaceTextSegment, finalizeRewriteHistory } from './utils/rewriteHistory';
import {
  encryptWithVaultKey,
  decryptWithVaultKey,
  encryptObjectWithVaultKey,
  decryptObjectWithVaultKey,
  isEncryptedPayload,
  clearSensitiveClipboard,
  hasMasterPinConfigured,

} from './utils/securityCrypto';
import {
  aiClient,
  clearAiDecryptedKeyMemory,
  verifyGeminiApiKeyDetailed,
} from './services/aiPodiumIntegration';

import {
  Brain,
  Cpu,
  Route,

  User,
  Send,
  Trash2,
  ArrowRight,
  FileText,
  FileUp,
  Save,
  Eye,
  Edit3,
  Folder,
  FolderOpen,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Plus,
  RotateCw,
  Check,
  FileCode,
  Info,
  Bold,
  Italic,
  Link,
  Link2,
  Code,
  Quote,
  List,
  ListOrdered,
  CheckSquare,
  Minus,
  Table as TableIcon,
  PenTool,
  Pencil,
  GripVertical,
  Copy,
  Search,
  X,
  AlignLeft,
  Wand2,
  ListTree,
  History,
  Clock,
  Paperclip,
  Image as ImageIcon,
  Download,
  BookOpen,
  Layers,
  Sliders,
  SlidersHorizontal,
  AlertTriangle,
  RotateCcw,
  FolderPlus,
  HelpCircle,
  Undo2,
  Redo2,
  FilePlus,
  AtSign,
  Ghost,
  Languages,
  Globe,
  CalendarDays,
  CalendarPlus,
  Github,
  Settings,
  Zap,
  ExternalLink,
  ShieldCheck,
  ShieldAlert,
  GitCompare,
  Users,
  Minimize2,
  Columns2,
  Maximize2,
  Upload,
  Loader2,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRight,
  Pin,
  MessageSquare,
  Bot,
} from 'lucide-react';


const ChatPanel = React.lazy(() =>
  import('./components/chat/ChatPanel').then(({ ChatPanel: component }) => ({ default: component }))
);
const WorkspaceDrawer = React.lazy(() =>
  import('./components/explorer/WorkspaceDrawer').then(({ WorkspaceDrawer: component }) => ({ default: component }))
);
const PdfViewer = React.lazy(() =>
  import('./components/PdfViewer').then(({ PdfViewer: component }) => ({ default: component }))
);
const UnifiedEditor = React.lazy(() =>
  import('./components/editor/UnifiedEditor').then(({ UnifiedEditor: component }) => ({ default: component }))
);
const SSOTDriftAuditor = React.lazy(() =>
  import('./components/SSOTDriftAuditor').then(({ SSOTDriftAuditor: component }) => ({ default: component }))
);
const AppModalOrchestrator = React.lazy(() =>
  import('./components/modals/AppModalOrchestrator').then(({ AppModalOrchestrator: component }) => ({ default: component }))
);
const WebLlmBanner = React.lazy(() =>
  import('./components/WebLlmBanner').then(({ WebLlmBanner: component }) => ({ default: component }))
);
const LocalAiResourceMonitor = React.lazy(() =>
  import('./components/LocalAiResourceMonitor').then(({ LocalAiResourceMonitor: component }) => ({ default: component }))
);

type MarkdownRenderer = typeof import('./utils/markdownParser').renderMarkdownToHtml;

const renderPlainMarkdownSafely: MarkdownRenderer = (markdown) =>
  `<pre>${markdown.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</pre>`;

// Safe persistent storage accessor
const storage = {
  get: (key: string): string | null => {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set: (key: string, value: string): void => {
    try {
      localStorage.setItem(key, value);
    } catch {}
  },
  remove: (key: string): void => {
    try {
      localStorage.removeItem(key);
    } catch {}
  }
};

export interface AppProps {
  initialAuthPayload?: {
    user: AuthUser;
    vaultKey?: string;
  } | null;
}

export default function App({ initialAuthPayload }: AppProps = {}) {
  // Lightweight History API routing for public SEO pages (/features, /guide, /privacy, /terms)
  const [publicRoute, setPublicRoute] = useState<PublicRoute | null>(() =>
    typeof window !== 'undefined' ? normalizePublicRoute(window.location.pathname) : null
  );

  const navigatePublic = useCallback((path: string) => {
    const targetPath = path.startsWith('/') ? path : `/${path}`;
    if (typeof window !== 'undefined' && window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
    setPublicRoute(normalizePublicRoute(targetPath));
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handlePopState = () => {
      setPublicRoute(normalizePublicRoute(window.location.pathname));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Toast Notification State & Helper (initialized early for all dependent callbacks)
  const { toast, showToast, closeToast } = useToast();
  const {
    isAiRoleModalOpen, setIsAiRoleModalOpen,
    isPreferencesModalOpen, setIsPreferencesModalOpen, preferencesInitialTab, setPreferencesInitialTab,
    isPromptLibraryModalOpen, setIsPromptLibraryModalOpen,
    isShortcutsModalOpen, setIsShortcutsModalOpen, isAboutModalOpen, setIsAboutModalOpen,
    isNewFileModalOpen, setIsNewFileModalOpen, newFileNameInput, setNewFileNameInput,
    newFileFolderTarget, setNewFileFolderTarget,
    isWorkspaceModalOpen, setIsWorkspaceModalOpen, isDocConverterModalOpen, setIsDocConverterModalOpen,
    isGdrivePickerOpen, setIsGdrivePickerOpen, gdrivePickerTab, setGdrivePickerTab,
    isGoogleAccountModalOpen, setIsGoogleAccountModalOpen, isGithubModalOpen, setIsGithubModalOpen,
    isSSOTGeneratorModalOpen, setIsSSOTGeneratorModalOpen, ssotGeneratorInitialFolder, setSsotGeneratorInitialFolder,
    isCouncilModalOpen, setIsCouncilModalOpen, diffModalData, setDiffModalData,
    isSaveUntitledModalOpen, setIsSaveUntitledModalOpen, isTrashOpen, setIsTrashOpen,
    handleOpenGithubModal, handleOpenGoogleAccount, handleOpenGoogleDrive, handleOpenSSOTGeneratorModal,
  } = useAppModals();

  // Helper to persist preferences without exposing plaintext API keys in persistent localStorage
  const saveSafePreferences = (prefs: UserPreferences) => {
    try {
      const { apiKeys: _discardedKeys, ...safePrefs } = prefs;
      localStorage.setItem('aipodium_preferences', JSON.stringify(safePrefs));
    } catch {}
  };

  const [preferences, setPreferences] = useState<UserPreferences>(() => {
    try {
      const saved = localStorage.getItem('aipodium_preferences');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.apiKeys) {
          // Immediately purge plaintext keys from persistent storage
          delete parsed.apiKeys;
          localStorage.setItem('aipodium_preferences', JSON.stringify(parsed));
        }
        return { ...DEFAULT_PREFERENCES, ...parsed };
      }
    } catch {}
    return DEFAULT_PREFERENCES;
  });

  // Authentication & Local Lock State
  const auth = useAuth();
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(() => auth.currentUser || authService.getCurrentUser());
  const [renderMarkdownToHtml, setMarkdownRenderer] = useState<MarkdownRenderer>(() => renderPlainMarkdownSafely);
  const hasPin = hasMasterPinConfigured();
  const isGuest = auth.isGuest || !hasPin || currentUser?.provider === 'guest' || currentUser?.isGuest === true;

  // Language State Management & Real-time Browser/OS Synchronization
  const { language, preference: languagePreference, setPreference: setLanguagePreference } = useLanguage();

  // Keep <html lang="ko"> or <html lang="en"> in sync with current active language
  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = language;
    }
  }, [language]);

  // Real-time Browser OS Listener: re-evaluate and apply active UI language on 'languagechange'
  useEffect(() => {
    const handleLanguageChange = () => {
      if (languagePreference === 'auto' || languagePreference === 'system') {
        const detected = detectBrowserLanguage();
        if (typeof document !== 'undefined') {
          document.documentElement.lang = detected;
        }
      }
    };

    window.addEventListener('languagechange', handleLanguageChange);
    return () => {
      window.removeEventListener('languagechange', handleLanguageChange);
    };
  }, [languagePreference]);

  const [isLocked, setIsLocked] = useState<boolean>(() =>
    initialAuthPayload ? false : preferences.security?.lockOnStartup !== false
  );

  // First-Login AI Engine Onboarding Modal State
  const [isEngineOnboardingOpen, setIsEngineOnboardingOpen] = useState<boolean>(() => {
    return localStorage.getItem('aipodium_engine_dont_show') !== 'true';
  });

  const handleWipeInMemoryDataOnLockRef = useRef<(() => Promise<void>) | null>(null);

  // Auto-Lock Hook (Startup Lock + Inactivity timer + Ctrl/Cmd + L shortcut)
  // Default to locking on page startup (preferences.security?.lockOnStartup !== false) for zero-trust security
  const { lockNow, unlock } = useAutoLock({
    timeoutMinutes: preferences.security?.autoLockMinutes ?? 5,
    isEnabled: !isLocked,
    enabled: !isLocked,
    isLocked,
    setIsLocked,
    initialLocked: preferences.security?.lockOnStartup !== false,
    isGuest,
    onTimeout: async () => {
      if (isGuest || !hasPin) {
        await purgeGuestWorkspaceData(() => purgeGuestSession({ resetToSampleWorkspace: false }));
        if (typeof window !== 'undefined') {
          window.location.reload();
        }
      } else {
        setIsLocked(true);
      }
    },
    onLock: async () => {
      if (handleWipeInMemoryDataOnLockRef.current) {
        await handleWipeInMemoryDataOnLockRef.current();
      }
    },
    onLockChange: (locked) => {
      if (locked) {
        // If locked, we don't necessarily clear currentUser, but we gate the UI
      }
    }
  });

  useEffect(() => {
    const unsubscribe = authService.subscribe((user) => {
      setCurrentUser(user);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!currentUser || isLocked) return;

    let isMounted = true;
    import('./utils/markdownParser')
      .then(({ renderMarkdownToHtml: renderer }) => {
        if (isMounted) setMarkdownRenderer(() => renderer);
      })
      .catch((error: unknown) => {
        console.error('Failed to load the Markdown renderer:', error);
        if (isMounted) showToast(translateMessage('m000'), 'error');
      });

    return () => {
      isMounted = false;
    };
  }, [currentUser, isLocked, showToast]);

  // Optional zero-trust security setting: purge session when browser/tab is closed
  useEffect(() => {
    if (!preferences.security?.clearSessionOnClose) return;

    const handleUnload = () => {
      if (auth.isGuest || authService.isGuest()) {
        purgeGuestSession().catch(() => {});
      }
      authService.logout();
    };

    window.addEventListener('beforeunload', handleUnload);
    return () => window.removeEventListener('beforeunload', handleUnload);
  }, [preferences.security?.clearSessionOnClose, auth.isGuest]);

  // Top Header State
  const [provider, setProvider] = useState<'cloud' | 'local-pc' | 'local-server'>('cloud');
  const [isVerified, setIsVerified] = useState<boolean>(false);
  const [isVerifying, setIsVerifying] = useState<boolean>(false);

  // Client-side Multi-Vendor API Keys & Local Endpoint security states
  const [apiKeys, setApiKeys] = useState<Record<string, string>>(() => {
    try {
      // 1. Transient session storage
      const sessionKeys = sessionStorage.getItem('aipodium_api_keys');
      if (sessionKeys) {
        return { gemini: '', openai: '', anthropic: '', deepseek: '', groq: '', ...JSON.parse(sessionKeys) };
      }

      // 2. Migration from older legacy localStorage
      const savedPrefs = localStorage.getItem('aipodium_preferences');
      if (savedPrefs) {
        const parsed = JSON.parse(savedPrefs);
        if (parsed.security?.isEncryptionEnabled) {
          return { gemini: '', openai: '', anthropic: '', deepseek: '', groq: '' };
        }
        if (parsed.apiKeys) {
          const loadedKeys = {
            gemini: '',
            openai: '',
            anthropic: '',
            deepseek: '',
            groq: '',
            ...parsed.apiKeys
          };
          delete parsed.apiKeys;
          localStorage.setItem('aipodium_preferences', JSON.stringify(parsed));
          sessionStorage.setItem('aipodium_api_keys', JSON.stringify(loadedKeys));
          return loadedKeys;
        }
      }

      const legacyKey = sessionStorage.getItem('aipodium_cloud_api_key') || localStorage.getItem('aipodium_cloud_api_key') || '';
      if (legacyKey) {
        localStorage.removeItem('aipodium_cloud_api_key');
        sessionStorage.setItem('aipodium_cloud_api_key', legacyKey);
      }
      return { gemini: legacyKey, openai: '', anthropic: '', deepseek: '', groq: '' };
    } catch {
      return { gemini: '', openai: '', anthropic: '', deepseek: '', groq: '' };
    }
  });

  const cloudApiKey = apiKeys.gemini || '';
  const setCloudApiKey = (key: string) => {
    setApiKeys((prev) => ({ ...prev, gemini: key }));
  };

  const getVendorForModel = (modelId: string): 'gemini' | 'openai' | 'anthropic' | 'deepseek' | 'groq' => {
    const m = (modelId || '').toLowerCase();
    if (m.startsWith('gpt-') || m.startsWith('o3-') || m.includes('openai')) return 'openai';
    if (m.startsWith('claude-') || m.includes('anthropic')) return 'anthropic';
    if (m.startsWith('deepseek-') || m.includes('deepseek')) return 'deepseek';
    if (m.startsWith('llama-') || m.startsWith('groq-') || m.includes('groq')) return 'groq';
    return 'gemini';
  };

  const getApiKeyForModel = (modelId: string): string => {
    const vendor = getVendorForModel(modelId);
    return apiKeys[vendor] || (vendor === 'gemini' ? (apiKeys.gemini || '') : '');
  };

  const [localEndpointAddress, setLocalEndpointAddress] = useState<string>(() => {
    try {
      const savedPrefs = localStorage.getItem('aipodium_preferences');
      if (savedPrefs) {
        const parsed = JSON.parse(savedPrefs);
        if (parsed.security?.isEncryptionEnabled) {
          return 'http://localhost:11434';
        }
      }
      return sessionStorage.getItem('aipodium_local_endpoint') || localStorage.getItem('aipodium_local_endpoint') || 'http://localhost:11434';
    } catch {
      return 'http://localhost:11434';
    }
  });

  // Startup effect: auto-migrate any legacy plaintext keys and load encrypted credentials
  useEffect(() => {
    (async () => {
      try {
        await authService.migrateLegacyPlaintextKeys();
        const encGemini = await authService.getEncryptedApiKey();
        const encAll = await authService.getEncryptedApiKeys();
        if (encGemini || Object.keys(encAll).length > 0) {
          setApiKeys((prev) => ({
            ...prev,
            ...encAll,
            gemini: encGemini || prev.gemini || ''
          }));
        }
      } catch (err) {
        console.warn('[App] Encrypted credentials startup load warning:', err);
      }
    })();
  }, []);

  // Secure API key persistence: always encrypt keys with AES-GCM (256-bit) and PBKDF2; zero plaintext storage
  useEffect(() => {
    try {
      if (apiKeys.gemini) {
        authService.saveEncryptedApiKey(apiKeys.gemini);
      }
      const hasAnyKeys = Object.values(apiKeys).some((k) => Boolean(k));
      if (hasAnyKeys) {
        authService.saveEncryptedApiKeys(apiKeys);
      }
      // Guarantee zero unencrypted remnants in storage
      sessionStorage.removeItem('aipodium_api_keys');
      sessionStorage.removeItem('aipodium_cloud_api_key');
      localStorage.removeItem('gemini_api_key');
      localStorage.removeItem('aipodium_cloud_api_key');
      localStorage.removeItem('aipodium_api_keys');
    } catch {}
  }, [apiKeys]);

  useEffect(() => {
    try {
      if (!preferences.security?.isEncryptionEnabled) {
        if (localEndpointAddress) {
          sessionStorage.setItem('aipodium_local_endpoint', localEndpointAddress);
        } else {
          sessionStorage.removeItem('aipodium_local_endpoint');
        }
      } else {
        sessionStorage.removeItem('aipodium_local_endpoint');
      }
    } catch {}
  }, [localEndpointAddress, preferences.security?.isEncryptionEnabled]);

  const [roleModels, setRoleModels] = useState<AiRoleModels>(() => {
    try {
      const saved = localStorage.getItem('aipodium_ai_role_models');
      if (saved) {
        return { ...DEFAULT_AI_ROLE_MODELS, ...JSON.parse(saved) };
      }
    } catch {}
    return preferences.roleModels || DEFAULT_AI_ROLE_MODELS;
  });

  const [selectedModel, setSelectedModel] = useState<string>(() => {
    const raw = preferences.defaultModel || roleModels.chat || DEFAULT_FALLBACK_MODELS[0]?.id || 'gemini-2.5-flash';
    return raw === 'gemini-3.8-flash' ? 'gemini-2.5-flash' : raw;
  });
  const [aiParameters, setAiParameters] = useState<AiInferenceParameters>(() => {
    try {
      const saved = localStorage.getItem('ai_podium_parameters');
      if (saved) {
        return { ...DEFAULT_AI_PARAMETERS, ...JSON.parse(saved) };
      }
    } catch {
      // ignore
    }
    return DEFAULT_AI_PARAMETERS;
  });
  const [ghostWriterModel, setGhostWriterModel] = useState<string>(() => {
    try {
      const saved = localStorage.getItem('aipodium_ghost_writer_model')?.trim();
      if (saved) return saved;
    } catch {}
    if (preferences.ghostWriterModel?.trim()) {
      return preferences.ghostWriterModel.trim();
    }
    return resolveInlineAssistModel(roleModels, selectedModel);
  });

  // Effective model for editor inline AI actions (translate, refine, shorten, expand, summarize, custom)
  // Defaults to the currently selected chat model unless the user assigns a dedicated inline assist model.
  const effectiveInlineModel = useMemo(
    () => resolveInlineAssistModel(roleModels, selectedModel),
    [roleModels, selectedModel]
  );

  const handleSaveRoleModels = useCallback((newRoles: AiRoleModels) => {
    setRoleModels(newRoles);
    setSelectedModel(newRoles.chat);
    const updated: UserPreferences = {
      ...preferences,
      defaultModel: newRoles.chat,
      roleModels: newRoles
    };
    setPreferences(updated);
    saveSafePreferences(updated);
    try {
      localStorage.setItem('aipodium_ai_role_models', JSON.stringify(newRoles));
    } catch {}
    showToast(translateMessage('m001'), 'success');
  }, [preferences, showToast]);

  const handleSelectModel = useCallback((modelId: string) => {
    setSelectedModel(modelId);
    setPreferences((prev) => {
      const updated = { ...prev, defaultModel: modelId };
      saveSafePreferences(updated);
      return updated;
    });
    if (auth?.setDefaultModel) {
      auth.setDefaultModel(modelId);
    }
  }, [auth]);

  useEffect(() => {
    try {
      localStorage.setItem('aipodium_ghost_writer_model', ghostWriterModel);
    } catch {}
  }, [ghostWriterModel]);

  useEffect(() => {
    try {
      saveSafePreferences(preferences);
      applyThemeToDocument(
        preferences.compactness || 'dense',
        preferences.fontSize || 'md',
        preferences.seasonTheme || 'default'
      );
    } catch {}
  }, [preferences]);

  const [selectedMultiModels, setSelectedMultiModels] = useState<string[]>([
    DEFAULT_FALLBACK_MODELS[0]?.id || 'gemini-2.5-flash',
    DEFAULT_FALLBACK_MODELS[1]?.id || 'gemini-2.5-pro'
  ]);
  const [mode, setMode] = useState<'single' | 'routing' | 'multi'>('single');

  // Dynamically discovered local Ollama models synced with Preferences & Verification
  const [discoveredLocalModels, setDiscoveredLocalModels] = useState<{ id: string; name: string }[]>(() => {
    try {
      const saved = localStorage.getItem('aipodium_discovered_models');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.filter(
            (m) =>
              m.id !== 'qwen2.5-coder:7b' &&
              m.id !== 'llama3.2:3b' &&
              m.id !== 'webllm-llama-3.2-3b'
          );
        }
      }
    } catch {}
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem('aipodium_discovered_models', JSON.stringify(discoveredLocalModels));
    } catch {}
  }, [discoveredLocalModels]);

  // Dynamic re-fetch for Local Ollama models (/api/tags or http://localhost:11434/api/tags)
  const triggerFetchOllamaTags = useCallback(async (ep?: string) => {
    const endpoint = (ep || localEndpointAddress || 'http://localhost:11434').trim().replace(/\/+$/, '');
    try {
      const tags = await fetchOllamaTags(endpoint);
      if (tags && tags.length > 0) {
        const formatted = tags.map((t) => ({
          id: t.id,
          name: t.name
        }));
        setDiscoveredLocalModels(formatted);
        try {
          localStorage.setItem('aipodium_discovered_models', JSON.stringify(formatted));
        } catch {}
        setIsVerified(true);
        showToast(translateMessage('m002', tags.length), 'success');
        return formatted;
      } else {
        setIsVerified(false);
        showToast(translateMessage('m003'), 'info');
        return [];
      }
    } catch (err) {
      console.warn('[Ollama] Dynamic tags fetch failed:', err);
      setIsVerified(false);
      return [];
    }
  }, [localEndpointAddress, showToast]);

  // Dynamic fetching for Local Ollama models when local provider is selected
  useEffect(() => {
    if (provider === 'local-pc' || provider === 'local-server') {
      triggerFetchOllamaTags();
    }
  }, [provider, triggerFetchOllamaTags]);

  // WebLLM browser-native AI state
  const [webllmProgress, setWebllmProgress] = useState<{ isSupported: boolean; isLoading: boolean; isReady: boolean; progressText: string; progressPercent: number }>({
    isSupported: isWebGPUSupported(),
    isLoading: false,
    isReady: Boolean(getLoadedWebLLMEngine()),
    progressText: '',
    progressPercent: 0,
  });

  const [isWebLlmBannerDismissed, setIsWebLlmBannerDismissed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('aipodium_webllm_banner_dismissed') === 'true';
    } catch {
      return false;
    }
  });

  // Dynamic models discovered/fetched from active providers
  const [dynamicProviderModels, setDynamicProviderModels] = useState<
    Record<string, { id: string; name: string; desc?: string; tier?: string }[]>
  >({});

  // Automatically fetch live Gemini models whenever a Gemini API key is configured
  useEffect(() => {
    const geminiKey = (apiKeys?.gemini || cloudApiKey || '').trim();
    if (!geminiKey) {
      setDynamicProviderModels((prev) => {
        if (!prev.gemini) return prev;
        const next = { ...prev };
        delete next.gemini;
        return next;
      });
      return;
    }

    let cancelled = false;
    fetchProviderActiveModels('gemini', geminiKey)
      .then((models) => {
        if (cancelled || !models || models.length === 0) return;
        setDynamicProviderModels((prev) => ({
          ...prev,
          gemini: models.map((m) => ({
            id: m.id,
            name: m.name,
            desc: m.desc,
            tier: m.tier,
          })),
        }));
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [apiKeys?.gemini, cloudApiKey]);

  // Unified available models for chat panel (Single, Routing, Multi)
  const availableChatModels = useMemo(() => {
    const cloudModels: { id: string; name: string; desc: string; group: 'cloud' | 'local'; vendor?: any; tier?: string; hasApiKey?: boolean }[] = [];

    // 1. Include dynamically fetched active vendor models
    Object.entries(dynamicProviderModels).forEach(([vendor, models]) => {
      models.forEach((m) => {
        if (!cloudModels.some((cm) => cm.id === m.id)) {
          cloudModels.push({
            id: m.id,
            name: m.name,
            desc: m.desc || translateMessage('mActiveProvider'),
            group: 'cloud',
            vendor: vendor as any,
            tier: m.tier,
            hasApiKey: Boolean(apiKeys[vendor]?.trim() || (vendor === 'gemini' && cloudApiKey?.trim()))
          });
        }
      });
    });

    // 2. Include default fallback cloud models for vendors without dynamically fetched models
    DEFAULT_FALLBACK_MODELS.filter((m) => m.group === 'cloud').forEach((m) => {
      const v = m.vendor || 'gemini';
      if (dynamicProviderModels[v] && dynamicProviderModels[v].length > 0) {
        return;
      }
      if (!cloudModels.some((cm) => cm.id === m.id)) {
        const hasKey = Boolean(apiKeys[v]?.trim() || (v === 'gemini' && cloudApiKey?.trim()));
        cloudModels.push({
          id: m.id,
          name: m.name,
          desc: m.desc || '',
          group: 'cloud',
          vendor: v,
          tier: m.tier,
          hasApiKey: hasKey
        });
      }
    });

    const localModels: { id: string; name: string; desc: string; group: 'cloud' | 'local'; vendor?: any; hasApiKey?: boolean }[] = [];

    if (discoveredLocalModels.length > 0) {
      discoveredLocalModels.forEach((dm) => {
        localModels.push({
          id: dm.id,
          name: dm.name,
          desc: translateMessage('mOllamaDetected'),
          group: 'local',
          vendor: 'ollama'
        });
      });
    }

    if (webllmProgress.isReady) {
      localModels.unshift({
        id: WEB_LLM_MODEL_ID,
        name: WEB_LLM_MODEL_DISPLAY_NAME,
        desc: translateMessage('mBrowserWebGpu'),
        group: 'local',
        vendor: 'webllm'
      });
    }

    const all: { id: string; name: string; desc: string; group: 'cloud' | 'local'; vendor?: any; hasApiKey?: boolean }[] = [
      ...cloudModels,
      ...localModels
    ];
    if (selectedModel && !all.some((m) => m.id === selectedModel)) {
      all.push({
        id: selectedModel,
        name: selectedModel,
        desc: provider === 'cloud' ? translateMessage('mCustomCloud') : translateMessage('mCustomLocal'),
        group: provider === 'cloud' ? 'cloud' : 'local',
        vendor: provider === 'cloud' ? getVendorForModel(selectedModel) : 'ollama',
        hasApiKey: provider === 'cloud' ? Boolean(apiKeys[getVendorForModel(selectedModel)]?.trim()) : undefined,
      });
    }

    return all;
  }, [dynamicProviderModels, discoveredLocalModels, selectedModel, provider, webllmProgress.isReady, apiKeys, cloudApiKey]);

  // Dynamic model options for Ghost Writer synchronized strictly with connected models (API Key, Local AI, WebLLM)
  const ghostWriterModelOptions = useMemo(() => {
    return availableChatModels
      .filter((m) => {
        if (m.group === 'cloud') {
          return Boolean(m.hasApiKey);
        }
        if (m.vendor === 'webllm') {
          return webllmProgress.isReady;
        }
        return m.id !== 'Qwen2.5-0.5B-Instruct';
      })
      .map((m) => ({
        id: m.id,
        name: m.name,
        tier: m.desc || (m.group === 'local' ? translateMessage('mLocal') : translateMessage('mCloud')),
        desc: m.desc || '',
        group: m.group,
        vendor: m.vendor,
        hasApiKey: m.hasApiKey,
      }));
  }, [availableChatModels, webllmProgress.isReady]);


  // Chat Sessions State (Projects)
  const [sessions, setSessions] = useState<ChatSession[]>([
    createInitialEmptySession()

  ]);
  const [activeSessionId, setActiveSessionId] = useState<string>('session-default');
  const activeProjectId = activeSessionId;
  const setActiveProjectId = setActiveSessionId;
  // Left Project Drawer State: Initialized open on mount for smooth entry auto-collapse animation
  const [isProjectListOpen, setIsProjectListOpen] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('aipodium_project_drawer_open');
      // If user had previously saved a preference, respect it; otherwise default to open for entry animation
      return saved !== null ? saved === 'true' : true;
    } catch {
      return true;
    }
  });

  // Auto-Collapsing Left Project Drawer (Smooth Entry Animation)
  // When workspace loads or mounts, smoothly slide out to collapsed state using natural easing (~350ms, ease: [0.16, 1, 0.3, 1])
  // to maximize the chat canvas width for the user
  useEffect(() => {
    const autoCollapseTimer = setTimeout(() => {
      setIsProjectListOpen(false);
    }, 280);

    return () => {
      clearTimeout(autoCollapseTimer);
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('aipodium_project_drawer_open', String(isProjectListOpen));
    } catch {}
  }, [isProjectListOpen]);

  const isChatHistoryOpen = isProjectListOpen;
  const setIsChatHistoryOpen = setIsProjectListOpen;
  const [isChatHistoryPinned] = useState<boolean>(true);
  const [isLinkInputOpen, setIsLinkInputOpen] = useState<boolean>(false);

  // Add or update an attachment (supports external links and files)
  const handleAddOrUpdateAttachment = useCallback((attachment: ChatAttachment) => {
    setChatAttachments((prev) => {
      const idx = prev.findIndex((a) => a.id === attachment.id);
      if (idx !== -1) {
        if (!attachment.isParsing && !attachment.content && attachment.size === '실패') {
          return prev.filter((a) => a.id !== attachment.id);
        }
        const next = [...prev];
        next[idx] = attachment;
        return next;
      }
      return [...prev, attachment];
    });
  }, []);

  // Check whether onboarding guide bot should be active (guest user without API key or Ollama connection)
  const hasConfiguredApiKey = Boolean(cloudApiKey?.trim() || Object.values(apiKeys).some((k) => typeof k === 'string' && k.trim().length > 0));
  const hasConnectedLocalAi = (provider === 'local-pc' || provider === 'local-server') && (isVerified || (discoveredLocalModels && discoveredLocalModels.length > 0));
  const isOnboardingMode = !hasConfiguredApiKey && !hasConnectedLocalAi && !webllmProgress.isReady && !webllmProgress.isLoading;

  // Derived current session messages
  const activeSession = sessions.find((s) => s.id === activeSessionId) || sessions[0];
  const messages = activeSession ? activeSession.messages : [];

  // Top Dropdown Menu Bar state & refs
  const openFileInputRef = useRef<HTMLInputElement>(null);

  // Project Events & Milestone Management Hook
  const {
    projectEvents,
    setProjectEvents,
    isEventManagerOpen,
    setIsEventManagerOpen,
    isExtractingEvents,
    eventFilter,
    setEventFilter,
    newEventTitle,
    setNewEventTitle,
    newEventDate,
    setNewEventDate,
    newEventType,
    setNewEventType,
    newEventPriority,
    setNewEventPriority,
    newEventNotes,
    setNewEventNotes,
    handleAddEvent: handleAddProjectEvent,
    handleDeleteEvent: handleDeleteProjectEvent,
    handleToggleEventCompleted,
    handleExtractEventsWithAi,
    handleExportEventsIcs
  } = useProjectEvents(showToast);

  // Create New File Modal State
  const newFileInputRef = useRef<HTMLInputElement>(null);

  // File Tree Right-Click Context Menu State
  const [fileTreeContextMenu, setFileTreeContextMenu] = useState<{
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

  const handleOpenFileTreeContextMenu = (
    e: React.MouseEvent,
    target: FileTreeContextMenuTarget
  ) => {
    e.preventDefault();
    e.stopPropagation();
    setFileTreeContextMenu({
      isOpen: true,
      x: e.clientX,
      y: e.clientY,
      target,
    });
  };

  const handleCloseFileTreeContextMenu = () => {
    setFileTreeContextMenu((prev) => ({ ...prev, isOpen: false }));
  };

  useEffect(() => {
    if (isNewFileModalOpen) {
      setTimeout(() => {
        if (newFileInputRef.current) {
          newFileInputRef.current.focus();
          newFileInputRef.current.select();
        }
      }, 50);
    }
  }, [isNewFileModalOpen]);

  // Active Workspace & Storage Binding State
  const [activeWorkspace, setActiveWorkspace] = useState<ActiveWorkspace>(() => {
    try {
      const saved = localStorage.getItem('aipodium_active_workspace');
      if (saved) return JSON.parse(saved);
    } catch {}
    return {
      id: 'default-local-vault',
      name: 'AI Podium Workspace',
      type: 'local',
      path: '/AI Podium Workspace',
      status: 'connected',
      fileCount: 4,
      lastSynced: '방금',
    };
  });
  const [isResyncingWorkspace, setIsResyncingWorkspace] = useState<boolean>(false);

  // Document Converter State for PDF / Office Files (.pdf, .docx, .xlsx, .pptx)
  const [docConversionResult, setDocConversionResult] = useState<DocumentConversionResult | null>(null);
  const [isConvertingDoc, setIsConvertingDoc] = useState<boolean>(false);
  const docFileInputRef = useRef<HTMLInputElement>(null);

  // Persistent PDF Markdown Cache: Map of pdfFileName -> parsed/edited markdown string
  const [pdfMarkdownMap, setPdfMarkdownMap] = useState<Record<string, string>>(() => {
    try {
      const saved = localStorage.getItem('aipodium_pdf_markdowns');
      if (saved) return JSON.parse(saved);
    } catch {}
    return {};
  });

  useEffect(() => {
    try {
      localStorage.setItem('aipodium_pdf_markdowns', JSON.stringify(pdfMarkdownMap));
    } catch {}
  }, [pdfMarkdownMap]);

  const pdfViewerRef = useRef<PdfViewerHandle>(null);
  const [pdfViewerState, setPdfViewerState] = useState<PdfViewerState | null>(null);
  const [isPdfSettingsOpen, setIsPdfSettingsOpen] = useState(false);
  const pdfSettingsMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (pdfSettingsMenuRef.current && !pdfSettingsMenuRef.current.contains(e.target as Node)) {
        setIsPdfSettingsOpen(false);
      }
    };
    if (isPdfSettingsOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [isPdfSettingsOpen]);

  const getWorkspaceDisplayPath = (ws: ActiveWorkspace) => {
    if (ws.path) return ws.path;
    if (ws.type === 'local') return `/${ws.name}`;
    if (ws.type === 'gdrive') return `Google Drive:/${ws.name}`;
    if (ws.type === 'github') return `github.com/${ws.githubOwner || 'org'}/${ws.githubRepo || ws.name}`;
    if (ws.type === 'remote') return `ssh://${ws.name}`;
    return `Vault:/${ws.name}`;
  };

  useEffect(() => {
    try {
      localStorage.setItem('aipodium_active_workspace', JSON.stringify(activeWorkspace));
    } catch {}
  }, [activeWorkspace]);

  // Google Auth & SSOT Workspace State
  const [googleUser, setGoogleUser] = useState<GoogleUserProfile | null>(() => googleDriveService.getUserProfile());
  const [workspaceRootType, setWorkspaceRootType] = useState<'local' | 'gdrive' | 'github'>(() => {
    try {
      const saved = localStorage.getItem('aipodium_workspace_root_type');
      if (saved === 'gdrive' || saved === 'github') return saved;
      return 'local';
    } catch {
      return 'local';
    }
  });
  const [gdriveSsotFolder, setGdriveSsotFolder] = useState<DriveFolderInfo | null>(() => googleDriveService.getSavedSsotFolder());
  const [githubConfig, setGithubConfig] = useState<GithubConfig | null>(() => {
    try {
      const sessionSaved = sessionStorage.getItem('aipodium_github_config');
      if (sessionSaved) {
        return JSON.parse(sessionSaved);
      }
      const legacySaved = localStorage.getItem('aipodium_github_config');
      if (legacySaved) {
        // Migrate token to temporary session storage and purge cleartext token from persistent localStorage
        sessionStorage.setItem('aipodium_github_config', legacySaved);
        localStorage.removeItem('aipodium_github_config');
        return JSON.parse(legacySaved);
      }
      return null;
    } catch {
      return null;
    }
  });

  // Restore encrypted GitHub PAT from localStorage under aipodium_github_pat_enc
  useEffect(() => {
    async function restoreGithubSession() {
      try {
        const encryptedPat = localStorage.getItem('aipodium_github_pat_enc');
        const safeMetaStr = localStorage.getItem('aipodium_github_meta');
        if (encryptedPat && safeMetaStr) {
          const decryptedToken = await loadEncryptedGithubPat();
          const meta = JSON.parse(safeMetaStr);
          if (decryptedToken && meta.repo) {
            const restoredConfig: GithubConfig = {
              token: decryptedToken,
              repo: meta.repo,
              owner: meta.owner,
              branch: meta.branch || 'main',
              useCustomCommitMessage: meta.useCustomCommitMessage,
              customCommitMessage: meta.customCommitMessage,
            };
            setGithubConfig(restoredConfig);
            sessionStorage.setItem('aipodium_github_config', JSON.stringify(restoredConfig));
          }
        }
      } catch (err) {
        console.warn('Failed to restore encrypted GitHub PAT:', err);
      }
    }
    restoreGithubSession();
  }, []);

  // GitHub Auto-Push debouncing & status indicators
  const [githubSyncStatus, setGithubSyncStatus] = useState<GitHubSyncStatus>('idle');
  const autoPushTimerRef = useRef<NodeJS.Timeout | null>(null);
  const syncedTimerRef = useRef<NodeJS.Timeout | null>(null);
  const lastPushedContentRef = useRef<Record<string, string>>({});
  const isPushingGithubRef = useRef(false);

  // Auto-Save debounced timer ref & storage blocking ref for clean guest purge
  const autoSaveTimerRef = useRef<NodeJS.Timeout | null>(null);
  const isStorageWriteBlockedRef = useRef<boolean>(false);

  // Helper to synchronously update current active file and tab filename
  const setCurrentFile = useCallback((file: string) => {
    setCurrentActiveFile(file);
    setFileName(file);
  }, []);

  // Immediately cancel any debounced save/push timers and block storage write operations
  const cancelPendingAutoSaveTimers = useCallback(() => {
    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = null;
    }
    if (autoPushTimerRef.current) {
      clearTimeout(autoPushTimerRef.current);
      autoPushTimerRef.current = null;
    }
    if (syncedTimerRef.current) {
      clearTimeout(syncedTimerRef.current);
      syncedTimerRef.current = null;
    }
    isStorageWriteBlockedRef.current = true;
    blockStorageWrites(true);
  }, []);


  const handleGoogleSignIn = async () => {
    try {
      const { profile } = await googleDriveService.signIn();
      setGoogleUser(profile);
      showToast(translateMessage('m004', profile.name || profile.email));
      return profile;
    } catch (e: any) {
      showToast(translateMessage('m005', e.message || translateMessage('wAuthFailed')));
      throw e;
    }
  };

  const handleGoogleSignOut = () => {
    googleDriveService.clearToken();
    setGoogleUser(null);
    showToast(translateMessage('m006'));
  };

  const handleSelectActiveWorkspace = (
    newWorkspace: ActiveWorkspace,
    loadedFiles?: Record<string, string>,
    loadedFolders?: Record<string, string>
  ) => {
    setActiveWorkspace(newWorkspace);

    const hasLoadedFiles = Boolean(loadedFiles && Object.keys(loadedFiles).length > 0);
    const projectName = (newWorkspace.name || 'Local Project').trim() || 'Local Project';
    const firstF = hasLoadedFiles && loadedFiles ? Object.keys(loadedFiles)[0] : undefined;

    if (hasLoadedFiles && loadedFiles) {
      const normalizedLoadedFolders: Record<string, string> = {};
      Object.keys(loadedFiles).forEach((filePath) => {
        normalizedLoadedFolders[filePath] = loadedFolders?.[filePath] || projectName;
      });

      setFiles((prev) => ({ ...prev, ...loadedFiles }));
      setFileFolders((prev) => ({ ...prev, ...normalizedLoadedFolders }));

      if (firstF) {
        setCurrentActiveFile(firstF);
        setFileName(firstF);
        setEditorContent(loadedFiles[firstF] || '');
      }
    }

    // Folder-to-Project Mapping:
    // Always ensure a Project/Folder node exists in the explorer panel when connecting a local or vault folder,
    // even when the folder currently has 0 supported document files.
    const shouldMountFolderNode =
      hasLoadedFiles || newWorkspace.type === 'local' || newWorkspace.type === 'indexeddb';

    if (shouldMountFolderNode) {
      const defaultProjectMemo = `${projectName}.md`;
      const targetFileName =
        hasLoadedFiles && loadedFiles
          ? loadedFiles[defaultProjectMemo] !== undefined
            ? defaultProjectMemo
            : firstF
          : undefined;

      const existingSession = sessions.find((s) => s.title === projectName);
      if (existingSession) {
        setActiveSessionId(existingSession.id);
      } else {
        const newSessionId = `session-local-${Date.now()}`;
        const newSession: ChatSession = {
          id: newSessionId,
          title: projectName,
          createdAt: '방금',
          messages: [],
          fileName: targetFileName,
          editorContent:
            (targetFileName && loadedFiles?.[targetFileName]) ||
            `# ${projectName}\n\n로컬 프로젝트 문서입니다.`,
          editorTab: 'wysiwyg',
        };
        setSessions((prevSessions) => {
          if (prevSessions.some((s) => s.title === projectName)) {
            return prevSessions;
          }
          return [newSession, ...prevSessions];
        });
        setActiveSessionId(newSessionId);
      }

      setOpenFolders((prev) => ({
        ...prev,
        [projectName]: true,
      }));
      if (!isRightPanelVisible) {
        setIsRightPanelVisible(true);
      }
    }

    if (newWorkspace.type === 'local') {
      setWorkspaceRootType('local');
    } else if (newWorkspace.type === 'gdrive') {
      setWorkspaceRootType('gdrive');
    } else if (newWorkspace.type === 'github') {
      setWorkspaceRootType('github');
    } else if (newWorkspace.type === 'indexeddb') {
      setWorkspaceRootType('local');
    }
  };

  const handleResyncWorkspace = async () => {
    setIsResyncingWorkspace(true);
    try {
      if (activeWorkspace.type === 'local') {
        const handle = getMemoryDirectoryHandle();
        if (handle) {
          const { files: rescannedFiles, fileFolders: rescannedFolders } = await rescanLocalDirectory(handle);
          setFiles((prev) => ({ ...prev, ...rescannedFiles }));
          setFileFolders((prev) => ({ ...prev, ...rescannedFolders }));
          setActiveWorkspace((prev) => ({
            ...prev,
            lastSynced: new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' }),
            fileCount: Object.keys(rescannedFiles).length,
          }));
          showToast(translateMessage('m007', activeWorkspace.name, Object.keys(rescannedFiles).length), 'success');
        } else {
          showToast(translateMessage('m008'), 'info');
          setIsWorkspaceModalOpen(true);
        }
      } else if (activeWorkspace.type === 'gdrive') {
        if (googleDriveService.isAuthenticated()) {
          showToast(translateMessage('m009', activeWorkspace.name), 'success');
          setActiveWorkspace((prev) => ({
            ...prev,
            lastSynced: new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' }),
            fileCount: Object.keys(files).length,
          }));
        } else {
          showToast(translateMessage('m010'), 'warn');
          setIsGoogleAccountModalOpen(true);
        }
      } else if (activeWorkspace.type === 'github') {
        if (githubConfig?.token && githubConfig?.repo) {
          const parts = githubConfig.repo.split('/');
          const owner = githubConfig.owner || parts[0];
          const repoName = parts.length > 1 ? parts.slice(1).join('/') : githubConfig.repo;
          showToast(translateMessage('m011', activeWorkspace.name), 'info');
          const pullResult = await pullDocumentsFromGithub({
            owner,
            repo: repoName,
            branch: githubConfig.branch || 'main',
            token: githubConfig.token,
          });
          if (pullResult && Object.keys(pullResult.files).length > 0) {
            setFiles((prev) => ({ ...prev, ...pullResult.files }));
            setFileFolders((prev) => ({ ...prev, ...pullResult.fileFolders }));
            showToast(translateMessage('m012', pullResult.count), 'success');
          } else {
            showToast(translateMessage('m013', activeWorkspace.name), 'success');
          }
          setActiveWorkspace((prev) => ({
            ...prev,
            lastSynced: new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' }),
            fileCount: Object.keys({ ...files, ...(pullResult?.files || {}) }).length,
          }));
        } else {
          showToast(translateMessage('m014'), 'warn');
          setIsGithubModalOpen(true);
        }
      } else if (activeWorkspace.type === 'indexeddb') {
        const vaultId = activeWorkspace.vaultId || activeWorkspace.id;
        await saveVaultToIndexedDB(vaultId, files, fileFolders, activeWorkspace.name);
        setActiveWorkspace((prev) => ({
          ...prev,
          lastSynced: new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' }),
          fileCount: Object.keys(files).length,
        }));
        showToast(translateMessage('m015', activeWorkspace.name), 'success');
      } else {
        setActiveWorkspace((prev) => ({
          ...prev,
          lastSynced: new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' }),
          fileCount: Object.keys(files).length,
        }));
        showToast(translateMessage('m016', activeWorkspace.name), 'success');
      }
    } catch (e: any) {
      showToast(translateMessage('m017', e.message), 'error');
    } finally {
      setIsResyncingWorkspace(false);
    }
  };

  const [chatInput, setChatInput] = useState<string>('');
  const [chatInputHeight, setChatInputHeight] = useState<number>(72);
  const [isAiLoading, setIsAiLoading] = useState<boolean>(false);
  const [chatAttachments, setChatAttachments] = useState<ChatAttachment[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const chatInputRef = useRef<HTMLTextAreaElement>(null);
  const mentionDropdownRef = useRef<HTMLDivElement>(null);

  // Auto-growing textarea logic: dynamically expands between 72px and 260px, scrollable beyond
  const adjustChatInputHeight = () => {
    if (chatInputRef.current) {
      chatInputRef.current.style.height = 'auto';
      const leftScroll = chatInputRef.current.scrollHeight;
      const rightScroll = 0;
      const nextHeight = Math.min(Math.max(leftScroll, rightScroll, 88), 260);
      chatInputRef.current.style.height = `${nextHeight}px`;
      setChatInputHeight(nextHeight);
    }
  };

  const resetChatInputHeight = () => {
    if (chatInputRef.current) {
      chatInputRef.current.style.height = '72px';
    }
    setChatInputHeight(72);
  };

  useEffect(() => {
    if (!chatInput) {
      resetChatInputHeight();
    } else {
      adjustChatInputHeight();
    }
  }, [chatInput]);

  // Process selected or dropped/pasted files with client-side document converter
  const processFiles = (fileList: FileList | File[]) => {
    Array.from(fileList).forEach(async (file) => {
      const isImage = file.type.startsWith('image/');
      const fileId = `att-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
      const formattedSize = file.size < 1024 * 1024
        ? `${(file.size / 1024).toFixed(1)} KB`
        : `${(file.size / (1024 * 1024)).toFixed(1)} MB`;

      // Store metadata immediately with isParsing: true
      const initialAtt: ChatAttachment = {
        id: fileId,
        name: file.name,
        type: isImage ? 'image' : 'file',
        size: formattedSize,
        parsedMarkdown: '',
        isParsing: true
      };
      setChatAttachments((prev) => [...prev, initialAtt]);

      if (isImage) {
        const reader = new FileReader();
        reader.onload = (e) => {
          const dataUrl = e.target?.result as string;
          setChatAttachments((prev) =>
            prev.map((att) =>
              att.id === fileId
                ? {
                    ...att,
                    url: dataUrl,
                    parsedMarkdown: `[Attached Image: ${file.name}]`,
                    isParsing: false
                  }
                : att
            )
          );
          showToast(translateMessage('m018', file.name));
        };
        reader.onerror = () => {
          setChatAttachments((prev) =>
            prev.map((att) =>
              att.id === fileId
                ? {
                    ...att,
                    parsedMarkdown: `[Attached Image: ${file.name}]`,
                    isParsing: false
                  }
                : att
            )
          );
        };
        reader.readAsDataURL(file);
      } else {
        try {
          const { convertDocumentToMarkdown } = await import('./services/documentConverterService');
          const result = await convertDocumentToMarkdown(file);
          const parsedMd = (result.markdown || '').trim();
          setChatAttachments((prev) =>
            prev.map((att) =>
              att.id === fileId
                ? {
                    ...att,
                    content: parsedMd,
                    parsedMarkdown: parsedMd,
                    isParsing: false
                  }
                : att
            )
          );
          showToast(translateMessage('m019', file.name));
        } catch (err: any) {
          let fallbackText = '';
          try {
            fallbackText = await file.text();
          } catch {
            fallbackText = `*(파일 '${file.name}' 내용을 파싱할 수 없습니다.)*`;
          }
          setChatAttachments((prev) =>
            prev.map((att) =>
              att.id === fileId
                ? {
                    ...att,
                    content: fallbackText,
                    parsedMarkdown: fallbackText,
                    isParsing: false
                  }
                : att
            )
          );
          showToast(translateMessage('m020', file.name));
        }
      }
    });
  };

  // Paste Event Handler (for clipboard images and text)
  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = e.clipboardData.items;
    let hasImage = false;

    for (let i = 0; i < items.length; i++) {
      if (items[i].type.indexOf('image') !== -1) {
        const file = items[i].getAsFile();
        if (file) {
          hasImage = true;
          processFiles([file]);
        }
      }
    }

    if (hasImage) {
      showToast(translateMessage('m021'));
    }
  };

  // Remove attachment
  const handleRemoveAttachment = (attId: string) => {
    setChatAttachments((prev) => prev.filter((a) => a.id !== attId));
  };

  // Editor State
  const [fileName, setFileName] = useState<string>('Untitled-1');
  const [editorContent, setEditorContent] = useState<string>('');
  const [editorTab, setEditorTab] = useState<'wysiwyg' | 'vibe-canvas' | 'markdown' | 'edit' | 'split' | 'preview'>('wysiwyg');
  const [isTocOpen, setIsTocOpen] = useState<boolean>(false);
  const [showLineNumbers, setShowLineNumbers] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('aipodium_editor_line_numbers');
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });
  const [showIndentGuides, setShowIndentGuides] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('aipodium_editor_indent_guides');
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });
  const [showStickyScroll, setShowStickyScroll] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('aipodium_editor_sticky_scroll');
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });
  const [isLeftPanelPinned, setIsLeftPanelPinned] = useState<boolean>(() => {
    try {
      return localStorage.getItem('aipodium_left_panel_pinned') === 'true';
    } catch {
      return false;
    }
  });
  const [isRightPanelPinned, setIsRightPanelPinned] = useState<boolean>(() => {
    try {
      return localStorage.getItem('aipodium_right_panel_pinned') === 'true';
    } catch {
      return false;
    }
  });
  const [quickJumpRequest, setQuickJumpRequest] = useState<{ mode: 'line' | 'page'; nonce: number } | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem('aipodium_left_panel_pinned', String(isLeftPanelPinned));
    } catch {}
  }, [isLeftPanelPinned]);

  useEffect(() => {
    try {
      localStorage.setItem('aipodium_right_panel_pinned', String(isRightPanelPinned));
    } catch {}
  }, [isRightPanelPinned]);

  useEffect(() => {
    try {
      localStorage.setItem('aipodium_editor_line_numbers', String(showLineNumbers));
    } catch {}
  }, [showLineNumbers]);

  useEffect(() => {
    try {
      localStorage.setItem('aipodium_editor_indent_guides', String(showIndentGuides));
    } catch {}
  }, [showIndentGuides]);

  useEffect(() => {
    try {
      localStorage.setItem('aipodium_editor_sticky_scroll', String(showStickyScroll));
    } catch {}
  }, [showStickyScroll]);
  const [activeTocIndex, setActiveTocIndex] = useState<number>(0);
  const tocItemRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const [isSsotAuditorOpen, setIsSsotAuditorOpen] = useState<boolean>(false);
  const [showMarkdownHelp, setShowMarkdownHelp] = useState<boolean>(false);
  const [showTablePicker, setShowTablePicker] = useState<boolean>(false);
  const tableButtonRef = useRef<HTMLButtonElement | null>(null);
  const helpButtonRef = useRef<HTMLButtonElement | null>(null);
  const [isAiCleaning, setIsAiCleaning] = useState<boolean>(false);
  const [isDrawingOverlayOpen, setIsDrawingOverlayOpen] = useState<boolean>(false);

  // Editor Font Size State (12px ~ 22px, Default 13px - matches chat window)
  const [editorFontSize, setEditorFontSize] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('editor_font_size');
      if (saved) {
        const parsed = parseInt(saved, 10);
        if (parsed === 15) return 13;
        if (!isNaN(parsed) && parsed >= 12 && parsed <= 22) {
          return parsed;
        }
      }
    } catch {}
    return 13;
  });
  const editorContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      localStorage.setItem('editor_font_size', editorFontSize.toString());
    } catch {}
    document.documentElement.style.setProperty('--editor-font-size', `${editorFontSize}px`);
  }, [editorFontSize]);

  // Fast SSOT Consistency & Drift Analysis Summary for Toolbar Badge
  const ssotAuditSummary = useMemo(() => analyzeSSOTDriftLocally(editorContent), [editorContent]);

  // Council of Critics Multi-Perspective Document Review Modal State
  const councilSummary = useMemo(() => evaluateDocumentLocally(editorContent), [editorContent]);

  // Jump to specific line in OptimizedEditor
  const handleJumpToLine = useCallback((lineNumber: number) => {
    if (!editorRef.current) return;
    const textarea = editorRef.current;
    const lines = textarea.value.split('\n');
    let charPos = 0;
    for (let i = 0; i < Math.min(lineNumber - 1, lines.length); i++) {
      charPos += lines[i].length + 1;
    }
    textarea.focus();
    textarea.setSelectionRange(charPos, charPos + (lines[lineNumber - 1]?.length || 0));
    const lineHeight = 22;
    textarea.scrollTop = Math.max(0, (lineNumber - 5) * lineHeight);
  }, []);

  // Multi-Tab Document States (Single Unified VS Code-like Tab Bar)
  const [openTabs, setOpenTabs] = useState<string[]>(['Untitled-1.md']);
  // In-Memory Untitled Document States (Temporary tabs without physical files)
  const [untitledDocs, setUntitledDocs] = useState<Record<string, string>>({ 'Untitled-1.md': '' });

  const untitledCounterRef = useRef<number>(2);

  // File Explorer State
  const [files, setFiles] = useState<Record<string, string>>(() => getCleanGuestSampleWorkspace());
  const [currentActiveFile, setCurrentActiveFile] = useState<string>('Untitled-1.md');

  // File Explorer Folder Assignments & Drag-and-Drop State
  const [fileFolders, setFileFolders] = useState<Record<string, string>>(() => getCleanGuestSampleFolders());

  const [draggedType, setDraggedType] = useState<'project' | 'file' | null>(null);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverTargetId, setDragOverTargetId] = useState<string | null>(null);
  const [dragDropPosition, setDragDropPosition] = useState<'before' | 'after' | 'inside' | null>(null);

  // Global Search Bar Query for File Explorer
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Trash & Warning Confirmation States
  const [trashSessions, setTrashSessions] = useState<ChatSession[]>([]);
  const [deleteConfirmSession, setDeleteConfirmSession] = useState<ChatSession | null>(null);
  const [deleteConfirmFile, setDeleteConfirmFile] = useState<string | null>(null);
  const [deleteConfirmFolder, setDeleteConfirmFolder] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<(() => void) | null>(null);
  const [openFolders, setOpenFolders] = useState<Record<string, boolean>>({});
  const [focusedTreeItemId, setFocusedTreeItemId] = useState<string | null>(null);
  const [editingTreeTarget, setEditingTreeTarget] = useState<RenameTarget | null>(null);
  const fileTreeRef = useRef<HTMLDivElement>(null);

  // Reliable, smooth auto-scroll helper for the file tree container without triggering window/parent scroll
  const scrollToTreeItem = useCallback((itemId: string) => {
    const container = fileTreeRef.current;
    if (!container) return;
    const el = document.getElementById(`tree-item-${itemId}`);
    if (!el) return;

    const containerRect = container.getBoundingClientRect();
    const elRect = el.getBoundingClientRect();

    if (elRect.top < containerRect.top) {
      container.scrollTop -= (containerRect.top - elRect.top) + 8;
    } else if (elRect.bottom > containerRect.bottom) {
      container.scrollTop += (elRect.bottom - containerRect.bottom) + 8;
    }
  }, []);

  // Dynamically resolve currently selected or focused project/folder path for bottom status bar and navigation
  const getCurrentDisplayPath = (): string => {
    let targetSessionTitle = '';
    let targetSubpath = '';

    if (focusedTreeItemId) {
      if (focusedTreeItemId.startsWith('session:')) {
        const sId = focusedTreeItemId.replace('session:', '');
        const s = sessions.find((sess) => sess.id === sId);
        if (s) targetSessionTitle = s.title;
      } else if (focusedTreeItemId.startsWith('folder:')) {
        const fullKey = focusedTreeItemId.replace('folder:', '');
        const slashIdx = fullKey.indexOf('/');
        if (slashIdx !== -1) {
          targetSessionTitle = fullKey.substring(0, slashIdx);
          targetSubpath = fullKey.substring(slashIdx + 1);
        } else {
          targetSessionTitle = fullKey;
        }
      } else if (focusedTreeItemId.startsWith('file:')) {
        const filePath = focusedTreeItemId.replace('file:', '');
        const lastSlash = filePath.lastIndexOf('/');
        if (lastSlash !== -1) {
          targetSubpath = filePath.substring(0, lastSlash);
        }
        const assignedFolder = fileFolders[filePath];
        if (assignedFolder) {
          targetSessionTitle = assignedFolder;
        } else {
          const activeS = sessions.find((s) => s.id === activeSessionId);
          if (activeS) targetSessionTitle = activeS.title;
        }
      }
    }

    if (!targetSessionTitle && !targetSubpath) {
      const activeS = sessions.find((s) => s.id === activeSessionId);
      targetSessionTitle = activeS?.title || activeWorkspace.name || 'Workspace';
      if (currentActiveFile && currentActiveFile.includes('/')) {
        const lastSlash = currentActiveFile.lastIndexOf('/');
        targetSubpath = currentActiveFile.substring(0, lastSlash);
      }
    }

    const basePath = activeWorkspace.path || `/${activeWorkspace.name}`;

    if (activeWorkspace.type === 'gdrive') {
      const parts = [activeWorkspace.name];
      if (targetSessionTitle && targetSessionTitle !== activeWorkspace.name) parts.push(targetSessionTitle);
      if (targetSubpath) parts.push(targetSubpath);
      return `Google Drive:/${parts.join('/')}`;
    }

    if (activeWorkspace.type === 'github') {
      const base = `github.com/${activeWorkspace.githubOwner || 'org'}/${activeWorkspace.githubRepo || activeWorkspace.name}`;
      const parts = [];
      if (targetSessionTitle && targetSessionTitle !== activeWorkspace.name && targetSessionTitle !== activeWorkspace.githubRepo) {
        parts.push(targetSessionTitle);
      }
      if (targetSubpath) parts.push(targetSubpath);
      return parts.length ? `${base}/${parts.join('/')}` : base;
    }

    const normalizedBase = basePath.replace(/\/+$/, '');
    const baseSegments = normalizedBase.split('/');
    const lastSegment = baseSegments[baseSegments.length - 1];

    let fullFolderPath = normalizedBase;
    if (targetSessionTitle) {
      if (lastSegment.toLowerCase() === targetSessionTitle.toLowerCase()) {
        fullFolderPath = normalizedBase;
      } else {
        if (baseSegments.length > 1) {
          const parentDir = baseSegments.slice(0, -1).join('/');
          fullFolderPath = `${parentDir}/${targetSessionTitle}`;
        } else {
          fullFolderPath = `~/${targetSessionTitle}`;
        }
      }
    }

    if (targetSubpath) {
      fullFolderPath = `${fullFolderPath}/${targetSubpath}`;
    }

    return fullFolderPath;
  };

  // Chat History Session Search State
  const [sessionSearchQuery, setSessionSearchQuery] = useState<string>('');

  // @ Workspace Mention / Reference System State (우측 워크스페이스 폴더/파일 @ 참조)
  const [showMentionMenu, setShowMentionMenu] = useState<boolean>(false);
  const [mentionQuery, setMentionQuery] = useState<string>('');
  const [mentionStartIndex, setMentionStartIndex] = useState<number>(-1);
  const [mentionSelectedIndex, setMentionSelectedIndex] = useState<number>(0);
  const [mentionFilterType, setMentionFilterType] = useState<'all' | 'folders' | 'files'>('all');
  const mentionListRef = useRef<HTMLDivElement>(null);
  const mentionItemRefs = useRef<(HTMLDivElement | null)[]>([]);

  // Close mention menu on outside click
  useEffect(() => {
    const handleMentionClickOutside = (e: MouseEvent) => {
      if (
        mentionDropdownRef.current &&
        !mentionDropdownRef.current.contains(e.target as Node) &&
        chatInputRef.current &&
        !chatInputRef.current.contains(e.target as Node)
      ) {
        setShowMentionMenu(false);
      }
    };
    document.addEventListener('mousedown', handleMentionClickOutside);
    return () => document.removeEventListener('mousedown', handleMentionClickOutside);
  }, []);

  // Synchronize vertical scroll with highlight / keyboard navigation in mention list
  useEffect(() => {
    if (showMentionMenu && mentionListRef.current) {
      const activeElement = mentionItemRefs.current[mentionSelectedIndex];
      if (activeElement) {
        activeElement.scrollIntoView({
          block: 'nearest',
          behavior: 'smooth'
        });
      }
    }
  }, [mentionSelectedIndex, showMentionMenu]);

  // Generate list of workspace folders and files for @ mention referencing
  const allMentionItems = useMemo<MentionItem[]>(() => {
    const items: MentionItem[] = [];

    // 1. Workspace Folders (from sessions & fileFolders)
    const folderSet = new Set<string>();
    sessions.forEach((s) => {
      if (s.title) folderSet.add(s.title);
    });
    Object.values(fileFolders).forEach((f: string) => {
      if (f) folderSet.add(f);
    });

    folderSet.forEach((folderName) => {
      const containedFiles = Object.keys(files).filter(
        (f) => (fileFolders[f] || folderName) === folderName || f === `${folderName}.md`
      );
      items.push({
        id: `folder-${folderName}`,
        type: 'folder',
        name: folderName,
        detail: translateMessage('mFilesCount', containedFiles.length),
        path: folderName
      });
    });

    // 2. Workspace Files
    Object.keys(files).forEach((fname) => {
      const parentFolder = fileFolders[fname] || 'AI 지식 비서';
      const fileContent = files[fname] || '';
      const sizeKb = (fileContent.length / 1024).toFixed(1);
      const sizeStr = fileContent.length >= 1024 ? `${sizeKb} KB` : `${fileContent.length} B`;
      items.push({
        id: `file-${fname}`,
        type: 'file',
        name: fname,
        detail: sizeStr,
        folder: parentFolder,
        path: `${parentFolder}/${fname}`
      });
    });

    return items;
  }, [sessions, files, fileFolders]);

  const filteredMentionItems = useMemo(() => {
    let list = allMentionItems;
    if (mentionFilterType === 'folders') {
      list = list.filter((i) => i.type === 'folder');
    } else if (mentionFilterType === 'files') {
      list = list.filter((i) => i.type === 'file');
    }

    if (!mentionQuery.trim()) return list;

    const q = mentionQuery.toLowerCase().trim();
    return list.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        (item.folder && item.folder.toLowerCase().includes(q)) ||
        (item.detail && item.detail.toLowerCase().includes(q))
    );
  }, [allMentionItems, mentionFilterType, mentionQuery]);

  // Insert mention tag into chat input
  const handleSelectMention = useCallback((item: MentionItem) => {
    const textarea = chatInputRef.current;
    const cursorPos = textarea ? textarea.selectionStart : chatInput.length;
    const start = mentionStartIndex !== -1 ? mentionStartIndex : cursorPos;

    const tag = item.type === 'folder' ? `@[folder ${item.name}] ` : `@[file ${item.name}] `;
    const beforeAt = chatInput.slice(0, start);
    const afterCursor = chatInput.slice(cursorPos);
    const newText = beforeAt + tag + afterCursor;

    setChatInput(newText);
    setShowMentionMenu(false);
    setMentionQuery('');
    setMentionStartIndex(-1);

    showToast(translateMessage('m022', translateMessage(item.type === 'folder' ? 'wFolder' : 'wFile'), item.name));

    setTimeout(() => {
      if (chatInputRef.current) {
        chatInputRef.current.focus();
        const nextPos = start + tag.length;
        chatInputRef.current.setSelectionRange(nextPos, nextPos);
      }
    }, 15);
  }, [chatInput, mentionStartIndex]);

  // Handle typing inside chat textarea with @ detection
  const handleChatInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    const cursorPos = e.target.selectionStart;
    setChatInput(val);
    adjustChatInputHeight();

    // Look back from cursorPos to find @
    const textBeforeCursor = val.slice(0, cursorPos);
    const lastAtIndex = textBeforeCursor.lastIndexOf('@');

    if (lastAtIndex !== -1) {
      const charBeforeAt = lastAtIndex > 0 ? textBeforeCursor[lastAtIndex - 1] : ' ';
      const textAfterAt = textBeforeCursor.slice(lastAtIndex + 1);

      // Check if preceded by space or start of line, and no newline in textAfterAt
      if (/[\s\n]/.test(charBeforeAt) || lastAtIndex === 0) {
        if (!/[\n]/.test(textAfterAt) && textAfterAt.length <= 40) {
          setMentionStartIndex(lastAtIndex);
          setMentionQuery(textAfterAt);
          setShowMentionMenu(true);
          setMentionSelectedIndex(0);
          return;
        }
      }
    }

    setShowMentionMenu(false);
  };

  // Keyboard navigation for @ mention menu
  const handleChatInputKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (showMentionMenu && filteredMentionItems.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setMentionSelectedIndex((prev) => (prev + 1) % filteredMentionItems.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setMentionSelectedIndex((prev) => (prev - 1 + filteredMentionItems.length) % filteredMentionItems.length);
        return;
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        const selected = filteredMentionItems[mentionSelectedIndex];
        if (selected) {
          handleSelectMention(selected);
        }
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setShowMentionMenu(false);
        return;
      }
    }

    // Ctrl+Enter or Cmd+Enter to send
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      setShowMentionMenu(false);
      handleSendMessage();
    }
  };

  // Dedicated button to trigger @ mention
  const handleTriggerMention = () => {
    const textarea = chatInputRef.current;
    const cursorPos = textarea ? textarea.selectionStart : chatInput.length;
    const before = chatInput.slice(0, cursorPos);
    const after = chatInput.slice(cursorPos);
    const newText = before + '@' + after;

    setChatInput(newText);
    setMentionStartIndex(cursorPos);
    setMentionQuery('');
    setShowMentionMenu(true);
    setMentionSelectedIndex(0);

    setTimeout(() => {
      if (chatInputRef.current) {
        chatInputRef.current.focus();
        chatInputRef.current.setSelectionRange(cursorPos + 1, cursorPos + 1);
      }
    }, 15);
  };

  // Ghost Writer Mode State (고스트 라이터 모드: 영어 번역 & 영작 연습 기능)
  const [ghostWriterLevel, setGhostWriterLevel] = useState<GhostWriterLevel>(() => {
    return preferences.ghostWriterLevel || 'off';
  });
  const [ghostTargetEnglish, setGhostTargetEnglish] = useState<string>('');
  const [ghostTemplateText, setGhostTemplateText] = useState<string>('');
  const [ghostUserInput, setGhostUserInput] = useState<string>('');
  const [ghostShowFullAnswer, setGhostShowFullAnswer] = useState<boolean>(false);
  const [isGhostLoading, setIsGhostLoading] = useState<boolean>(false);
  const ghostInputRef = useRef<HTMLTextAreaElement>(null);

  // Ghost Text Masking by Level (100% / 70% / 50% / 30%)
  // Uses 1:1 character-length middle-dot hints instead of fixed-width blank parentheses
  // so translucent ghost text aligns pixel-for-pixel behind the user's cursor.
  const generateGhostTemplate = useCallback((englishText: string, level: GhostWriterLevel): string => {
    if (!englishText) return '';
    if (level === '100') {
      return englishText;
    }

    const maskWordKeepingLength = (word: string, keepPrefixChars: number = 1): string => {
      const match = word.match(/^([^a-zA-Z0-9]*)([a-zA-Z0-9]+)([^a-zA-Z0-9]*)$/);
      if (!match) return word;
      const [, leading, core, trailing] = match;
      if (core.length <= keepPrefixChars) return word;
      const visible = core.slice(0, keepPrefixChars);
      const masked = '·'.repeat(core.length - keepPrefixChars);
      return `${leading}${visible}${masked}${trailing}`;
    };

    const words = englishText.split(' ');

    if (level === '70') {
      // 70% Level (Beginner): 70% fully visible; longer keywords show 2-char prefix + exact-length ghost dots
      return words.map((w, idx) => {
        const clean = w.replace(/[^a-zA-Z0-9]/g, '');
        if (clean.length >= 5 && (idx % 3 === 0 || idx % 4 === 0)) {
          return maskWordKeepingLength(w, 2);
        }
        return w;
      }).join(' ');
    }

    if (level === '50') {
      // 50% Level (Intermediate): Structure words visible; content words show 1st letter + exact-length ghost dots
      const structureWords = new Set([
        'compare', 'the', 'differences', 'in', 'between', 'and', 'for', 'to', 'of', 'how', 'explain',
        'provide', 'a', 'an', 'with', 'using', 'regarding', 'on', 'is', 'are', 'by', 'from', 'into',
        'write', 'evaluate', 'analyze', 'step-by-step', 'modern', 'guide', 'does', 'it', 'can', 'this',
        'really', 'please', 'help', 'me'
      ]);

      return words.map((w) => {
        const clean = w.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
        if (!structureWords.has(clean) && clean.length > 2) {
          return maskWordKeepingLength(w, 1);
        }
        return w;
      }).join(' ');
    }

    if (level === '30') {
      // 30% Level (Advanced): Bare framework words visible; remaining words show 1st letter + exact-length ghost dots
      const bareWords = new Set(['compare', 'explain', 'write', 'the', 'in', 'and', 'to', 'between', 'does', 'can', 'please']);
      return words.map((w) => {
        const clean = w.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
        if (!bareWords.has(clean) && clean.length > 1) {
          return maskWordKeepingLength(w, 1);
        }
        return w;
      }).join(' ');
    }

    return englishText;
  }, []);

  // Generate Ghost Text on explicit trigger (Enter, Tab, or Button click)
  const handleGenerateGhostText = useCallback(async (textToTranslate?: string) => {
    const raw = (textToTranslate !== undefined ? textToTranslate : chatInput).trim();
    if (!raw) {
      showToast(translateMessage('m023'));
      return;
    }

    setIsGhostLoading(true);
    setGhostTargetEnglish('');
    setGhostTemplateText('');
    setGhostUserInput('');
    setGhostShowFullAnswer(false);

    // If input is already purely English, use it directly without a redundant AI translation call
    const isAlreadyEnglish = /^[\x00-\x7F\s\d.,!?'"-]+$/.test(raw) && /[a-zA-Z]{3,}/.test(raw);
    if (isAlreadyEnglish) {
      setGhostTargetEnglish(raw);
      setGhostTemplateText(generateGhostTemplate(raw, ghostWriterLevel));
      setIsGhostLoading(false);
      setTimeout(() => ghostInputRef.current?.focus(), 50);
      return;
    }

    const cleanTranslationOutput = (text: string): string => {
      return text
        .trim()
        .replace(/^```[\w-]*\n?|\n?```$/g, '')
        .replace(/^(?:Translated(?:\s+English)?(?:\s+prompt|\s+text)?|English(?:\s+translation|\s+prompt)?|Translation|번역(?:\s*결과)?)\s*[:：]\s*/i, '')
        .trim()
        .replace(/^["'“”](.*)["'“”]$/s, '$1')
        .trim();
    };

    const isAdapterErrorOutput = (text: string): boolean => {
      const trimmed = text.trim();
      return (
        !trimmed ||
        /^\*\*(?:AI 통신 안내|연결 오류|오류|API 오류|인증 오류)/i.test(trimmed) ||
        /^(?:Error:|API Error:|Failed to )/i.test(trimmed)
      );
    };

    const systemPrompt =
      'You are a professional technical translator. Translate the user text accurately into natural, concise English. Output ONLY the translated English text with no prefixes, labels, quotes, markdown, or explanations.';
    const userPrompt = `Translate the following text into natural, concise English. Output ONLY the translated English text:\n\n${raw}`;

    // Resolve dedicated Ghost Writer model (never overwritten by Omni Bar selection)
    const configuredGhostModel = ghostWriterModel?.trim() || '';
    const isConfiguredGhostConnected =
      Boolean(configuredGhostModel) &&
      (ghostWriterModelOptions.length === 0 ||
        ghostWriterModelOptions.some((m) => m.id === configuredGhostModel));
    const activeGhostModel = isConfiguredGhostConnected
      ? configuredGhostModel
      : ghostWriterModelOptions[0]?.id || configuredGhostModel || selectedModel;

    let targetEn = '';

    try {
      if (ghostWriterModel === WEB_LLM_MODEL_ID || ghostWriterModel === 'Qwen2.5-0.5B-Instruct' || activeGhostModel === WEB_LLM_MODEL_ID || activeGhostModel === 'Qwen2.5-0.5B-Instruct') {
        let fullText = '';
        await streamWebLLMCompletion(
          [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt }
          ],
          (chunk: string) => {
            fullText += chunk;
          },
          0.3
        );
        const cleaned = cleanTranslationOutput(fullText);
        if (!isAdapterErrorOutput(cleaned)) {
          targetEn = cleaned;
        }
      } else {
        const isExplicitCloudGhost =
          availableChatModels.find((m) => m.id === activeGhostModel)?.group === 'cloud' ||
          /^(gemini-|gpt-|o1-|o3-|claude-|deepseek-chat|deepseek-reasoner|groq-)/i.test(activeGhostModel) ||
          activeGhostModel === 'llama-3.3-70b-versatile' ||
          activeGhostModel === 'llama-3.1-8b-instant';
        const isLocalModel =
          isLocalOllamaModelId(activeGhostModel, availableChatModels) ||
          (!isExplicitCloudGhost && (provider === 'local-pc' || provider === 'local-server'));

        if (isLocalModel) {
          const cleanEndpoint = (localEndpointAddress || 'http://localhost:11434').trim().replace(/\/+$/, '');
          const cleanOllamaModel = activeGhostModel.trim().replace(/^ollama\//i, '');
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 30000);
          try {
            const res = await fetch(`${cleanEndpoint}/api/chat`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              signal: controller.signal,
              body: JSON.stringify({
                model: cleanOllamaModel,
                messages: [
                  { role: 'system', content: systemPrompt },
                  { role: 'user', content: userPrompt }
                ],
                stream: false
              })
            });
            if (!res.ok) {
              throw new Error(`Ollama HTTP ${res.status}`);
            }
            const data = await res.json();
            const piece = data?.message?.content || data?.response || '';
            const cleaned = cleanTranslationOutput(piece);
            if (!isAdapterErrorOutput(cleaned)) {
              targetEn = cleaned;
            }
          } finally {
            clearTimeout(timeoutId);
          }
        } else {
          // Cloud model (Gemini, OpenAI, Anthropic, DeepSeek, Groq via CloudAdapter with direct BYOK fallback)
          const targetApiKey = getApiKeyForModel(activeGhostModel) || cloudApiKey;
          let ghostTranslated = '';
          await aiClient.streamCompletion('cloud', {
            model: activeGhostModel,
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content: userPrompt }
            ],
            temperature: 0.3,
            apiKey: targetApiKey || undefined,
            systemInstruction: systemPrompt,
            onChunk: (delta: string) => {
              ghostTranslated += delta;
            }
          });
          const cleaned = cleanTranslationOutput(ghostTranslated);
          if (isAdapterErrorOutput(cleaned)) {
            throw new Error(cleaned || 'Translation failed');
          }
          targetEn = cleaned;
        }
      }
    } catch {
      setIsGhostLoading(false);
      showToast(translateMessage('m025'), 'error');
      return;
    }

    if (!targetEn) {
      setIsGhostLoading(false);
      showToast(translateMessage('m025'), 'error');
      return;
    }

    setGhostTargetEnglish(targetEn);

    const template = generateGhostTemplate(targetEn, ghostWriterLevel);
    setGhostTemplateText(template);

    setIsGhostLoading(false);

    setTimeout(() => {
      ghostInputRef.current?.focus();
    }, 50);

    showToast(translateMessage('m026'));
  }, [chatInput, ghostWriterModel, ghostWriterModelOptions, selectedModel, ghostWriterLevel, availableChatModels, provider, localEndpointAddress, cloudApiKey, generateGhostTemplate, showToast]);

  // When ghostWriterLevel changes, update template if ghostTargetEnglish already exists
  useEffect(() => {
    if (ghostWriterLevel !== 'off' && ghostTargetEnglish) {
      const template = generateGhostTemplate(ghostTargetEnglish, ghostWriterLevel);
      setGhostTemplateText(template);
    }
  }, [ghostWriterLevel, ghostTargetEnglish, generateGhostTemplate]);

  // Handle typing inside Ghost Writer practice input
  const handleGhostUserInputChange = useCallback((val: string) => {
    setGhostUserInput(val);

    if (!ghostTargetEnglish) return;

    // Check character-by-character against ghostTargetEnglish
    let typos = 0;
    for (let i = 0; i < val.length; i++) {
      if (i < ghostTargetEnglish.length) {
        if (val[i].toLowerCase() !== ghostTargetEnglish[i].toLowerCase()) {
          typos++;
        }
      } else {
        typos++;
      }
    }

    // If 3 typos or more, reveal full correct answer as ghost text
    if (typos >= 3 && !ghostShowFullAnswer) {
      setGhostShowFullAnswer(true);
      showToast(translateMessage('m027'));
    }
  }, [ghostTargetEnglish, ghostShowFullAnswer, showToast]);

  // Keyboard shortcut handler for Ghost Writer input
  const handleGhostInputKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      // Auto-complete or fill next word
      if (ghostTargetEnglish) {
        setGhostUserInput(ghostTargetEnglish);
            showToast(translateMessage('m028'));
      }
      return;
    }

    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      handleSendGhostMessage();
    }
  };

  // Send message specifically from Ghost Writer
  const handleSendGhostMessage = () => {
    const promptToSend = ghostUserInput.trim() || ghostTargetEnglish;
    if (!promptToSend && !chatInput.trim() && chatAttachments.length === 0) return;

    handleSendMessage(promptToSend || chatInput, {
      originalText: chatInput.trim(),
      translatedText: promptToSend,
      ghostWriterLevel: ghostWriterLevel
    });

    setGhostUserInput('');
    setGhostShowFullAnswer(false);
  };

  // Recent AI Changes Notification State
  const [recentAiChanges, setRecentAiChanges] = useState<{
    file: string;
    source: string;
    timestamp: string;
    preview: string;
  } | null>(null);
  const [hasUnreadAiChanges, setHasUnreadAiChanges] = useState<boolean>(false);

  // Fixed Optimal Panels (Golden Ratio Layout) & Pure Collapsible State
  const mainContainerRef = useRef<HTMLElement>(null);

  // Responsive Golden Ratio Panel Widths:
  // - Ultra-wide (>= 1920px): Chat 28%, Editor 54%, Explorer 18%
  // - Standard Laptop (1440px - 1600px): Chat 32%, Editor 48%, Explorer 20%
  // - Clamps: Chat (360px ~ 520px), Explorer (200px ~ 420px), Editor (>= 360px)
  // - Persisted in localStorage ('aipodium_panel_widths')
  const [panelWidths, setPanelWidths] = useState<PanelWidths>(() => {
    const saved = loadSavedPanelWidths();
    if (saved) return saved;
    const w = typeof window !== 'undefined' ? window.innerWidth : 1440;
    return calculateDefaultPanelWidths(w);
  });

  const [activeResizer, setActiveResizer] = useState<'chat' | 'explorer' | null>(null);

  // Persist toggle states in localStorage:
  // aipodium_left_drawer_open: boolean
  // aipodium_right_drawer_open: boolean
  const [isLeftPanelVisible, setIsLeftPanelVisible] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    if (window.innerWidth >= 1280) return true;
    const saved = localStorage.getItem('aipodium_left_drawer_open') ?? localStorage.getItem('aipodium_left_panel_visible');
    return saved === 'true';
  });

  const [isRightPanelVisible, setIsRightPanelVisible] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    if (window.innerWidth >= 1280) return true;
    const saved = localStorage.getItem('aipodium_right_drawer_open') ?? localStorage.getItem('aipodium_right_panel_visible');
    return saved === 'true';
  });

  // Smooth mouse drag resizer for Left Pane (ChatPanel <-> UnifiedEditor)
  const handleLeftResizeStart = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setActiveResizer('chat');

    const handleMouseMove = (moveEvent: MouseEvent) => {
      moveEvent.preventDefault();
      if (!mainContainerRef.current) return;
      const mainRect = mainContainerRef.current.getBoundingClientRect();
      const rawWidth = moveEvent.clientX - mainRect.left;
      const rightPanelWidth = isRightPanelVisible ? panelWidths.explorer : 40;
      const clampedWidth = clampChatWidth(rawWidth, mainRect.width, rightPanelWidth);
      setPanelWidths((prev) => {
        if (prev.chat === clampedWidth) return prev;
        return { ...prev, chat: clampedWidth };
      });
    };

    const handleMouseUp = () => {
      setActiveResizer(null);
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      setPanelWidths((latest) => {
        savePanelWidths(latest);
        return latest;
      });
    };

    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
  }, [isRightPanelVisible, panelWidths.explorer]);

  // Smooth mouse drag resizer for Right Pane (UnifiedEditor <-> WorkspaceDrawer)
  const handleRightResizeStart = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setActiveResizer('explorer');

    const handleMouseMove = (moveEvent: MouseEvent) => {
      moveEvent.preventDefault();
      if (!mainContainerRef.current) return;
      const mainRect = mainContainerRef.current.getBoundingClientRect();
      const rawWidth = mainRect.right - moveEvent.clientX;
      const chatPanelWidth = isLeftPanelVisible ? panelWidths.chat : 40;
      const clampedWidth = clampExplorerWidth(rawWidth, mainRect.width, chatPanelWidth);
      setPanelWidths((prev) => {
        if (prev.explorer === clampedWidth) return prev;
        return { ...prev, explorer: clampedWidth };
      });
    };

    const handleMouseUp = () => {
      setActiveResizer(null);
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      setPanelWidths((latest) => {
        savePanelWidths(latest);
        return latest;
      });
    };

    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
  }, [isLeftPanelVisible, panelWidths.chat]);

  const [windowWidth, setWindowWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1440
  );
  useEffect(() => {
    const onResize = () => setWindowWidth(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  const isMobile = windowWidth < 768;
  const [mobileTab, setMobileTab] = useState<'chat' | 'editor' | 'explorer'>('chat');

  const [isSection2Collapsed, setIsSection2Collapsed] = useState<boolean>(false);

  // Derived collapsed states for backwards compatibility across existing handlers
  const isSection1Collapsed = !isLeftPanelVisible;
  const isSection3Collapsed = !isRightPanelVisible;

  const setIsSection1Collapsed = useCallback((collapsed: boolean | ((prev: boolean) => boolean)) => {
    setIsLeftPanelVisible((prevVisible) => {
      const nextCollapsed = typeof collapsed === 'function' ? collapsed(!prevVisible) : collapsed;
      const nextVisible = !nextCollapsed;
      try {
        localStorage.setItem('aipodium_left_drawer_open', String(nextVisible));

        localStorage.setItem('aipodium_left_panel_visible', String(nextVisible));
      } catch {}
      return nextVisible;
    });
  }, []);

  const setIsSection3Collapsed = useCallback((collapsed: boolean | ((prev: boolean) => boolean)) => {
    setIsRightPanelVisible((prevVisible) => {
      const nextCollapsed = typeof collapsed === 'function' ? collapsed(!prevVisible) : collapsed;
      const nextVisible = !nextCollapsed;
      try {
        localStorage.setItem('aipodium_right_drawer_open', String(nextVisible));

        localStorage.setItem('aipodium_right_panel_visible', String(nextVisible));
      } catch {}
      return nextVisible;
    });
  }, []);

  const toggleLeftPanel = useCallback((force?: boolean) => {
    setIsLeftPanelVisible((prev) => {
      const next = typeof force === 'boolean' ? force : !prev;
      try {
        localStorage.setItem('aipodium_left_drawer_open', String(next));

        localStorage.setItem('aipodium_left_panel_visible', String(next));
      } catch {}
      return next;
    });
  }, []);

  const toggleRightPanel = useCallback((force?: boolean) => {
    setIsRightPanelVisible((prev) => {
      const next = typeof force === 'boolean' ? force : !prev;
      try {
        localStorage.setItem('aipodium_right_drawer_open', String(next));

        localStorage.setItem('aipodium_right_panel_visible', String(next));
      } catch {}
      return next;
    });
  }, []);

  const applyDefaultPanelsForCurrentDevice = useCallback(() => {
    const isDesktop = typeof window !== 'undefined' ? window.innerWidth >= 1280 : true;
    if (isDesktop) {
      setIsLeftPanelVisible(true);
      setIsRightPanelVisible(true);
      setIsProjectListOpen(true);
      try {
        localStorage.setItem('aipodium_left_drawer_open', 'true');
        localStorage.setItem('aipodium_left_panel_visible', 'true');
        localStorage.setItem('aipodium_right_drawer_open', 'true');
        localStorage.setItem('aipodium_right_panel_visible', 'true');
        localStorage.setItem('aipodium_project_drawer_open', 'true');

      } catch {}
    } else {
      setIsLeftPanelVisible(false);
      setIsRightPanelVisible(false);
      try {
        localStorage.setItem('aipodium_left_drawer_open', 'false');
        localStorage.setItem('aipodium_left_panel_visible', 'false');
        localStorage.setItem('aipodium_right_drawer_open', 'false');

        localStorage.setItem('aipodium_right_panel_visible', 'false');
      } catch {}
    }
    setIsSection2Collapsed(false);
  }, []);

  const handleSelectEditorViewMode = useCallback(
    (nextMode: 'wysiwyg' | 'vibe-canvas' | 'markdown' | 'edit' | 'split' | 'preview' | string) => {
      const normalizedMode: 'wysiwyg' | 'vibe-canvas' | 'markdown' | 'split' | 'preview' =
        nextMode === 'vibe-canvas' || nextMode === 'vibe'
          ? 'vibe-canvas'
          : nextMode === 'markdown' || nextMode === 'edit'
          ? 'markdown'
          : nextMode === 'split'
          ? 'split'
          : nextMode === 'preview'
          ? 'preview'
          : 'wysiwyg';

      setEditorTab(normalizedMode);
      setSessions((prev) =>
        prev.map((s) => (s.id === activeSessionId ? { ...s, editorTab: normalizedMode } : s))
      );

      if (normalizedMode === 'vibe-canvas') {
        setIsSection1Collapsed(true);
        setIsSection3Collapsed(true);
      }
    },
    [activeSessionId, setIsSection1Collapsed, setIsSection3Collapsed]
  );

  // Responsive fallback on mobile/tablet viewport resize and default golden ratio calculation
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth < 1280) {
        const savedLeft = localStorage.getItem('aipodium_left_drawer_open') ?? localStorage.getItem('aipodium_left_panel_visible');
        const savedRight = localStorage.getItem('aipodium_right_drawer_open') ?? localStorage.getItem('aipodium_right_panel_visible');

        if (savedLeft === null) setIsLeftPanelVisible(false);
        if (savedRight === null) setIsRightPanelVisible(false);
      } else {
        const savedWidths = loadSavedPanelWidths();
        if (!savedWidths) {
          setPanelWidths(calculateDefaultPanelWidths(window.innerWidth));
        }
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Lightweight Micro-Animation on Initial Load (runs strictly once upon initial mount)
  const [hasInitialMounted, setHasInitialMounted] = useState<boolean>(false);
  const [isInitialAnimating, setIsInitialAnimating] = useState<boolean>(true);

  useEffect(() => {
    const rAF = requestAnimationFrame(() => {
      setHasInitialMounted(true);
    });
    const timer = setTimeout(() => {
      setIsInitialAnimating(false);
    }, 380);

    return () => {
      cancelAnimationFrame(rAF);
      clearTimeout(timer);
    };
  }, []);

  // Auto-collapse Section 1 (AI Chat) when a PDF tab is active to allocate wide space
  const prevActiveFilePdfRef = useRef<string>(currentActiveFile);
  useEffect(() => {
    const isPdf = currentActiveFile.toLowerCase().endsWith('.pdf');
    const wasPdf = prevActiveFilePdfRef.current.toLowerCase().endsWith('.pdf');
    prevActiveFilePdfRef.current = currentActiveFile;

    if (isPdf && !wasPdf) {
      setIsLeftPanelVisible(false);
    }
  }, [currentActiveFile]);


  const chatContainerRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<HTMLTextAreaElement>(null);
  const tiptapEditorRef = useRef<LexicalEditorRef>(null);
  const unifiedEditorRef = useRef<UnifiedEditorRef>(null);
  const lastActiveTextTargetRef = useRef<'editor' | 'chat'>('chat');
  const [editorSelection, setEditorSelection] = useState<EditorSelectionContext | null>(null);

  useEffect(() => {
    setEditorSelection(null);
  }, [currentActiveFile, activeSessionId]);

  const handleEditorSelectionChange = useCallback(
    (sel: EditorSelectionContext | null) => {
      const normalized = sel ? { ...sel, fileName: currentActiveFile || fileName } : null;
      setEditorSelection(normalized);
    },
    [currentActiveFile, fileName]
  );

  useEditorEventSubscription('editor:rewrite-applied', (payload) => {
    const originalTrimmed = payload?.originalText?.trim();
    const rewrittenTrimmed = payload?.rewrittenText?.trim();
    if (!originalTrimmed || !rewrittenTrimmed) return;

    const now = payload.createdAt || Date.now();
    const targetFile = payload.fileName || currentActiveFile || fileName;
    const itemId =
      payload.id || `rw-inline-${now}-${Math.random().toString(36).slice(2, 6)}`;
    const timestamp = new Date(now).toLocaleTimeString('ko-KR', {
      hour: '2-digit',
      minute: '2-digit',
    });

    const promptText = (payload.prompt || '').trim();
    let actionLabel = '인라인 편집 요청';
    if (/번역|translat/i.test(promptText)) {
      actionLabel = '번역 요청';
    } else if (/요약|summariz/i.test(promptText)) {
      actionLabel = '요약 요청';
    } else if (/다듬|refine|polish/i.test(promptText)) {
      actionLabel = '문장 다듬기';
    } else if (/간결|줄여|shorten/i.test(promptText)) {
      actionLabel = '간결하게 다듬기';
    } else if (/자세|늘려|expand/i.test(promptText)) {
      actionLabel = '자세하게 확장';
    } else if (promptText) {
      actionLabel = promptText.length > 24 ? `${promptText.slice(0, 24)}...` : promptText;
    }

    const singleLineOriginal = originalTrimmed.replace(/\s+/g, ' ');
    const excerpt =
      singleLineOriginal.length > 48
        ? `${singleLineOriginal.slice(0, 48)}...`
        : singleLineOriginal;

    const userMsg: ChatMessage = {
      id: `msg-inline-user-${now}-${Math.random().toString(36).slice(2, 6)}`,
      sender: 'user',
      text: `${actionLabel}: "${excerpt}"`,
      timestamp,
      originalText: originalTrimmed,
    };

    const aiMsg: ChatMessage = {
      id: itemId,
      sender: 'ai',
      model: selectedModel,
      text: rewrittenTrimmed,
      timestamp,
      isStreaming: false,
      originalText: originalTrimmed,
      rewrittenText: rewrittenTrimmed,
      isApplied: true,
      rewriteHistory: {
        originalText: originalTrimmed,
        rewrittenText: rewrittenTrimmed,
        lastAppliedText: rewrittenTrimmed,
        fileName: targetFile,
        startOffset: payload.startOffset,
        endOffset: payload.endOffset,
        appliedCount: 1,
        versions: [
          {
            id: `ver-orig-${now}`,
            label: '원문',
            text: originalTrimmed,
            createdAt: now,
            isOriginal: true,
          },
          {
            id: `ver-rw-${now}`,
            label: '인라인 편집',
            text: rewrittenTrimmed,
            createdAt: now + 1,
          },
        ],
      },
    };

    setSessions((prev) =>
      prev.map((s) =>
        s.id === activeSessionId
          ? {
              ...s,
              messages: [...s.messages, userMsg, aiMsg],
            }
          : s
      )
    );
  });

  useEditorEventSubscription('editor:request-ai-draft', (payload) => {
    setIsSection1Collapsed(false);
    if (isMobile) {
      setMobileTab('chat');
    }
    const contextText = (payload?.cursorContext || payload?.surroundingText || '').trim();
    if (contextText) {
      setEditorSelection({
        text: contextText,
        fileName: payload?.fileName || currentActiveFile || fileName,
        mode: payload?.mode || 'wysiwyg',
        startOffset: payload?.cursorOffset,
        autoExpand: true,
        updatedAt: Date.now(),
      });
    }
    const focusOmnibar = () => {
      if (chatInputRef.current) {
        chatInputRef.current.focus();
        const len = chatInputRef.current.value.length;
        chatInputRef.current.setSelectionRange(len, len);
      }
    };
    requestAnimationFrame(focusOmnibar);
    setTimeout(focusOmnibar, 80);
  });

  // Resolved list of prompt templates for top menu instant injection
  const effectivePrompts: PromptTemplate[] = useMemo(() => {
    if (preferences.customPrompts && preferences.customPrompts.length > 0) {
      return preferences.customPrompts;
    }
    try {
      const saved = localStorage.getItem('aipodium_custom_prompts');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return DEFAULT_SYSTEM_PROMPTS;
  }, [preferences.customPrompts]);

  // 1-Click Instant Inject logic (Editor cursor position OR AI Chat Input)
  const handleInstantInjectPrompt = useCallback((prompt: PromptTemplate) => {
    const textToInsert = prompt.body;
    // Priority: If markdown editor was focused and is visible, inject at cursor position.
    // Otherwise, inject into AI Chat input and focus it.
    const isEditorActive = lastActiveTextTargetRef.current === 'editor' && !isSection2Collapsed && !!editorRef.current;

    if (isEditorActive) {
      const textarea = editorRef.current!;
      const start = textarea.selectionStart ?? editorContent.length;
      const end = textarea.selectionEnd ?? editorContent.length;
      const before = editorContent.substring(0, start);
      const after = editorContent.substring(end);
      const newContent = before + textToInsert + after;
      setEditorContent(newContent);
      showToast(translateMessage('m029', prompt.title), 'success');
      setTimeout(() => {
        textarea.focus();
        const newCursor = start + textToInsert.length;
        textarea.setSelectionRange(newCursor, newCursor);
      }, 50);
    } else {
      if (isSection1Collapsed) {
        setIsSection1Collapsed(false);
      }
      const textarea = chatInputRef.current;
      if (textarea) {
        const start = textarea.selectionStart ?? chatInput.length;
        const end = textarea.selectionEnd ?? chatInput.length;
        const before = chatInput.substring(0, start);
        const after = chatInput.substring(end);
        const separator = before && !before.endsWith(' ') && !before.endsWith('\n') ? '\n\n' : '';
        const newText = before + separator + textToInsert + after;
        setChatInput(newText);
        showToast(translateMessage('m030', prompt.title), 'success');
        setTimeout(() => {
          textarea.focus();
          const newCursor = start + separator.length + textToInsert.length;
          textarea.setSelectionRange(newCursor, newCursor);
        }, 50);
      } else {
        setChatInput((prev) => (prev ? prev + '\n\n' + textToInsert : textToInsert));
        showToast(translateMessage('m030', prompt.title), 'success');
      }
    }
  }, [editorContent, chatInput, isSection1Collapsed, isSection2Collapsed, isSection3Collapsed, showToast, setIsSection1Collapsed, setIsSection3Collapsed]);

  // Load auto-saved content & projects from IndexedDB / localStorage on initial render
  useEffect(() => {
    let isMounted = true;
    const initStorage = async () => {
      try {
        // Automatically migrate any legacy LocalStorage data to IndexedDB in the background
        await migrateFromLocalStorageIfAvailable().catch(() => {});

        // 1. Try reading from IndexedDB first (High-Capacity Primary Store)
        const [
          idbProjects,
          idbActiveSessionId,
          idbTrash,
          idbFiles,
          idbFolders,
          idbEditorContent,
          idbActiveFile,
          idbOpenTabs
        ] = await Promise.all([
          getDbItem<ChatSession[]>(STORAGE_KEYS.SESSIONS),
          getDbItem<string>(STORAGE_KEYS.ACTIVE_SESSION_ID),
          getDbItem<ChatSession[]>(STORAGE_KEYS.TRASH_SESSIONS),
          getDbItem<Record<string, string>>(STORAGE_KEYS.FILES),
          getDbItem<Record<string, string>>(STORAGE_KEYS.FILE_FOLDERS),
          getDbItem<string>(STORAGE_KEYS.EDITOR_CONTENT),
          getDbItem<string>(STORAGE_KEYS.ACTIVE_FILE),
          getDbItem<string[]>(STORAGE_KEYS.OPEN_TABS)
        ]);

        if (!isMounted) return;

        // If data at rest is encrypted with Master Vault Key, defer state loading until user unlocks via AuthPage
        if (
          isEncryptedPayload(idbFiles) ||
          isEncryptedPayload(idbProjects) ||
          isEncryptedPayload(idbEditorContent) ||
          isEncryptedPayload(idbActiveSessionId)
        ) {
          return;
        }

        // Fallbacks from LocalStorage if IndexedDB was null
        const savedProjects: ChatSession[] | null = idbProjects || (() => {
          try {
            const raw = localStorage.getItem(STORAGE_KEYS.SESSIONS);
            return raw ? JSON.parse(raw) : null;
          } catch { return null; }
        })();

        const savedActiveSessionId = idbActiveSessionId || localStorage.getItem(STORAGE_KEYS.ACTIVE_SESSION_ID);

        const savedTrash: ChatSession[] | null = idbTrash || (() => {
          try {
            const raw = localStorage.getItem(STORAGE_KEYS.TRASH_SESSIONS);
            return raw ? JSON.parse(raw) : null;
          } catch { return null; }
        })();

        const savedFiles: Record<string, string> | null = idbFiles || (() => {
          try {
            const raw = localStorage.getItem(STORAGE_KEYS.FILES);
            return raw ? JSON.parse(raw) : null;
          } catch { return null; }
        })();

        const savedFolders: Record<string, string> | null = idbFolders || (() => {
          try {
            const raw = localStorage.getItem(STORAGE_KEYS.FILE_FOLDERS);
            return raw ? JSON.parse(raw) : null;
          } catch { return null; }
        })();

        const savedOpenTabs: string[] | null = idbOpenTabs || (() => {
          try {
            const raw = localStorage.getItem(STORAGE_KEYS.OPEN_TABS);
            return raw ? JSON.parse(raw) : null;
          } catch { return null; }
        })();

        if (savedOpenTabs && Array.isArray(savedOpenTabs)) {
          setOpenTabs(savedOpenTabs);
        }

        if (savedTrash && Array.isArray(savedTrash)) {
          setTrashSessions(savedTrash);
        }

        // Sanitize: Purge legacy "REST API..." and "Redis..." sample projects, folders, and files
        const isLegacySampleTitle = (title?: string) =>
          Boolean(title && (title.includes('REST API') || title.includes('Redis')));
        const isLegacySampleId = (id?: string) =>
          id === 'session-rest-graphql' || id === 'session-redis';
        const isLegacySampleFile = (fName?: string) =>
          fName === 'rest_graphql_comparison.md' || fName === 'redis_caching_guide.md' || fName === 'tech_notes.md';

        // 1. Files
        const resolvedFiles: Record<string, string> = {
          ...(savedFiles && typeof savedFiles === 'object' ? savedFiles : {})
        };
        delete resolvedFiles['rest_graphql_comparison.md'];
        delete resolvedFiles['redis_caching_guide.md'];
        delete resolvedFiles['tech_notes.md'];
        setFiles(resolvedFiles);

        // 2. Folders
        const resolvedFolders: Record<string, string> = {
          ...(savedFolders && typeof savedFolders === 'object' ? savedFolders : {})
        };
        delete resolvedFolders['rest_graphql_comparison.md'];
        delete resolvedFolders['redis_caching_guide.md'];
        delete resolvedFolders['tech_notes.md'];
        // Re-assign any file assigned to legacy REST or Redis folders to 'AI 지식 비서'
        Object.keys(resolvedFolders).forEach((fKey) => {
          const folderName = resolvedFolders[fKey];
          if (folderName && (folderName.includes('REST API') || folderName.includes('Redis'))) {
            resolvedFolders[fKey] = 'AI 지식 비서';
          }
        });
        setFileFolders(resolvedFolders);

        // 3. Open Tabs
        if (savedOpenTabs && Array.isArray(savedOpenTabs)) {
          let cleanedTabs = savedOpenTabs.filter((t) => !isLegacySampleFile(t) && t !== 'tech_notes.md' && t !== 'welcome.md' && t !== 'ai_guide.md' && (resolvedFiles[t] || t.startsWith('Untitled-')));
          setOpenTabs(cleanedTabs.length > 0 ? cleanedTabs : ['Untitled-1']);
        }

        // 4. Projects / Sessions
        const defaultSession: ChatSession = {
          id: 'session-default',
          title: 'AI 지식 비서',
          createdAt: '방금 전',
          fileName: 'Untitled-1',
          editorTab: 'wysiwyg',
          editorContent: '',
          messages: []
        };

        let cleanedSessions: ChatSession[] = [];
        if (savedProjects && Array.isArray(savedProjects)) {
          cleanedSessions = savedProjects.filter(
            (s) => !isLegacySampleId(s.id) && !isLegacySampleTitle(s.title)
          ).map((s) => (s.fileName === 'tech_notes.md' || s.fileName === 'welcome.md' || s.fileName === 'ai_guide.md') ? { ...s, fileName: 'Untitled-1', editorContent: '' } : s);
        }
        if (cleanedSessions.length === 0) {
          cleanedSessions = [defaultSession];
        }
        setSessions(cleanedSessions);

        const targetId = savedActiveSessionId && cleanedSessions.some((s) => s.id === savedActiveSessionId)
          ? savedActiveSessionId
          : cleanedSessions[0].id;
        setActiveSessionId(targetId);

        const activeSess = cleanedSessions.find((s) => s.id === targetId) || cleanedSessions[0];
        if (activeSess) {
          if (activeSess.fileName === 'tech_notes.md' || activeSess.fileName === 'welcome.md' || activeSess.fileName === 'ai_guide.md') {
            activeSess.fileName = 'Untitled-1';
            activeSess.editorContent = '';
          }
          const isGuideOrLegacy = isLegacySampleFile(activeSess.fileName) || activeSess.fileName === 'welcome.md' || activeSess.fileName === 'ai_guide.md';
          const initialFileName = isGuideOrLegacy ? 'Untitled-1' : (activeSess.fileName || 'Untitled-1');
          const initialContent = isGuideOrLegacy
            ? ''
            : (activeSess.editorContent !== undefined
            ? activeSess.editorContent
            : (resolvedFiles[initialFileName] || ''));
          // 앱 초기 시작 시 항상 서식 모드(워드프로세서)로 시작
          const initialTab: 'wysiwyg' | 'edit' | 'split' | 'preview' = 'wysiwyg';

          setEditorContent(initialContent);
          setFileName(initialFileName);
          setCurrentActiveFile(initialFileName);
          setEditorTab(initialTab);
        }

        try {
          saveHybridStorage(STORAGE_KEYS.SESSIONS, cleanedSessions);
          saveHybridStorage(STORAGE_KEYS.ACTIVE_SESSION_ID, targetId);
          saveHybridStorage(STORAGE_KEYS.FILES, resolvedFiles);
          saveHybridStorage(STORAGE_KEYS.FILE_FOLDERS, resolvedFolders);
        } catch {}
        return;

        // Fallback to active file if no saved sessions
        if (idbActiveFile) {
          setCurrentActiveFile(idbActiveFile);
          setFileName(idbActiveFile);
        }
        if (idbEditorContent) {
          setEditorContent(idbEditorContent);
        }
      } catch (err) {
        console.warn('Failed to load auto-saved data from IndexedDB/localStorage:', err);
      }
    };

    initStorage();
    return () => { isMounted = false; };
  }, []);

  // Synchronized refs for fresh pre-lock snapshots & active encryption vault key
  const activeVaultKeyRef = useRef<string | null>(null);
  const apiKeysRef = useRef(apiKeys);
  apiKeysRef.current = apiKeys;
  const editorContentRef = useRef(editorContent);
  editorContentRef.current = editorContent;
  const filesRef = useRef(files);
  filesRef.current = files;
  const fileFoldersRef = useRef(fileFolders);
  fileFoldersRef.current = fileFolders;
  const sessionsRef = useRef(sessions);
  sessionsRef.current = sessions;
  const activeSessionIdRef = useRef(activeSessionId);
  activeSessionIdRef.current = activeSessionId;
  const currentActiveFileRef = useRef(currentActiveFile);
  currentActiveFileRef.current = currentActiveFile;
  const trashSessionsRef = useRef(trashSessions);
  trashSessionsRef.current = trashSessions;
  const openTabsRef = useRef(openTabs);
  openTabsRef.current = openTabs;

  // In-Memory Data Wiping on Lock: Encrypts data at rest, purges documents, secrets, and vault keys from React memory
  const handleWipeInMemoryDataOnLock = useCallback(async () => {
    const vaultKey = activeVaultKeyRef.current;
    const hasPin = hasMasterPinConfigured();
    const isGuestUser = auth.isGuest || !hasPin || authService.getCurrentUser()?.provider === 'guest';

    try {
      if (vaultKey && hasPin) {
        // High-Security Data-at-Rest Encryption (DRE) with AES-256-GCM before flushing to disk
        const [
          encSessions,
          encActiveId,
          encTrash,
          encContent,
          encActiveFile,
          encFiles,
          encFolders,
          encOpenTabs
        ] = await Promise.all([
          encryptObjectWithVaultKey(sessionsRef.current, vaultKey),
          encryptWithVaultKey(activeSessionIdRef.current || '', vaultKey),
          encryptObjectWithVaultKey(trashSessionsRef.current, vaultKey),
          encryptWithVaultKey(editorContentRef.current || '', vaultKey),
          encryptWithVaultKey(currentActiveFileRef.current || '', vaultKey),
          encryptObjectWithVaultKey(filesRef.current, vaultKey),
          encryptObjectWithVaultKey(fileFoldersRef.current, vaultKey),
          encryptObjectWithVaultKey(openTabsRef.current, vaultKey)
        ]);

        await Promise.all([
          saveHybridStorage(STORAGE_KEYS.SESSIONS, encSessions),
          saveHybridStorage(STORAGE_KEYS.ACTIVE_SESSION_ID, encActiveId),
          saveHybridStorage(STORAGE_KEYS.TRASH_SESSIONS, encTrash),
          saveHybridStorage(STORAGE_KEYS.EDITOR_CONTENT, encContent),
          saveHybridStorage(STORAGE_KEYS.ACTIVE_FILE, encActiveFile),
          saveHybridStorage(STORAGE_KEYS.FILES, encFiles),
          saveHybridStorage(STORAGE_KEYS.FILE_FOLDERS, encFolders),
          saveHybridStorage(STORAGE_KEYS.OPEN_TABS, encOpenTabs)
        ]);

        // Encrypt BYOK API keys in sessionStorage with AES-256-GCM so they are NEVER in plaintext while locked
        const currentKeys = apiKeysRef.current;
        const encApiKeys = await encryptObjectWithVaultKey(currentKeys, vaultKey);
        sessionStorage.setItem('aipodium_api_keys', encApiKeys);
        sessionStorage.removeItem('aipodium_cloud_api_key');
      } else if (isGuestUser) {
        // GUEST / UNREGISTERED USER AUTO-PURGE:
        // When a user without PIN locks or exceeds idle timeout, purge all local files, sessions, and databases completely.
        await purgeGuestSession();
        authService.logout();
        setCurrentUser(null);
      } else {
        // Unencrypted fallback for registered non-guest accounts without active vaultKey
        await Promise.all([
          saveHybridStorage(STORAGE_KEYS.SESSIONS, sessionsRef.current),
          saveHybridStorage(STORAGE_KEYS.ACTIVE_SESSION_ID, activeSessionIdRef.current),
          saveHybridStorage(STORAGE_KEYS.TRASH_SESSIONS, trashSessionsRef.current),
          saveHybridStorage(STORAGE_KEYS.EDITOR_CONTENT, editorContentRef.current),
          saveHybridStorage(STORAGE_KEYS.ACTIVE_FILE, currentActiveFileRef.current),
          saveHybridStorage(STORAGE_KEYS.FILES, filesRef.current),
          saveHybridStorage(STORAGE_KEYS.FILE_FOLDERS, fileFoldersRef.current)
        ]);
      }
    } catch (err) {
      console.warn('Pre-lock state flush warning:', err);
    }

    // Wipe sensitive state variables and the vault key from React memory, and purge sensitive clipboard
    setEditorContent('');
    setFiles({});
    setFileFolders({});
    setOpenTabs([]);
    setSessions([]);
    setActiveSessionId(null);
    setCurrentActiveFile('');
    setFileName('untitled.md');
    setApiKeys({ gemini: '', openai: '', anthropic: '', deepseek: '', groq: '' });
    activeVaultKeyRef.current = null;
    clearSensitiveClipboard();
  }, [auth.isGuest]);

  handleWipeInMemoryDataOnLockRef.current = handleWipeInMemoryDataOnLock;

  // Re-fetch / rehydrate & decrypt data from local storage on successful unlock
  const reloadSecureWorkspaceData = useCallback(async (providedVaultKey?: string | null) => {
    try {
      const keyToUse = providedVaultKey || activeVaultKeyRef.current;

      const [
        idbFiles,
        idbFolders,
        idbContent,
        idbActiveFile,
        idbSessions,
        idbActiveSessId,
        idbOpenTabs
      ] = await Promise.all([
        getDbItem<any>(STORAGE_KEYS.FILES),
        getDbItem<any>(STORAGE_KEYS.FILE_FOLDERS),
        getDbItem<any>(STORAGE_KEYS.EDITOR_CONTENT),
        getDbItem<any>(STORAGE_KEYS.ACTIVE_FILE),
        getDbItem<any>(STORAGE_KEYS.SESSIONS),
        getDbItem<any>(STORAGE_KEYS.ACTIVE_SESSION_ID),
        getDbItem<any>(STORAGE_KEYS.OPEN_TABS)
      ]);

      // 1. Files
      let loadedFiles: Record<string, string> | null = null;
      const rawFiles = idbFiles !== null && idbFiles !== undefined ? idbFiles : (() => {
        try {
          const raw = localStorage.getItem(STORAGE_KEYS.FILES);
          return raw ? JSON.parse(raw) : null;
        } catch { return null; }
      })();

      if (rawFiles) {
        if (keyToUse && isEncryptedPayload(rawFiles)) {
          try {
            loadedFiles = await decryptObjectWithVaultKey<Record<string, string>>(rawFiles, keyToUse);
          } catch (err) {
            console.warn('Failed to decrypt files with vault key:', err);
          }
        } else if (typeof rawFiles === 'object') {
          loadedFiles = rawFiles;
        }
      }

      // 2. Folders
      let loadedFolders: Record<string, string> | null = null;
      const rawFolders = idbFolders !== null && idbFolders !== undefined ? idbFolders : (() => {
        try {
          const raw = localStorage.getItem(STORAGE_KEYS.FILE_FOLDERS);
          return raw ? JSON.parse(raw) : null;
        } catch { return null; }
      })();

      if (rawFolders) {
        if (keyToUse && isEncryptedPayload(rawFolders)) {
          try {
            loadedFolders = await decryptObjectWithVaultKey<Record<string, string>>(rawFolders, keyToUse);
          } catch (err) {
            console.warn('Failed to decrypt folders with vault key:', err);
          }
        } else if (typeof rawFolders === 'object') {
          loadedFolders = rawFolders;
        }
      }

      // 3. Editor Content
      let loadedContent: string | null = null;
      const rawContent = idbContent !== null && idbContent !== undefined ? idbContent : localStorage.getItem(STORAGE_KEYS.EDITOR_CONTENT);
      if (rawContent !== null && rawContent !== undefined) {
        if (keyToUse && isEncryptedPayload(rawContent)) {
          try {
            loadedContent = await decryptWithVaultKey(rawContent, keyToUse);
          } catch (err) {
            console.warn('Failed to decrypt editor content with vault key:', err);
          }
        } else {
          loadedContent = typeof rawContent === 'string' ? rawContent : String(rawContent);
        }
      }

      // 4. Active File
      let loadedActiveFile: string | null = null;
      const rawActiveFile = idbActiveFile !== null && idbActiveFile !== undefined ? idbActiveFile : localStorage.getItem(STORAGE_KEYS.ACTIVE_FILE);
      if (rawActiveFile) {
        if (keyToUse && isEncryptedPayload(rawActiveFile)) {
          try {
            loadedActiveFile = await decryptWithVaultKey(rawActiveFile, keyToUse);
          } catch {}
        } else {
          loadedActiveFile = rawActiveFile;
        }
      }

      // 5. Sessions
      let loadedSessions: ChatSession[] | null = null;
      const rawSessions = idbSessions !== null && idbSessions !== undefined ? idbSessions : (() => {
        try {
          const raw = localStorage.getItem(STORAGE_KEYS.SESSIONS);
          return raw ? JSON.parse(raw) : null;
        } catch { return null; }
      })();

      if (rawSessions) {
        if (keyToUse && isEncryptedPayload(rawSessions)) {
          try {
            loadedSessions = await decryptObjectWithVaultKey<ChatSession[]>(rawSessions, keyToUse);
          } catch {}
        } else if (Array.isArray(rawSessions)) {
          loadedSessions = rawSessions;
        }
      }

      // 6. Active Session ID
      let loadedActiveSessId: string | null = null;
      const rawActiveSessId = idbActiveSessId !== null && idbActiveSessId !== undefined ? idbActiveSessId : localStorage.getItem(STORAGE_KEYS.ACTIVE_SESSION_ID);
      if (rawActiveSessId) {
        if (keyToUse && isEncryptedPayload(rawActiveSessId)) {
          try {
            loadedActiveSessId = await decryptWithVaultKey(rawActiveSessId, keyToUse);
          } catch {}
        } else {
          loadedActiveSessId = rawActiveSessId;
        }
      }

      // 6.2. Open Tabs
      let loadedOpenTabs: string[] | null = null;
      const rawOpenTabs = idbOpenTabs !== null && idbOpenTabs !== undefined ? idbOpenTabs : (() => {
        try {
          const raw = localStorage.getItem(STORAGE_KEYS.OPEN_TABS);
          return raw ? JSON.parse(raw) : null;
        } catch { return null; }
      })();

      if (rawOpenTabs) {
        if (keyToUse && isEncryptedPayload(rawOpenTabs)) {
          try {
            loadedOpenTabs = await decryptObjectWithVaultKey<string[]>(rawOpenTabs, keyToUse);
          } catch {}
        } else if (Array.isArray(rawOpenTabs)) {
          loadedOpenTabs = rawOpenTabs;
        }
      }

      if (loadedFiles && Object.keys(loadedFiles).length > 0) {
        delete loadedFiles['rest_graphql_comparison.md'];
        delete loadedFiles['redis_caching_guide.md'];
        if (loadedFiles['welcome.md'] && (loadedFiles['welcome.md'].includes('\u{1F680}') || loadedFiles['welcome.md'].startsWith('# '))) {
          loadedFiles['welcome.md'] = GUEST_SAMPLE_FILES['welcome.md'];
        }
        if (loadedFiles['ai_guide.md'] && (loadedFiles['ai_guide.md'].includes('\u{1F916}') || loadedFiles['ai_guide.md'].startsWith('# '))) {
          loadedFiles['ai_guide.md'] = GUEST_SAMPLE_FILES['ai_guide.md'];
        }
        delete loadedFiles['rest_graphql_comparison.md'];
        delete loadedFiles['redis_caching_guide.md'];
        delete loadedFiles['tech_notes.md'];
        setFiles(loadedFiles);
      }
      if (loadedFolders) {
        delete loadedFolders['rest_graphql_comparison.md'];
        delete loadedFolders['redis_caching_guide.md'];
        delete loadedFolders['tech_notes.md'];
        Object.keys(loadedFolders).forEach((k) => {
          if (loadedFolders[k] && (loadedFolders[k].includes('REST API') || loadedFolders[k].includes('Redis'))) {
            loadedFolders[k] = 'AI 지식 비서';
          }
        });
        setFileFolders(loadedFolders);
      }
      const isGuideOrLegacyActive = !loadedActiveFile || loadedActiveFile === 'welcome.md' || loadedActiveFile === 'ai_guide.md' || loadedActiveFile === 'rest_graphql_comparison.md' || loadedActiveFile === 'redis_caching_guide.md' || loadedActiveFile === 'tech_notes.md';
      const safeActiveFile = isGuideOrLegacyActive ? 'Untitled-1' : loadedActiveFile;
      setCurrentActiveFile(safeActiveFile);
      setFileName(safeActiveFile);
      if (safeActiveFile === 'Untitled-1') {
        setEditorContent('');
      } else if (loadedContent !== null) {
        setEditorContent(loadedContent);
      }
      if (loadedSessions && Array.isArray(loadedSessions) && loadedSessions.length > 0) {
        const safeSessions = loadedSessions.filter(
          (s) => s.id !== 'session-rest-graphql' && s.id !== 'session-redis' && !s.title.includes('REST API') && !s.title.includes('Redis')
        ).map((s) => (s.fileName === 'tech_notes.md' || s.fileName === 'welcome.md' || s.fileName === 'ai_guide.md') ? { ...s, fileName: 'Untitled-1', editorContent: '' } : s);
        setSessions(safeSessions.length > 0 ? safeSessions : [
          {
            id: 'session-default',
            title: 'AI 지식 비서',
            createdAt: '방금 전',
            fileName: 'Untitled-1',
            editorTab: 'wysiwyg',
            editorContent: '',
            messages: []
          }
        ]);
      }
      if (loadedActiveSessId) {
        const safeActiveSessId = (loadedActiveSessId === 'session-rest-graphql' || loadedActiveSessId === 'session-redis')
          ? 'session-default'
          : loadedActiveSessId;
        setActiveSessionId(safeActiveSessId);
      }
      if (loadedOpenTabs && Array.isArray(loadedOpenTabs)) {
        let safeTabs = loadedOpenTabs.filter((t) => t !== 'rest_graphql_comparison.md' && t !== 'redis_caching_guide.md' && t !== 'tech_notes.md' && t !== 'welcome.md' && t !== 'ai_guide.md');
        setOpenTabs(safeTabs.length > 0 ? safeTabs : ['Untitled-1']);
      }

      // 7. Rehydrate and decrypt transient session API keys from sessionStorage
      try {
        const sessionKeys = sessionStorage.getItem('aipodium_api_keys');
        if (sessionKeys) {
          if (keyToUse && isEncryptedPayload(sessionKeys)) {
            const decryptedKeys = await decryptObjectWithVaultKey<Record<string, string>>(sessionKeys, keyToUse);
            setApiKeys({ gemini: '', openai: '', anthropic: '', deepseek: '', groq: '', ...decryptedKeys });
          } else {
            setApiKeys({ gemini: '', openai: '', anthropic: '', deepseek: '', groq: '', ...JSON.parse(sessionKeys) });
          }
        }
      } catch (err) {
        console.warn('Failed to rehydrate session API keys:', err);
      }
    } catch (err) {
      console.warn('Failed to rehydrate secure workspace data:', err);
    }
  }, []);

  // Monitor lock transitions to execute in-memory wiping
  const prevIsLockedRef = useRef(isLocked);
  useEffect(() => {
    if (!prevIsLockedRef.current && isLocked) {
      handleWipeInMemoryDataOnLock();
    }
    prevIsLockedRef.current = isLocked;
  }, [isLocked, handleWipeInMemoryDataOnLock]);

  // Keep persistent storage writes strictly blocked whenever the session is in Guest mode
  useEffect(() => {
    if (isGuest) {
      isStorageWriteBlockedRef.current = true;
      blockStorageWrites(true);
    } else if (!isLocked) {
      isStorageWriteBlockedRef.current = false;
      blockStorageWrites(false);
    }
  }, [isGuest, isLocked]);

  useWorkspaceDocuments({
    sessions, activeSessionId, trashSessions, editorContent, files, currentActiveFile,
    fileFolders, openTabs, isLocked, isGuest, autoSaveTimerRef, isStorageWriteBlockedRef, activeVaultKeyRef,
  });

  // Drag and Drop Handlers for Project Folders & Files in Explorer & Sidebar
  const handleProjectDragStart = (e: React.DragEvent, sessionId: string) => {
    e.stopPropagation();
    e.dataTransfer.setData('text/plain', sessionId);
    e.dataTransfer.setData('application/aipodium-project', sessionId);
    e.dataTransfer.effectAllowed = 'move';
    setDraggedType('project');
    setDraggedId(sessionId);
  };

  const handleFileDragStart = (e: React.DragEvent, fname: string) => {
    e.stopPropagation();
    e.dataTransfer.setData('text/plain', fname);
    e.dataTransfer.setData('application/aipodium-file', fname);
    e.dataTransfer.effectAllowed = 'move';
    setDraggedType('file');
    setDraggedId(fname);
  };

  const handleFolderDragOver = (e: React.DragEvent, targetSessionId: string) => {
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'move';

    if (draggedType === 'file') {
      if (dragOverTargetId !== targetSessionId || dragDropPosition !== 'inside') {
        setDragOverTargetId(targetSessionId);
        setDragDropPosition('inside');
      }
      return;
    }

    if (draggedType === 'project') {
      if (draggedId === targetSessionId) {
        if (dragOverTargetId !== null) {
          setDragOverTargetId(null);
          setDragDropPosition(null);
        }
        return;
      }
      const rect = e.currentTarget.getBoundingClientRect();
      const midY = rect.top + rect.height / 2;
      const position = e.clientY < midY ? 'before' : 'after';

      if (dragOverTargetId !== targetSessionId || dragDropPosition !== position) {
        setDragOverTargetId(targetSessionId);
        setDragDropPosition(position);
      }
    }
  };

  const handleFolderDragLeave = (e: React.DragEvent, targetSessionId: string) => {
    e.preventDefault();
    e.stopPropagation();
    const currentTarget = e.currentTarget;
    const related = e.relatedTarget as Node | null;
    if (currentTarget && !currentTarget.contains(related)) {
      if (dragOverTargetId === targetSessionId) {
        setDragOverTargetId(null);
        setDragDropPosition(null);
      }
    }
  };

  const handleFolderDrop = (e: React.DragEvent, targetSessionId: string) => {
    e.preventDefault();
    e.stopPropagation();

    const currentDraggedType = draggedType;
    const currentDraggedId = draggedId;
    const currentDropPos = dragDropPosition;

    // Reset state
    setDraggedType(null);
    setDraggedId(null);
    setDragOverTargetId(null);
    setDragDropPosition(null);

    if (!currentDraggedId) return;

    // Case 1: Dragging a file onto a project folder
    if (currentDraggedType === 'file') {
      const targetSession = sessions.find((s) => s.id === targetSessionId);
      if (!targetSession || !files[currentDraggedId]) return;

      const currentFolder = fileFolders[currentDraggedId];
      if (currentFolder === targetSession.title) return;

      setFileFolders((prev) => ({
        ...prev,
        [currentDraggedId]: targetSession.title
      }));
      setOpenFolders((prev) => ({
        ...prev,
        [targetSession.title]: true
      }));
      showToast(translateMessage('m031', currentDraggedId, targetSession.title));
      return;
    }

    // Case 2: Dragging a project folder to reorder
    if (currentDraggedType === 'project') {
      if (currentDraggedId === targetSessionId) return;

      const srcIdx = sessions.findIndex((s) => s.id === currentDraggedId);
      const tgtIdx = sessions.findIndex((s) => s.id === targetSessionId);
      if (srcIdx === -1 || tgtIdx === -1 || srcIdx === tgtIdx) return;

      const draggedSessionTitle = sessions[srcIdx].title;

      setSessions((prev) => {
        const copy = [...prev];
        const [movedItem] = copy.splice(srcIdx, 1);
        let insertIdx = tgtIdx;
        if (srcIdx < tgtIdx) {
          insertIdx = currentDropPos === 'before' ? tgtIdx - 1 : tgtIdx;
        } else {
          insertIdx = currentDropPos === 'before' ? tgtIdx : tgtIdx + 1;
        }
        copy.splice(insertIdx, 0, movedItem);
        return copy;
      });

      showToast(translateMessage('m032', draggedSessionTitle));
    }
  };

  const handleDragEnd = () => {
    setDraggedType(null);
    setDraggedId(null);
    setDragOverTargetId(null);
    setDragDropPosition(null);
  };

  // Smart Auto scroll chat: locks to bottom during generation, releases if user scrolls up
  const isUserScrolledUpRef = useRef<boolean>(false);
  const [isScrolledUp, setIsScrolledUp] = useState<boolean>(false);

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
    if (!isUserScrolledUpRef.current && chatContainerRef.current) {
      chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
    }
  }, [messages, isAiLoading, activeSessionId]);

  // REQUIREMENT 4: [에디터로 보내기 ➔] Logic & Guide Protection Guard
  const handleSendToEditor = (msgText: string) => {
    const timestamp = new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' });
    const headerTitle = `AI 응답 수집 - ${timestamp}`;

    // Protect Guide Files from Being Overwritten by Chat Responses (Requirement 3)
    const isGuideFile =
      !currentActiveFile ||
      currentActiveFile === 'welcome.md' ||
      currentActiveFile === 'ai_guide.md' ||
      currentActiveFile.startsWith('guide/') ||
      fileFolders[currentActiveFile] === '가이드 & 도움말';

    let targetFilePath = currentActiveFile;
    const currentFolder = activeSession?.title || 'AI 지식 비서';

    if (isGuideFile || currentActiveFile === 'Untitled-1') {
      targetFilePath = `${currentFolder}/notes_${Date.now().toString().slice(-4)}.md`;

      setOpenFolders((prev) => ({
        ...prev,
        [currentFolder]: true,
      }));
      try {
        const saved = JSON.parse(localStorage.getItem('aipodium_open_folders') || '{}');
        saved[currentFolder] = true;
        localStorage.setItem('aipodium_open_folders', JSON.stringify(saved));
      } catch {}

      setFileFolders((prev) => ({
        ...prev,
        [targetFilePath]: currentFolder,
      }));
      setCurrentActiveFile(targetFilePath);
      setFileName(targetFilePath);
      setOpenTabs((prev) => {
        const withoutGuides = prev.filter((t) => t !== 'welcome.md' && t !== 'ai_guide.md');
        return [targetFilePath, ...withoutGuides];
      });
    }

    const baseContent = (isGuideFile || currentActiveFile === 'Untitled-1')
      ? `# ${currentFolder}\n\n`
      : editorContent;

    if ((editorTab === 'wysiwyg' || editorTab === 'vibe-canvas') && tiptapEditorRef.current && !isGuideFile && currentActiveFile !== 'Untitled-1') {
      // 1. 서식 모드 (워드프로세서 방식): 서식 그대로 리치 텍스트 노드로 주입
      const syncedMd = tiptapEditorRef.current.insertFormattedMarkdown(msgText, headerTitle);
      const updated = syncedMd || (editorContent ? `${editorContent}\n\n---\n> [${headerTitle}]\n\n${msgText.trim()}\n` : `> [${headerTitle}]\n\n${msgText.trim()}\n`);

      setEditorContent(updated);
      setFiles((prev) => ({ ...prev, [targetFilePath]: updated }));
      setSessions((prev) =>
        prev.map((s) =>
          s.id === activeSessionId
            ? {
                ...s,
                editorContent: updated,
                fileName: targetFilePath
              }
            : s
        )
      );

      showToast(translateMessage('m033'));
    } else {
      // 2. 마크다운 모드 (edit, split, preview): 마크다운 문법 원문으로 주입
      const isDocEmpty = !baseContent.trim();
      const formattedAppend = isDocEmpty
        ? `> [${headerTitle}]\n\n` + msgText.trim() + `\n`
        : `\n\n---\n> [${headerTitle}]\n\n` + msgText.trim() + `\n`;

      const updated = baseContent ? baseContent + formattedAppend : formattedAppend.trimStart();
      setEditorContent(updated);
      setFiles((prev) => ({ ...prev, [targetFilePath]: updated }));

      setSessions((prev) =>
        prev.map((s) =>
          s.id === activeSessionId
            ? {
                ...s,
                editorContent: updated,
                fileName: targetFilePath
              }
            : s
        )
      );

      showToast(translateMessage('m034', targetFilePath));
    }

    const fullTimeStr = new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    setRecentAiChanges({
      file: targetFilePath,
      source: 'AI 대화 응답 수집',
      timestamp: fullTimeStr,
      preview: msgText.trim().slice(0, 65) + '...'
    });
    setHasUnreadAiChanges(true);
  };

  const handleApplyRewriteSegment = useCallback(
    (itemId: string, rewrittenText: string) => {
      const chatT = getCoreTranslations(language).chat;
      const targetMsg = messages.find((m) => m.id === itemId);
      const inlineItem = activeSession?.rewriteHistory?.find((item) => item.id === itemId);
      const history =
        targetMsg?.rewriteHistory ||
        inlineItem ||
        (targetMsg?.originalText
          ? {
              originalText: targetMsg.originalText,
              rewrittenText: targetMsg.rewrittenText || targetMsg.text,
              lastAppliedText:
                targetMsg.isApplied === false
                  ? targetMsg.originalText
                  : targetMsg.rewrittenText || targetMsg.text,
              fileName: currentActiveFile,
            }
          : undefined);
      if (!history) return;

      const targetFile = history.fileName || currentActiveFile;
      const docContent =
        targetFile === currentActiveFile
          ? editorContent
          : files[targetFile] ?? editorContent;

      const { updated, replaced, matchStart, matchEnd } = replaceTextSegment(
        docContent,
        [history.lastAppliedText, history.originalText],
        rewrittenText.trim(),
        history.startOffset,
        history.endOffset
      );

      if (!replaced) {
        showToast(chatT.rewriteSegmentNotFoundToast, 'warn');
        return;
      }

      if (targetFile) {
        setFiles((prev) => ({ ...prev, [targetFile]: updated }));
      }
      if (targetFile === currentActiveFile || !targetFile) {
        setEditorContent(updated);
      } else {
        setCurrentActiveFile(targetFile);
        setFileName(targetFile);
        setEditorContent(updated);
      }

      const appliedTrimmed = rewrittenText.trim();
      setSessions((prev) =>
        prev.map((s) =>
          s.id === activeSessionId
            ? {
                ...s,
                editorContent: targetFile === currentActiveFile || !targetFile ? updated : s.editorContent,
                messages: targetMsg
                  ? s.messages.map((m) =>
                      m.id === itemId
                        ? {
                            ...m,
                            rewrittenText: appliedTrimmed,
                            isApplied: true,
                            ...(m.rewriteHistory
                              ? {
                                  rewriteHistory: {
                                    ...m.rewriteHistory,
                                    rewrittenText: appliedTrimmed,
                                    lastAppliedText: appliedTrimmed,
                                    appliedCount: (m.rewriteHistory.appliedCount || 0) + 1,
                                    startOffset: matchStart ?? m.rewriteHistory.startOffset,
                                    endOffset: matchEnd ?? m.rewriteHistory.endOffset,
                                    revertedAt: undefined,
                                  },
                                }
                              : {}),
                          }
                        : m
                    )
                  : s.messages,
                rewriteHistory: inlineItem
                  ? (s.rewriteHistory || []).map((item) =>
                      item.id === itemId
                        ? {
                            ...item,
                            rewrittenText: appliedTrimmed,
                            lastAppliedText: appliedTrimmed,
                            appliedCount: (item.appliedCount || 0) + 1,
                            startOffset: matchStart ?? item.startOffset,
                            endOffset: matchEnd ?? item.endOffset,
                            revertedAt: undefined,
                          }
                        : item
                    )
                  : s.rewriteHistory,
              }
            : s
        )
      );

      showToast(chatT.rewriteAppliedToast, 'success');
    },
    [messages, activeSession, currentActiveFile, editorContent, files, activeSessionId, language, showToast]
  );

  const handleRevertRewriteSegment = useCallback(
    (itemId: string, previousText?: string) => {
      const chatT = getCoreTranslations(language).chat;
      const targetMsg = messages.find((m) => m.id === itemId);
      const inlineItem = activeSession?.rewriteHistory?.find((item) => item.id === itemId);
      const history =
        targetMsg?.rewriteHistory ||
        inlineItem ||
        (targetMsg?.originalText
          ? {
              originalText: targetMsg.originalText,
              rewrittenText: targetMsg.rewrittenText || targetMsg.text,
              lastAppliedText: targetMsg.rewrittenText || targetMsg.text,
              fileName: currentActiveFile,
            }
          : undefined);
      if (!history) return;

      const restoreTarget = (previousText ?? history.originalText).trim();
      if (!restoreTarget) return;

      const targetFile = history.fileName || currentActiveFile;
      const docContent =
        targetFile === currentActiveFile
          ? editorContent
          : files[targetFile] ?? editorContent;

      const { updated, replaced, matchStart, matchEnd } = replaceTextSegment(
        docContent,
        [history.lastAppliedText, history.rewrittenText, targetMsg?.rewrittenText, targetMsg?.text],
        restoreTarget,
        history.startOffset,
        history.endOffset
      );

      if (!replaced) {
        if (docContent.includes(restoreTarget)) {
          const revertedAt = Date.now();
          setSessions((prev) =>
            prev.map((s) =>
              s.id === activeSessionId
                ? {
                    ...s,
                    messages: targetMsg
                      ? s.messages.map((m) =>
                          m.id === itemId
                            ? {
                                ...m,
                                isApplied: false,
                                ...(m.rewriteHistory
                                  ? {
                                      rewriteHistory: {
                                        ...m.rewriteHistory,
                                        lastAppliedText: restoreTarget,
                                        revertedAt,
                                      },
                                    }
                                  : {}),
                              }
                            : m
                        )
                      : s.messages,
                    rewriteHistory: inlineItem
                      ? (s.rewriteHistory || []).map((item) =>
                          item.id === itemId
                            ? {
                                ...item,
                                lastAppliedText: restoreTarget,
                                revertedAt,
                              }
                            : item
                        )
                      : s.rewriteHistory,
                  }
                : s
            )
          );
          showToast(chatT.rewriteAlreadyOriginalToast, 'info');
          return;
        }
        showToast(chatT.rewriteSegmentNotFoundToast, 'warn');
        return;
      }

      if (targetFile) {
        setFiles((prev) => ({ ...prev, [targetFile]: updated }));
      }
      if (targetFile === currentActiveFile || !targetFile) {
        setEditorContent(updated);
      } else {
        setCurrentActiveFile(targetFile);
        setFileName(targetFile);
        setEditorContent(updated);
      }

      const revertedAt = Date.now();
      setSessions((prev) =>
        prev.map((s) =>
          s.id === activeSessionId
            ? {
                ...s,
                editorContent: targetFile === currentActiveFile || !targetFile ? updated : s.editorContent,
                messages: targetMsg
                  ? s.messages.map((m) =>
                      m.id === itemId
                        ? {
                            ...m,
                            isApplied: false,
                            ...(m.rewriteHistory
                              ? {
                                  rewriteHistory: {
                                    ...m.rewriteHistory,
                                    lastAppliedText: restoreTarget,
                                    startOffset: matchStart ?? m.rewriteHistory.startOffset,
                                    endOffset: matchEnd ?? m.rewriteHistory.endOffset,
                                    revertedAt,
                                  },
                                }
                              : {}),
                          }
                        : m
                    )
                  : s.messages,
                rewriteHistory: inlineItem
                  ? (s.rewriteHistory || []).map((item) =>
                      item.id === itemId
                        ? {
                            ...item,
                            lastAppliedText: restoreTarget,
                            startOffset: matchStart ?? item.startOffset,
                            endOffset: matchEnd ?? item.endOffset,
                            revertedAt,
                          }
                        : item
                    )
                  : s.rewriteHistory,
              }
            : s
        )
      );

      showToast(chatT.rewriteRevertedToast, 'success');
    },
    [messages, activeSession, currentActiveFile, editorContent, files, activeSessionId, language, showToast]
  );

  // REQUIREMENT 3: Save to File Logic
  const handleSaveToFile = () => {
    if (!editorContent.trim()) {
      showToast('No document content to save.', 'warn');
      return;
    }

    const blob = new Blob([editorContent], { type: 'text/markdown;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', fileName || 'Untitled-1.md');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    showToast(`Saved '${fileName}' successfully!`);
  };

  // Export as PDF Logic via Browser Print Dialog
  const handleExportPdf = () => {
    if (!editorContent.trim()) {
      showToast('No document content to export.', 'warn');
      return;
    }

    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      showToast(translateMessage('m035'), 'warn');
      return;
    }

    const title = fileName.replace(/\.md$/i, '') || 'NotebookLM Note';

    // Formatted Markdown HTML rendering for PDF print preview
    const renderedHtml = editorContent
      .replace(/^# (.*$)/gim, '<h1 style="font-size: 22px; font-weight: bold; border-bottom: 2px solid #333; padding-bottom: 6px; margin-top: 20px; margin-bottom: 12px; color: #111;">$1</h1>')
      .replace(/^## (.*$)/gim, '<h2 style="font-size: 17px; font-weight: bold; border-bottom: 1px solid #ddd; padding-bottom: 4px; margin-top: 18px; margin-bottom: 8px; color: #1e293b;">$1</h2>')
      .replace(/^### (.*$)/gim, '<h3 style="font-size: 14px; font-weight: bold; margin-top: 14px; margin-bottom: 6px; color: #334155;">$1</h3>')
      .replace(/^---/gim, '<hr style="border: none; border-top: 1px solid #cbd5e1; margin: 16px 0;"/>')
      .replace(/\*\*(.*)\*\*/gim, '<strong>$1</strong>')
      .replace(/\*(.*)\*/gim, '<em>$1</em>')
      .replace(/`([^`]+)`/g, '<code style="background: #f1f5f9; color: #0f172a; padding: 2px 6px; border-radius: 4px; font-family: monospace; font-size: 12px;">$1</code>')
      .replace(/```([\s\S]*?)```/g, '<pre style="background: #f8fafc; border: 1px solid #e2e8f0; padding: 12px; border-radius: 6px; font-family: monospace; font-size: 11px; white-space: pre-wrap; margin: 12px 0;">$1</pre>')
      .replace(/\n\n/g, '</p><p style="margin: 8px 0; line-height: 1.6;">');

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>${title} - PDF Export</title>
          <style>
            @page {
              size: A4;
              margin: 20mm;
            }
            body {
              font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
              color: #1e293b;
              background: #ffffff;
              margin: 0;
              padding: 24px;
              line-height: 1.6;
              font-size: 13px;
            }
            .header-banner {
              border-bottom: 2px solid #4f46e5;
              padding-bottom: 12px;
              margin-bottom: 20px;
              display: flex;
              justify-content: space-between;
              align-items: flex-end;
            }
            .doc-title {
              font-size: 20px;
              font-weight: bold;
              color: #0f172a;
              margin: 0;
            }
            .meta-info {
              font-size: 11px;
              color: #64748b;
            }
            .content {
              word-break: break-word;
            }
            blockquote {
              border-left: 4px solid #38BDF8;
              margin: 12px 0;
              padding-left: 12px;
              color: #475569;
              background: #f8fafc;
              padding-top: 6px;
              padding-bottom: 6px;
            }
          </style>
        </head>
        <body>
          <div class="header-banner">
            <div>
              <h1 class="doc-title">${title}</h1>
              <div class="meta-info">NotebookLM AI 지식 노트 • 생성일: ${new Date().toLocaleDateString('ko-KR')}</div>
            </div>
          </div>
          <div class="content">
            ${renderedHtml}
          </div>
          <script>
            window.onload = function() {
              window.print();
            };
          <\/script>
        </body>
      </html>
    `);

    printWindow.document.close();
    showToast(translateMessage('m036'));
  };

  // Create New File Modal / Handler
  const handleCreateNewFile = (targetFolderOrEvent?: string | React.MouseEvent) => {
    const targetFolder = typeof targetFolderOrEvent === 'string' ? targetFolderOrEvent : undefined;
    const defaultFolder = targetFolder || activeSession?.title || 'docs';
    setNewFileFolderTarget(defaultFolder);
    setIsNewFileModalOpen(true);
    setNewFileNameInput('');
  };

  const handleConfirmCreateNewFile = () => {
    let name = newFileNameInput.trim();
    if (!name) {
      showToast(translateMessage('m037'), 'warn');
      return;
    }
    if (!name.includes('.')) {
      name = `${name}.md`;
    }
    if (files[name] !== undefined) {
      showToast(translateMessage('m038', name), 'warn');
      return;
    }
    const targetFolder = newFileFolderTarget || activeSession?.title || 'docs';
    const initialContent = `# ${name.replace(/\.[^/.]+$/, '')}\n\n새로운 마크다운 문서입니다.`;
    const updatedFiles = { ...files, [name]: initialContent };
    const updatedFolders = { ...fileFolders, [name]: targetFolder };
    setFiles(updatedFiles);
    setFileFolders(updatedFolders);
    setFileName(name);
    setCurrentActiveFile(name);
    setEditorContent(initialContent);
    setEditorTab('wysiwyg');
    setIsNewFileModalOpen(false);

    // Ensure target folder is expanded in tree
    setOpenFolders((prev) => ({ ...prev, [targetFolder]: true }));

    // Physical Local Directory / Storage sync
    const dirHandle = getMemoryDirectoryHandle();
    if (activeWorkspace.type === 'local' && dirHandle) {
      saveFileToLocalDirectory(dirHandle, name, initialContent).catch(console.error);
    } else if (activeWorkspace.type === 'indexeddb') {
      saveVaultToIndexedDB(
        activeWorkspace.vaultId || activeWorkspace.id,
        updatedFiles,
        updatedFolders,
        activeWorkspace.name
      ).catch(console.error);
    }

    showToast(translateMessage('m039', name));
  };

  // Context Menu Action Dispatchers
  const handleContextMenuNewFile = (targetFolder?: string) => {
    handleCreateNewFile(targetFolder);
  };

  const handleContextMenuNewFolder = () => {
    handleCreateNewSession();
  };

  const handleContextMenuRename = (target: {
    id: string;
    type: 'file' | 'folder' | 'session';
    name: string;
    path: string;
    sessionId?: string;
  }) => {
    setFocusedTreeItemId(target.id);
    setEditingTreeTarget(target);
  };

  const handleContextMenuDelete = (target: {
    type: 'file' | 'folder' | 'session';
    path: string;
    name: string;
    sessionId?: string;
  }) => {
    if (target.type === 'file') {
      handleDeleteFile(target.path);
    } else if (target.type === 'folder') {
      handleDeleteFolder(target.path);
    } else if (target.type === 'session') {
      if (target.sessionId) {
        requestDeleteSession(target.sessionId);
      }
    }
  };

  const handleContextMenuCopyPath = async (path: string) => {
    try {
      await navigator.clipboard.writeText(path);
      showToast(translateMessage('m040', path), 'success');
    } catch {
      showToast(translateMessage('m041', path), 'info');
    }
  };

  const handleContextMenuSSOT = (sessionTitle: string) => {
    handleOpenSSOTGeneratorModal(sessionTitle);
  };

  const handleContextMenuSendReference = useCallback(
    (target: {
      type: 'file' | 'folder' | 'session';
      path: string;
      name: string;
      sessionId?: string;
      folder?: string;
    }) => {
      const refType: 'folder' | 'file' = target.type === 'file' ? 'file' : 'folder';
      const refName =
        target.type === 'session'
          ? (target.name || target.path).trim()
          : (target.path || target.name).trim();

      if (!refName) return;

      const tag = refType === 'folder' ? `@[folder ${refName}] ` : `@[file ${refName}] `;

      if (!isLeftPanelVisible) {
        setIsLeftPanelVisible(true);
      }
      if (isMobile) {
        setMobileTab('chat');
      }

      const textarea = chatInputRef.current;
      const isFocused = Boolean(textarea && document.activeElement === textarea);

      setChatInput((prev) => {
        if (isFocused && textarea) {
          const start = textarea.selectionStart ?? prev.length;
          const end = textarea.selectionEnd ?? start;
          const before = prev.slice(0, start);
          const after = prev.slice(end);
          const needsLeadingSpace = before.length > 0 && !/\s$/.test(before);
          return `${before}${needsLeadingSpace ? ' ' : ''}${tag}${after}`;
        }
        if (!prev) return tag;
        const needsLeadingSpace = !/\s$/.test(prev);
        return `${prev}${needsLeadingSpace ? ' ' : ''}${tag}`;
      });

      showToast(
        translateMessage('m022', translateMessage(refType === 'folder' ? 'wFolder' : 'wFile'), refName),
        'info'
      );

      setTimeout(() => {
        const inputEl = chatInputRef.current;
        if (inputEl) {
          inputEl.focus();
          const len = inputEl.value.length;
          inputEl.setSelectionRange(len, len);
          adjustChatInputHeight();
        }
      }, 30);
    },
    [isLeftPanelVisible, isMobile, showToast]
  );

  // Save As File Handler
  const handleSaveAsFile = () => {
    setIsSaveUntitledModalOpen(true);
  };

  // Export DOCX Handler
  const handleExportDocx = () => {
    if (!editorContent.trim()) {
      showToast('No document content to export.', 'warn');
      return;
    }
    const blob = new Blob([editorContent], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `${fileName.replace(/\.[^/.]+$/, '')}.docx`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast(`Exported '${fileName.replace(/\.[^/.]+$/, '')}.docx' successfully!`);
  };

  // Export PPTX Handler
  const handleExportPptx = () => {
    if (!editorContent.trim()) {
      showToast('No slide content to export.', 'warn');
      return;
    }
    const blob = new Blob([editorContent], { type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `${fileName.replace(/\.[^/.]+$/, '')}.pptx`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast(`Exported '${fileName.replace(/\.[^/.]+$/, '')}.pptx' successfully!`);
  };

  // Export CSV Handler
  const handleExportCsv = () => {
    if (!editorContent.trim()) {
      showToast('No CSV content to export.', 'warn');
      return;
    }
    const blob = new Blob([editorContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `${fileName.replace(/\.[^/.]+$/, '')}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast(`Exported '${fileName.replace(/\.[^/.]+$/, '')}.csv' successfully!`);
  };

  // Process Document File (PDF, DOCX, XLSX, PPTX, or text/markdown) client-side
  const handleProcessDocumentFile = async (
    file: File,
    showPreview: boolean = true,
    preferredFolder?: string
  ) => {
    const lower = file.name.toLowerCase();

    if (lower.endsWith('.pdf')) {
      if (file.size === 0) {
        showToast(translateMessage('m042', file.name), 'warn');
        return;
      }
      try {
        const reader = new FileReader();
        reader.onload = () => {
          const dataUrl = reader.result as string;
          const fname = file.name;
          const targetFolder = preferredFolder || activeSession?.title || '문서 라이브러리 (Documents)';
          setFiles((prev) => ({ ...prev, [fname]: dataUrl }));
          setFileFolders((prev) => ({ ...prev, [fname]: targetFolder }));
          setFileName(fname);
          setCurrentActiveFile(fname);
          if (!openTabs.includes(fname)) {
            setOpenTabs((prev) => [...prev, fname]);
          }
          showToast(translateMessage('m043', fname), 'success');
        };
        reader.readAsDataURL(file);
      } catch (err: any) {
        showToast(translateMessage('m044', err.message), 'error');
      }
      return;
    }

    const isOffice =
      lower.endsWith('.docx') ||
      lower.endsWith('.xlsx') ||
      lower.endsWith('.xls') ||
      lower.endsWith('.pptx') ||
      lower.endsWith('.ppt');

    if (!isOffice) {
      try {
        const text = await file.text();
        const fname = file.name;
        const targetFolder = preferredFolder || activeSession?.title || 'docs';
        setFiles((prev) => ({ ...prev, [fname]: text }));
        setFileFolders((prev) => ({ ...prev, [fname]: targetFolder }));
        setFileName(fname);
        setCurrentActiveFile(fname);
        setEditorContent(text);
        setEditorTab(fname.endsWith('.html') ? 'preview' : 'wysiwyg');
        if (!openTabs.includes(fname)) {
          setOpenTabs((prev) => [...prev, fname]);
        }
        showToast(translateMessage('m045', fname));
      } catch (err: any) {
        showToast(translateMessage('m046', err.message), 'error');
      }
      return;
    }

    try {
      setIsConvertingDoc(true);
      showToast(translateMessage('m047', file.name), 'info');
      const { convertDocumentToMarkdown } = await import('./services/documentConverterService');
      const result = await convertDocumentToMarkdown(file);
      setIsConvertingDoc(false);

      if (showPreview) {
        setDocConversionResult(result);
        setIsDocConverterModalOpen(true);
      } else {
        const targetName = result.suggestedFileName;
        const targetFolder = preferredFolder || activeSession?.title || 'docs';
        setFiles((prev) => ({ ...prev, [targetName]: result.markdown }));
        setFileFolders((prev) => ({ ...prev, [targetName]: targetFolder }));
        setFileName(targetName);
        setCurrentActiveFile(targetName);
        setEditorContent(result.markdown);
        setEditorTab('wysiwyg');
        if (!openTabs.includes(targetName)) {
          setOpenTabs((prev) => [...prev, targetName]);
        }
        showToast(translateMessage('m048', file.name, targetName), 'success');
      }
    } catch (err: any) {
      setIsConvertingDoc(false);
      showToast(translateMessage('m049', err.message), 'error');
    }
  };

  // Open Local File Handler (Processes both text/md and office/pdf docs)
  const handleOpenLocalFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await handleProcessDocumentFile(file, true);
    if (e.target) e.target.value = '';
  };

  // Batch / Multi Document Import Handler
  const handleImportDocumentFiles = async (filesToImport: File[]) => {
    if (!filesToImport || filesToImport.length === 0) return;
    for (const file of filesToImport) {
      await handleProcessDocumentFile(file, true);
    }
  };

  // Confirm Document Conversion from Preview Modal
  const handleConfirmDocumentConversion = async ({
    fileName: finalName,
    folder,
    markdown,
    openInEditor,
  }: {
    fileName: string;
    folder: string;
    markdown: string;
    openInEditor: boolean;
  }) => {
    setIsDocConverterModalOpen(false);

    if (folder !== '__none__') {
      const targetFolder = folder || activeSession?.title || 'docs';
      setFiles((prev) => ({ ...prev, [finalName]: markdown }));
      setFileFolders((prev) => ({ ...prev, [finalName]: targetFolder }));

      try {
        const memoryHandle = getMemoryDirectoryHandle();
        if (memoryHandle && activeWorkspace.type === 'local') {
          await saveFileToLocalDirectory(memoryHandle, finalName, markdown);
        }
      } catch (e) {
        console.warn('Failed to sync converted document to local directory handle:', e);
      }
    }

    if (openInEditor) {
      setFileName(finalName);
      setCurrentActiveFile(finalName);
      setEditorContent(markdown);
      setEditorTab('wysiwyg');
      if (!openTabs.includes(finalName)) {
        setOpenTabs((prev) => [...prev, finalName]);
      }
    }

    showToast(translateMessage('m050', finalName), 'success');
  };

  // Commit Rename File Handler (Preserves subdirectory paths)
  const handleCommitRenameFile = (oldPath: string, newFileName: string) => {
    if (!newFileName || !newFileName.trim()) return;
    const trimmed = newFileName.trim();

    const parts = oldPath.split('/');
    const oldFileName = parts[parts.length - 1];
    if (oldFileName === trimmed) return;

    parts[parts.length - 1] = trimmed;
    const newPath = parts.join('/');

    if (files[newPath] !== undefined && newPath !== oldPath) {
      showToast(translateMessage('m038', trimmed), 'warn');
      return;
    }

    const oldContent = files[oldPath] || '';
    setFiles((prev) => {
      const updated = { ...prev };
      updated[newPath] = updated[oldPath] ?? '';
      delete updated[oldPath];
      return updated;
    });

    setFileFolders((prev) => {
      const updated = { ...prev };
      if (updated[oldPath]) {
        updated[newPath] = updated[oldPath];
        delete updated[oldPath];
      }
      return updated;
    });

    if (currentActiveFile === oldPath) {
      setCurrentActiveFile(newPath);
      setFileName(newPath);
    }

    // Physical Local Directory / IndexedDB storage sync
    const dirHandle = getMemoryDirectoryHandle();
    if (activeWorkspace.type === 'local' && dirHandle) {
      renameFileInLocalDirectory(dirHandle, oldPath, newPath, oldContent).catch(console.error);
    }

    showToast(translateMessage('m051', oldFileName, trimmed));
  };

  // Rename File Handler (Triggers inline rename for compatibility)
  const handleRenameFile = (oldPath: string) => {
    const parts = oldPath.split('/');
    const name = parts[parts.length - 1];
    setEditingTreeTarget({
      id: `file:${oldPath}`,
      type: 'file',
      name,
      path: oldPath,
    });
    setFocusedTreeItemId(`file:${oldPath}`);
  };

  // Rename Subfolder Handler
  const handleRenameFolder = (oldFolderPath: string, newFolderName: string, sessionId?: string) => {
    if (!newFolderName || !newFolderName.trim()) return;
    const trimmed = newFolderName.trim();

    const parts = oldFolderPath.split('/');
    const oldFolderName = parts[parts.length - 1];
    if (oldFolderName === trimmed) return;

    parts[parts.length - 1] = trimmed;
    const newFolderPath = parts.join('/');

    // 1. Update files state: Only update path prefix if files have hierarchical paths
    // Keep file names intact - NEVER rename files to the folder name!
    setFiles((prev) => {
      const updated: Record<string, string> = {};
      for (const [k, v] of Object.entries(prev)) {
        if (k.startsWith(`${oldFolderPath}/`)) {
          const rest = k.slice(oldFolderPath.length);
          updated[`${newFolderPath}${rest}`] = v;
        } else {
          updated[k] = v;
        }
      }
      return updated;
    });

    // 2. Update fileFolders mapping: Map all files belonging to oldFolderPath/oldFolderName to newFolderPath
    setFileFolders((prev) => {
      const updated: Record<string, string> = {};
      for (const [k, folderVal] of Object.entries(prev)) {
        const newKey = k.startsWith(`${oldFolderPath}/`)
          ? `${newFolderPath}${k.slice(oldFolderPath.length)}`
          : k;
        let newFolderVal = folderVal;
        if (folderVal === oldFolderPath || folderVal === oldFolderName) {
          newFolderVal = newFolderPath;
        } else if (folderVal.startsWith(`${oldFolderPath}/`)) {
          newFolderVal = `${newFolderPath}${folderVal.slice(oldFolderPath.length)}`;
        }
        updated[newKey] = newFolderVal;
      }
      return updated;
    });

    // 3. Update currentActiveFile if it was inside the renamed folder
    if (currentActiveFile.startsWith(`${oldFolderPath}/`)) {
      const rest = currentActiveFile.slice(oldFolderPath.length);
      const updatedActive = `${newFolderPath}${rest}`;
      setCurrentActiveFile(updatedActive);
      setFileName(updatedActive);
    }

    // 4. Update openTabs
    setOpenTabs((prev) =>
      prev.map((tab) =>
        tab.startsWith(`${oldFolderPath}/`) ? `${newFolderPath}${tab.slice(oldFolderPath.length)}` : tab
      )
    );

    // 5. Update openFolders mapping
    setOpenFolders((prev) => {
      const updated = { ...prev };
      if (updated[oldFolderPath] !== undefined) {
        updated[newFolderPath] = updated[oldFolderPath];
        delete updated[oldFolderPath];
      }
      const sessionTitle = sessionId ? sessions.find((s) => s.id === sessionId)?.title : '';
      if (sessionTitle) {
        const oldKey = `${sessionTitle}/${oldFolderPath}`;
        const newKey = `${sessionTitle}/${newFolderPath}`;
        if (updated[oldKey] !== undefined) {
          updated[newKey] = updated[oldKey];
          delete updated[oldKey];
        }
      }
      return updated;
    });

    showToast(translateMessage('m052', oldFolderName, trimmed));
  };

  // Commit Rename Handler (Dispatches to session, folder, or file)
  const handleCommitRename = (newName: string) => {
    if (!editingTreeTarget) return;
    const target = editingTreeTarget;
    setEditingTreeTarget(null);

    if (!newName || !newName.trim()) return;
    const trimmed = newName.trim();

    if (target.type === 'session') {
      if (target.sessionId) {
        handleRenameProject(target.sessionId, trimmed);
      }
    } else if (target.type === 'folder') {
      handleRenameFolder(target.path, trimmed, target.sessionId);
    } else if (target.type === 'file') {
      handleCommitRenameFile(target.path, trimmed);
    }
  };

  // Delete Subfolder Handler
  const handleDeleteFolder = (folderPath: string) => {
    const matchingFiles = Object.keys(files).filter(
      (f) => f === folderPath || f.startsWith(`${folderPath}/`)
    );
    if (matchingFiles.length === 0) return;
    setDeleteConfirmFolder(folderPath);
  };

  const executeDeleteFolder = () => {
    if (!deleteConfirmFolder) return;
    const folderPath = deleteConfirmFolder;
    const matchingFiles = Object.keys(files).filter(
      (f) => f === folderPath || f.startsWith(`${folderPath}/`)
    );

    setFiles((prev) => {
      const updated = { ...prev };
      matchingFiles.forEach((f) => delete updated[f]);
      return updated;
    });
    setFileFolders((prev) => {
      const updated = { ...prev };
      matchingFiles.forEach((f) => delete updated[f]);
      return updated;
    });

    if (matchingFiles.includes(currentActiveFile)) {
      const remaining = Object.keys(files).filter((k) => !matchingFiles.includes(k));
      if (remaining.length > 0) {
        setCurrentActiveFile(remaining[0]);
        setFileName(remaining[0]);
        setEditorContent(files[remaining[0]] || '');
      }
    }

    setDeleteConfirmFolder(null);
    showToast(translateMessage('m053', matchingFiles.length));
  };

  const getFlatVisibleTreeItems = useCallback(() => {
    const items: Array<{
      id: string;
      type: 'session' | 'folder' | 'file';
      name: string;
      path: string;
      sessionId?: string;
      isOpen?: boolean;
    }> = [];

    for (const session of sessions) {
      const isFolderOpen = openFolders[session.title] ?? true;
      items.push({
        id: `session:${session.id}`,
        type: 'session',
        name: session.title,
        path: session.title,
        sessionId: session.id,
        isOpen: isFolderOpen,
      });

      if (isFolderOpen) {
        const memoFileName = session.fileName || `${session.title}.md`;
        const folderFiles = Object.keys(files).filter((f) => {
          if (
            f.startsWith('01_SSOT_Sources/') ||
            f.startsWith('02_Studio_Outputs/') ||
            f.startsWith('.podium/')
          ) {
            return false;
          }
          // 1. Explicitly assigned to this session folder
          if (fileFolders[f] === session.title) {
            return true;
          }
          // 2. If assigned to another session, it must not appear here
          if (fileFolders[f] && fileFolders[f] !== session.title) {
            return false;
          }
          // 3. Fallback: Path prefix of session or unassigned session memo
          if (f.startsWith(`${session.title}/`)) {
            return true;
          }
          if (f === memoFileName || (session.fileName && f === session.fileName)) {
            const isOtherSessionMemo = sessions.some(
              (s) => s.id !== session.id && (s.fileName === f || f === `${s.title}.md`)
            );
            return !isOtherSessionMemo;
          }
          return false;
        });
        const matchingFiles = folderFiles.filter(
          (f) => !searchQuery.trim() || f.toLowerCase().includes(searchQuery.trim().toLowerCase())
        );
        const treeRoot = buildFileTreeFromPaths(matchingFiles, session.title);
        items.push(...flattenTreeDirectoryNode(treeRoot, session.title, session.id, openFolders));
      }
    }

    // Unassigned files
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
      if (allSessionMemoFiles.has(f)) {
        return false;
      }
      const folder = fileFolders[f];
      if (folder && allProjectTitles.has(folder)) {
        return false;
      }
      return true;
    });

    if (unassignedFiles.length > 0) {
      const unassignedTree = buildFileTreeFromPaths(unassignedFiles, 'OTHER FILES');
      items.push(...flattenTreeDirectoryNode(unassignedTree, 'OTHER FILES', undefined, openFolders));
    }

    return items;
  }, [sessions, openFolders, files, fileFolders, searchQuery]);

  const handleTreeKeyDown = (e: React.KeyboardEvent) => {
    // If inline editing, allow input to handle keys
    if (editingTreeTarget) return;

    const visibleItems = getFlatVisibleTreeItems();
    if (visibleItems.length === 0) return;

    let currentIndex = visibleItems.findIndex((it) => it.id === focusedTreeItemId);
    if (currentIndex === -1) {
      currentIndex = visibleItems.findIndex(
        (it) => it.type === 'file' && it.path === currentActiveFile
      );
      if (currentIndex === -1) currentIndex = 0;
    }

    const currentItem = visibleItems[currentIndex];

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      const nextIndex = Math.min(currentIndex + 1, visibleItems.length - 1);
      const nextItem = visibleItems[nextIndex];
      setFocusedTreeItemId(nextItem.id);
      scrollToTreeItem(nextItem.id);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const prevIndex = Math.max(currentIndex - 1, 0);
      const prevItem = visibleItems[prevIndex];
      setFocusedTreeItemId(prevItem.id);
      scrollToTreeItem(prevItem.id);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      if (currentItem.type === 'session') {
        if (!currentItem.isOpen) {
          setOpenFolders((prev) => ({ ...prev, [currentItem.name]: true }));
        } else if (currentIndex + 1 < visibleItems.length) {
          setFocusedTreeItemId(visibleItems[currentIndex + 1].id);
          scrollToTreeItem(visibleItems[currentIndex + 1].id);
        }
      } else if (currentItem.type === 'folder') {
        const folderKey = currentItem.id.replace(/^folder:/, '');
        if (!currentItem.isOpen) {
          setOpenFolders((prev) => ({ ...prev, [folderKey]: true }));
        } else if (currentIndex + 1 < visibleItems.length) {
          setFocusedTreeItemId(visibleItems[currentIndex + 1].id);
          scrollToTreeItem(visibleItems[currentIndex + 1].id);
        }
      } else if (currentItem.type === 'file') {
        if (currentItem.sessionId && currentItem.sessionId !== activeSessionId) {
          handleSelectSession(currentItem.sessionId);
        }
        handleOpenFile(currentItem.path);
      }
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      if (currentItem.type === 'session') {
        if (currentItem.isOpen) {
          setOpenFolders((prev) => ({ ...prev, [currentItem.name]: false }));
        }
      } else if (currentItem.type === 'folder') {
        const folderKey = currentItem.id.replace(/^folder:/, '');
        if (currentItem.isOpen) {
          setOpenFolders((prev) => ({ ...prev, [folderKey]: false }));
        } else {
          const lastSlash = currentItem.path.lastIndexOf('/');
          if (lastSlash > 0) {
            const parentSub = currentItem.path.slice(0, lastSlash);
            const session = sessions.find((s) => s.id === currentItem.sessionId);
            const parentFolderKey = `${session ? session.title : 'root'}/${parentSub}`;
            setFocusedTreeItemId(`folder:${parentFolderKey}`);
            scrollToTreeItem(`folder:${parentFolderKey}`);
          } else if (currentItem.sessionId) {
            setFocusedTreeItemId(`session:${currentItem.sessionId}`);
            scrollToTreeItem(`session:${currentItem.sessionId}`);
          }
        }
      } else if (currentItem.type === 'file') {
        const lastSlash = currentItem.path.lastIndexOf('/');
        const session = sessions.find((s) => s.id === currentItem.sessionId);
        if (lastSlash > 0) {
          const parentSub = currentItem.path.slice(0, lastSlash);
          const parentFolderKey = `${session ? session.title : 'root'}/${parentSub}`;
          setFocusedTreeItemId(`folder:${parentFolderKey}`);
          scrollToTreeItem(`folder:${parentFolderKey}`);
        } else if (currentItem.sessionId) {
          setFocusedTreeItemId(`session:${currentItem.sessionId}`);
          scrollToTreeItem(`session:${currentItem.sessionId}`);
        }
      }
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (currentItem.type === 'file') {
        if (currentItem.sessionId && currentItem.sessionId !== activeSessionId) {
          handleSelectSession(currentItem.sessionId);
        }
        handleOpenFile(currentItem.path);
      } else if (currentItem.type === 'session') {
        const isCurrentlyOpen = openFolders[currentItem.name] ?? true;
        setOpenFolders((prev) => ({ ...prev, [currentItem.name]: !isCurrentlyOpen }));
        if (currentItem.sessionId && currentItem.sessionId !== activeSessionId) {
          handleSelectSession(currentItem.sessionId);
        }
      } else if (currentItem.type === 'folder') {
        const folderKey = currentItem.id.replace(/^folder:/, '');
        const isCurrentlyOpen = openFolders[folderKey] ?? true;
        setOpenFolders((prev) => ({ ...prev, [folderKey]: !isCurrentlyOpen }));
      }
    } else if (e.key === 'F2') {
      e.preventDefault();
      setEditingTreeTarget({
        id: currentItem.id,
        type: currentItem.type,
        name: currentItem.name,
        path: currentItem.path,
        sessionId: currentItem.sessionId,
      });
    } else if (e.key === 'Home') {
      e.preventDefault();
      setFocusedTreeItemId(visibleItems[0].id);
      scrollToTreeItem(visibleItems[0].id);
    } else if (e.key === 'End') {
      e.preventDefault();
      const lastItem = visibleItems[visibleItems.length - 1];
      setFocusedTreeItemId(lastItem.id);
      scrollToTreeItem(lastItem.id);
    }
  };

  // Delete File Handler
  const handleDeleteFile = (fname: string) => {
    const fileKeys = Object.keys(files);
    if (fileKeys.length <= 1) {
      showToast(translateMessage('m054'), 'warn');
      return;
    }
    setDeleteConfirmFile(fname);
  };

  const executeDeleteFile = () => {
    if (!deleteConfirmFile) return;
    const fname = deleteConfirmFile;
    const fileKeys = Object.keys(files);
    const updatedFiles = { ...files };
    delete updatedFiles[fname];
    const updatedFolders = { ...fileFolders };
    delete updatedFolders[fname];

    setFiles(updatedFiles);
    setFileFolders(updatedFolders);

    if (currentActiveFile === fname) {
      const remaining = fileKeys.filter((k) => k !== fname);
      const nextFile = remaining[0];
      setCurrentActiveFile(nextFile);
      setFileName(nextFile);
      setEditorContent(files[nextFile] || '');
    }

    // Physical Local Directory / IndexedDB storage sync
    const dirHandle = getMemoryDirectoryHandle();
    if (activeWorkspace.type === 'local' && dirHandle) {
      deleteFileFromLocalDirectory(dirHandle, fname).catch(console.error);
    } else if (activeWorkspace.type === 'indexeddb') {
      saveVaultToIndexedDB(
        activeWorkspace.vaultId || activeWorkspace.id,
        updatedFiles,
        updatedFolders,
        activeWorkspace.name
      ).catch(console.error);
    }

    setDeleteConfirmFile(null);
    showToast(translateMessage('m055', fname));
  };

  const isCurrentFileDirty = useMemo(() => {
    if (currentActiveFile?.toLowerCase().endsWith('.pdf')) {
      const mdName = currentActiveFile.replace(/\.pdf$/i, '.md');
      const savedMd = pdfMarkdownMap[currentActiveFile] ?? files[mdName] ?? '';
      return editorContent !== savedMd;
    }
    if (untitledDocs[currentActiveFile] !== undefined) {
      return editorContent.trim().length > 0;
    }
    return files[currentActiveFile] !== editorContent;
  }, [files, currentActiveFile, editorContent, untitledDocs, pdfMarkdownMap]);

  // Synchronize active file to openTabs
  useEffect(() => {
    if (currentActiveFile) {
      setOpenTabs((prev) => (prev.includes(currentActiveFile) ? prev : [...prev, currentActiveFile]));
    }
  }, [currentActiveFile]);

  // Prevent and sanitize ghost tabs
  useEffect(() => {
    if (isLocked) return;

    // 1. Gather all files currently available in the system
    const validFileKeys = Object.keys(files);
    const validUntitledKeys = Object.keys(untitledDocs);
    const allValidFiles = new Set([...validFileKeys, ...validUntitledKeys]);

    if (allValidFiles.size === 0) return;

    // 2. Filter openTabs to ensure they only contain valid existing files
    const sanitizedTabs = openTabs.filter((tab) => allValidFiles.has(tab));

    // If all open tabs were invalid, fallback to the first available non-guide file or blank workspace buffer
    let finalTabs = sanitizedTabs;
    if (sanitizedTabs.length === 0) {
      const nonGuideFiles = validFileKeys.filter(
        (k) => k !== 'welcome.md' && k !== 'ai_guide.md' && !k.startsWith('guide/') && fileFolders[k] !== '가이드 & 도움말'
      );
      const fallbackFile = nonGuideFiles[0] || validUntitledKeys[0] || 'Untitled-1';
      finalTabs = [fallbackFile];
    }

    // 3. Update openTabs if they were sanitized/changed
    const hasTabChanged = finalTabs.length !== openTabs.length || finalTabs.some((t, i) => t !== openTabs[i]);
    if (hasTabChanged) {
      setOpenTabs(finalTabs);
    }

    // 4. Ensure currentActiveFile is a valid open tab
    if (!finalTabs.includes(currentActiveFile)) {
      const nextActive = finalTabs[finalTabs.length - 1];
      setCurrentActiveFile(nextActive);
      setFileName(nextActive);
      const targetContent = files[nextActive] !== undefined ? files[nextActive] : (untitledDocs[nextActive] || '');
      setEditorContent(targetContent);
      setEditorTab(nextActive.endsWith('.html') ? 'preview' : 'wysiwyg');
    }
  }, [files, untitledDocs, openTabs, currentActiveFile, isLocked]);

  // Tab management handlers (VS Code-like unified tabs)
  const handleCloseTab = (tabToClose: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const isUntitled = untitledDocs[tabToClose] !== undefined;
    const isTabDirty = tabToClose === currentActiveFile ? isCurrentFileDirty : false;

    const executeClose = () => {
      // Clean up in-memory untitled doc if applicable
      if (isUntitled) {
        setUntitledDocs((prev) => {
          const next = { ...prev };
          delete next[tabToClose];
          return next;
        });
      }

      setOpenTabs((prev) => {
        const nextTabs = prev.filter((t) => t !== tabToClose);
        if (tabToClose === currentActiveFile) {
          if (nextTabs.length > 0) {
            const nextActive = nextTabs[nextTabs.length - 1];
            const targetContent =
              files[nextActive] !== undefined
                ? files[nextActive]
                : (untitledDocs[nextActive] || '');
            setCurrentActiveFile(nextActive);
            setFileName(nextActive);
            setEditorContent(targetContent);
            setEditorTab(nextActive.endsWith('.html') ? 'preview' : 'wysiwyg');
          } else {
            // If all tabs closed, create a fresh Untitled-1 in-memory tab
            const fallback = 'Untitled-1';
            setUntitledDocs({ [fallback]: '' });
            setCurrentActiveFile(fallback);
            setFileName(fallback);
            setEditorContent('');
            setEditorTab('wysiwyg');
            return [fallback];
          }
        }
        return nextTabs;
      });
    };

    if (isTabDirty && !isUntitled) {
      checkUnsavedChanges(executeClose);
    } else {
      executeClose();
    }
  };

  // In-Memory "Untitled" New Tab (No Physical File Creation in File Explorer)
  const handleAddNewNoteTab = () => {
    // Preserve current in-memory untitled document content if active
    if (untitledDocs[currentActiveFile] !== undefined) {
      setUntitledDocs((prev) => ({ ...prev, [currentActiveFile]: editorContent }));
    }

    let num = untitledCounterRef.current;
    let newName = `Untitled-${num}`;
    while (untitledDocs[newName] !== undefined || files[newName] !== undefined) {
      num++;
      newName = `Untitled-${num}`;
    }
    untitledCounterRef.current = num + 1;

    const initialNoteContent = '';
    setUntitledDocs((prev) => ({ ...prev, [newName]: initialNoteContent }));
    setOpenTabs((prev) => (prev.includes(newName) ? prev : [...prev, newName]));
    setCurrentActiveFile(newName);
    setFileName(newName);
    setEditorContent(initialNoteContent);
    setEditorTab('wysiwyg');
    showToast(translateMessage('m056', newName));
  };

  // Optimized debounced editor state synchronization handler
  const handleEditorChange = useCallback(
    (val: string) => {
      setEditorContent(val);
      if (typeof navigator !== 'undefined' && !navigator.onLine && currentActiveFile) {
        offlineSyncManager.markDirty(currentActiveFile);
      }
    },
    [currentActiveFile]
  );

  // Single-Document Push Engine & Graceful 409 Safe Fork Conflict Handler
  const handleSyncDocToGithub = useCallback(
    async (
      targetFile: string,
      contentToPush: string,
      options?: { isAutoPush?: boolean; showSuccessToast?: boolean }
    ) => {
      if (!githubConfig?.token || !githubConfig?.repo || !targetFile) return;

      const isUntitledOrInitial =
        untitledDocs[targetFile] !== undefined ||
        targetFile.startsWith('Untitled-') ||
        /^새 프로젝트(\s*\d*)?\.md$/i.test(targetFile) ||
        targetFile === '새 문서.md' ||
        targetFile.toLowerCase().endsWith('.pdf');

      if (isUntitledOrInitial) return;

      const parts = githubConfig.repo.split('/');
      const owner = githubConfig.owner || parts[0];
      const repoName = parts.length > 1 ? parts.slice(1).join('/') : githubConfig.repo;
      const cleanBranch = githubConfig.branch || 'main';

      const commitMsg =
        githubConfig.useCustomCommitMessage && githubConfig.customCommitMessage
          ? githubConfig.customCommitMessage.replace(/\${filename}/g, targetFile).replace(/\{filename\}/g, targetFile)
          : undefined;

      if (syncedTimerRef.current) {
        clearTimeout(syncedTimerRef.current);
        syncedTimerRef.current = null;
      }
      setGithubSyncStatus('syncing');
      isPushingGithubRef.current = true;

      try {
        const res = await syncDocToGithub({
          owner,
          repo: repoName,
          branch: cleanBranch,
          token: githubConfig.token,
          filePath: targetFile,
          content: contentToPush,
          commitMessage: commitMsg,
        });

        if (res.success) {
          lastPushedContentRef.current[targetFile] = contentToPush;
          setGithubSyncStatus('synced');
          offlineSyncManager.markSynced(targetFile);
          if (options?.showSuccessToast) {
            showToast(translateMessage('m057', targetFile), 'success');
          }
          if (syncedTimerRef.current) {
            clearTimeout(syncedTimerRef.current);
          }
          syncedTimerRef.current = setTimeout(() => {
            setGithubSyncStatus((prev) => (prev === 'synced' ? 'idle' : prev));
          }, 3500);
        } else if (res.conflict) {
          // Graceful 409 Conflict Handling (Safe Fork):
          // 1. Create a local conflict backup file in active folder: ${baseFileName}_conflict_${Date.now()}.md
          const filename = targetFile.replace(/^\/+/, '').split('/').pop() || targetFile;
          const baseFileName = filename.replace(/\.[^/.]+$/, '');
          const conflictFileName = res.conflictFileName || `${baseFileName}_conflict_${Date.now()}.md`;
          const activeFolder = fileFolders[targetFile] || activeSession?.title || 'docs';

          const userEdits = contentToPush;
          const remoteHeadContent = res.remoteContent;

          // Preserve user edits safely in the conflict copy
          setFiles((prevFiles) => {
            const updated = { ...prevFiles, [conflictFileName]: userEdits };
            if (remoteHeadContent !== undefined) {
              updated[targetFile] = remoteHeadContent;
            }
            return updated;
          });

          setFileFolders((prevFolders) => ({
            ...prevFolders,
            [conflictFileName]: activeFolder,
          }));

          // Fetch remote content and update the current file tab to match remote head
          if (remoteHeadContent !== undefined) {
            if (currentActiveFile === targetFile) {
              setEditorContent(remoteHeadContent);
            }
            setSessions((prev) =>
              prev.map((s) =>
                s.id === activeSessionId && s.fileName === targetFile
                  ? { ...s, editorContent: remoteHeadContent }
                  : s
              )
            );
          }

          // Persist conflict copy & remote head to local filesystem / IndexedDB if active
          const dirHandle = getMemoryDirectoryHandle();
          if (activeWorkspace.type === 'local' && dirHandle) {
            saveFileToLocalDirectory(dirHandle, conflictFileName, userEdits).catch(console.error);
            if (remoteHeadContent !== undefined) {
              saveFileToLocalDirectory(dirHandle, targetFile, remoteHeadContent).catch(console.error);
            }
          } else if (activeWorkspace.type === 'indexeddb') {
            setFiles((currentLatest) => {
              saveVaultToIndexedDB(
                activeWorkspace.vaultId || activeWorkspace.id,
                currentLatest,
                { ...fileFolders, [conflictFileName]: activeFolder },
                activeWorkspace.name
              ).catch(console.error);
              return currentLatest;
            });
          }

          // Clean, non-intrusive toast warning
          showToast(translateMessage('m058'), 'warn');
          setGithubSyncStatus('conflict');
          if (syncedTimerRef.current) {
            clearTimeout(syncedTimerRef.current);
          }
          syncedTimerRef.current = setTimeout(() => {
            setGithubSyncStatus((prev) => (prev === 'conflict' ? 'idle' : prev));
          }, 4000);
        } else {
          setGithubSyncStatus('error');
          if (syncedTimerRef.current) {
            clearTimeout(syncedTimerRef.current);
          }
          syncedTimerRef.current = setTimeout(() => {
            setGithubSyncStatus((prev) => (prev === 'error' ? 'idle' : prev));
          }, 4000);
          if (options?.showSuccessToast) {
            showToast(res.error || 'GitHub 동기화에 실패했습니다.', 'error');
          }
        }
      } catch (err: any) {
        console.error('Error in GitHub sync:', err);
        setGithubSyncStatus('error');
        if (syncedTimerRef.current) {
          clearTimeout(syncedTimerRef.current);
        }
        syncedTimerRef.current = setTimeout(() => {
          setGithubSyncStatus((prev) => (prev === 'error' ? 'idle' : prev));
        }, 4000);
      } finally {
        isPushingGithubRef.current = false;
      }
    },
    [githubConfig, untitledDocs, fileFolders, activeSession, currentActiveFile, activeSessionId, activeWorkspace, showToast]
  );

  // Manual Force Sync: bypass debouncer and immediately trigger pull and push operation
  const handleForceGithubSync = useCallback(async () => {
    if (!githubConfig?.token || !githubConfig?.repo) {
      showToast('GitHub 설정이 필요합니다. 저장소를 연결해주세요.', 'warn');
      handleOpenGithubModal();
      return;
    }

    // Cancel pending auto-push debounce timer immediately
    if (autoPushTimerRef.current) {
      clearTimeout(autoPushTimerRef.current);
      autoPushTimerRef.current = null;
    }

    setGithubSyncStatus('syncing');
    showToast('GitHub 저장소와 즉시 동기화를 시작합니다...', 'info');

    try {
      const parts = githubConfig.repo.split('/');
      const owner = githubConfig.owner || parts[0];
      const repoName = parts.length > 1 ? parts.slice(1).join('/') : githubConfig.repo;
      const cleanBranch = githubConfig.branch || 'main';

      // 1. Pull latest documents from remote
      let pulledCount = 0;
      try {
        const pullResult = await pullDocumentsFromGithub({
          owner,
          repo: repoName,
          branch: cleanBranch,
          token: githubConfig.token,
        });
        if (pullResult && Object.keys(pullResult.files).length > 0) {
          pulledCount = pullResult.count;
          setFiles((prev) => ({ ...prev, ...pullResult.files }));
          setFileFolders((prev) => ({ ...prev, ...pullResult.fileFolders }));
          if (pullResult.files[currentActiveFile] && lastPushedContentRef.current[currentActiveFile] === editorContent) {
            setEditorContent(pullResult.files[currentActiveFile]);
          }
        }
      } catch (pullErr) {
        console.warn('Force pull error:', pullErr);
      }

      // 2. Push current active file if valid physical document
      let pushed = false;
      const isPushableFile =
        currentActiveFile &&
        !currentActiveFile.startsWith('Untitled-') &&
        !/^새 프로젝트(\s*\d*)?\.md$/i.test(currentActiveFile) &&
        currentActiveFile !== '새 문서.md' &&
        !currentActiveFile.toLowerCase().endsWith('.pdf');

      if (isPushableFile) {
        const commitMsg =
          githubConfig.useCustomCommitMessage && githubConfig.customCommitMessage
            ? githubConfig.customCommitMessage.replace(/\${filename}/g, currentActiveFile).replace(/\{filename\}/g, currentActiveFile)
            : undefined;

        const res = await syncDocToGithub({
          owner,
          repo: repoName,
          branch: cleanBranch,
          token: githubConfig.token,
          filePath: currentActiveFile,
          content: editorContent,
          commitMessage: commitMsg,
        });

        if (res.success) {
          pushed = true;
          lastPushedContentRef.current[currentActiveFile] = editorContent;
        } else if (res.conflict) {
          setGithubSyncStatus('conflict');
          showToast(translateMessage('m058'), 'warn');
          return;
        }
      }

      setGithubSyncStatus('synced');
      offlineSyncManager.clearQueue();
      setActiveWorkspace((prev) => ({
        ...prev,
        lastSynced: new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' }),
      }));

      if (pulledCount > 0 && pushed) {
        showToast(`GitHub 즉시 동기화 완료 (풀 ${pulledCount}개, 푸시 완료)`, 'success');
      } else if (pushed) {
        showToast(`'${currentActiveFile}' GitHub 즉시 푸시 완료`, 'success');
      } else if (pulledCount > 0) {
        showToast(`GitHub 최신 문서 ${pulledCount}개 풀 완료`, 'success');
      } else {
        showToast('GitHub 저장소 동기화 완료 (최신 상태)', 'success');
      }

      if (syncedTimerRef.current) clearTimeout(syncedTimerRef.current);
      syncedTimerRef.current = setTimeout(() => {
        setGithubSyncStatus((prev) => (prev === 'synced' ? 'idle' : prev));
      }, 3500);
    } catch (err: any) {
      console.error('Force sync error:', err);
      setGithubSyncStatus('error');
      showToast('GitHub 즉시 동기화 중 오류가 발생했습니다.', 'error');
    }
  }, [githubConfig, currentActiveFile, editorContent, showToast, handleOpenGithubModal, translateMessage]);

  // Register offline sync callback when network connection is restored
  useEffect(() => {
    const unregister = offlineSyncManager.registerSyncHandler(async () => {
      if (githubConfig?.token && githubConfig?.repo) {
        await handleForceGithubSync();
      }
    });
    return unregister;
  }, [githubConfig, handleForceGithubSync]);

  // Handle PWA shortcut actions (?action=new-doc or ?action=ssot-check)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const params = new URLSearchParams(window.location.search);
      const action = params.get('action');
      if (action === 'new-doc') {
        handleCreateNewFile();
        window.history.replaceState({}, '', window.location.pathname);
      } else if (action === 'ssot-check') {
        setIsSsotAuditorOpen(true);
        window.history.replaceState({}, '', window.location.pathname);
      }
    } catch {
      // Ignore URL parsing errors
    }
  }, [handleCreateNewFile]);

  // Debounced GitHub Auto-Push: 3000ms after user typing stops
  useEffect(() => {
    if (!githubConfig?.token || !githubConfig?.repo || !currentActiveFile) return;

    // Check if untitled / placeholder / pdf
    const isUntitled =
      untitledDocs[currentActiveFile] !== undefined ||
      currentActiveFile.startsWith('Untitled-') ||
      /^새 프로젝트(\s*\d*)?\.md$/i.test(currentActiveFile) ||
      currentActiveFile === '새 문서.md' ||
      currentActiveFile.toLowerCase().endsWith('.pdf');

    if (isUntitled) return;

    // Initialize lastPushedContentRef if unset for this file
    if (lastPushedContentRef.current[currentActiveFile] === undefined) {
      lastPushedContentRef.current[currentActiveFile] = files[currentActiveFile] ?? editorContent;
      return;
    }

    // Only debounce auto-push if editor content has actually changed
    if (editorContent === lastPushedContentRef.current[currentActiveFile]) {
      if (autoPushTimerRef.current) {
        clearTimeout(autoPushTimerRef.current);
        autoPushTimerRef.current = null;
      }
      return;
    }

    // Real-time auto-push debouncing state: active user typing triggers debouncing sync state
    if (syncedTimerRef.current) {
      clearTimeout(syncedTimerRef.current);
      syncedTimerRef.current = null;
    }
    setGithubSyncStatus('syncing');

    if (autoPushTimerRef.current) {
      clearTimeout(autoPushTimerRef.current);
    }

    autoPushTimerRef.current = setTimeout(() => {
      handleSyncDocToGithub(currentActiveFile, editorContent, { isAutoPush: true });
    }, 3000);

    return () => {
      if (autoPushTimerRef.current) {
        clearTimeout(autoPushTimerRef.current);
      }
    };
  }, [editorContent, currentActiveFile, githubConfig, untitledDocs, files, handleSyncDocToGithub]);

  // Save Document: if untitled or placeholder, open Save modal; otherwise save to physical file & sync storage
  const handleSaveDocument = useCallback(() => {
    if (!currentActiveFile) return;

    // If current document is an untitled in-memory tab or initial placeholder, open Save Modal to assign physical file name & folder
    const isUntitledOrInitial =
      untitledDocs[currentActiveFile] !== undefined ||
      currentActiveFile.startsWith('Untitled-') ||
      /^새 프로젝트(\s*\d*)?\.md$/i.test(currentActiveFile) ||
      currentActiveFile === '새 문서.md';

    if (isUntitledOrInitial) {
      setIsSaveUntitledModalOpen(true);
      return;
    }

    if (currentActiveFile.toLowerCase().endsWith('.pdf')) {
      const mdName = currentActiveFile.replace(/\.pdf$/i, '.md');
      const updatedFiles = { ...files, [mdName]: editorContent };
      setFiles(updatedFiles);
      setPdfMarkdownMap((prev) => ({ ...prev, [currentActiveFile]: editorContent }));
      lastPushedContentRef.current[mdName] = editorContent;
      const dirHandle = getMemoryDirectoryHandle();
      if (activeWorkspace.type === 'local' && dirHandle) {
        saveFileToLocalDirectory(dirHandle, mdName, editorContent).catch(console.error);
      } else if (activeWorkspace.type === 'indexeddb') {
        saveVaultToIndexedDB(
          activeWorkspace.vaultId || activeWorkspace.id,
          updatedFiles,
          fileFolders,
          activeWorkspace.name
        ).catch(console.error);
      }
      showToast(translateMessage('m059', mdName));
      return;
    }

    const updatedFiles = { ...files, [currentActiveFile]: editorContent };
    setFiles(updatedFiles);
    setSessions((prev) =>
      prev.map((s) =>
        s.id === activeSessionId
          ? { ...s, editorContent: editorContent, fileName: currentActiveFile }
          : s
      )
    );

    // Update lastPushedContentRef to mark current content as committed
    lastPushedContentRef.current[currentActiveFile] = editorContent;

    // Physical Local Directory / IndexedDB FileSystem sync
    const dirHandle = getMemoryDirectoryHandle();
    if (activeWorkspace.type === 'local' && dirHandle) {
      saveFileToLocalDirectory(dirHandle, currentActiveFile, editorContent).catch(console.error);
    } else if (activeWorkspace.type === 'indexeddb') {
      saveVaultToIndexedDB(
        activeWorkspace.vaultId || activeWorkspace.id,
        updatedFiles,
        fileFolders,
        activeWorkspace.name
      ).catch(console.error);
    }

    // Cancel any pending auto-push debounce timer & push immediately if connected
    if (autoPushTimerRef.current) {
      clearTimeout(autoPushTimerRef.current);
    }
    if (githubConfig?.token && githubConfig?.repo) {
      handleSyncDocToGithub(currentActiveFile, editorContent, { isAutoPush: false, showSuccessToast: false });
    }

    showToast(translateMessage('m060', currentActiveFile));
  }, [currentActiveFile, editorContent, activeSessionId, files, activeWorkspace, fileFolders, untitledDocs, githubConfig, handleSyncDocToGithub]);

  // Confirm Save Untitled Modal handler
  const handleConfirmSaveUntitled = (newFileName: string, targetFolder: string) => {
    const oldActive = currentActiveFile;
    const contentToSave = editorContent;

    const updatedFiles = { ...files, [newFileName]: contentToSave };
    const updatedFolders = { ...fileFolders, [newFileName]: targetFolder };

    // If oldActive was an untitled doc or auto-created placeholder, clean it up so no duplicate or ghost files remain
    if (oldActive && oldActive !== newFileName) {
      if (
        files[oldActive] !== undefined &&
        (/^새 프로젝트(\s*\d*)?\.md$/i.test(oldActive) ||
          oldActive.startsWith('Untitled-') ||
          oldActive === '새 문서.md')
      ) {
        delete updatedFiles[oldActive];
        delete updatedFolders[oldActive];
      }
    }

    setFiles(updatedFiles);
    setFileFolders(updatedFolders);

    // Remove from in-memory untitledDocs
    setUntitledDocs((prev) => {
      const next = { ...prev };
      delete next[oldActive];
      return next;
    });

    // Update tab bar
    setOpenTabs((prev) => prev.map((t) => (t === oldActive ? newFileName : t)));
    setCurrentActiveFile(newFileName);
    setFileName(newFileName);

    // Update current project/session so it points to the newly saved file
    setSessions((prev) =>
      prev.map((s) =>
        s.id === activeSessionId
          ? { ...s, editorContent: contentToSave, fileName: newFileName }
          : s
      )
    );

    // Expand target folder in workspace
    setOpenFolders((prev) => ({
      ...prev,
      [targetFolder]: true
    }));

    // Sync to physical storage
    const dirHandle = getMemoryDirectoryHandle();
    if (activeWorkspace.type === 'local' && dirHandle) {
      saveFileToLocalDirectory(dirHandle, newFileName, contentToSave).catch(console.error);
      if (
        oldActive &&
        oldActive !== newFileName &&
        (/^새 프로젝트(\s*\d*)?\.md$/i.test(oldActive) ||
          oldActive.startsWith('Untitled-') ||
          oldActive === '새 문서.md')
      ) {
        deleteFileFromLocalDirectory(dirHandle, oldActive).catch(console.error);
      }
    } else if (activeWorkspace.type === 'indexeddb') {
      saveVaultToIndexedDB(
        activeWorkspace.vaultId || activeWorkspace.id,
        updatedFiles,
        updatedFolders,
        activeWorkspace.name
      ).catch(console.error);
    }

    // Sync to GitHub if connected
    if (githubConfig?.token && githubConfig?.repo) {
      if (autoPushTimerRef.current) {
        clearTimeout(autoPushTimerRef.current);
      }
      handleSyncDocToGithub(newFileName, contentToSave, { isAutoPush: false, showSuccessToast: false });
    }

    showToast(translateMessage('m061', newFileName, targetFolder));
  };

  // Confirm before losing unsaved changes
  const checkUnsavedChanges = (action: () => void) => {
    if (isCurrentFileDirty) {
      setPendingAction(() => action);
    } else {
      action();
    }
  };

  // Smart Block & List Formatting (Heading, Bullet List, Numbered List, Task List, Quote, Code, etc.)
  const applyMarkdownBlockFormat = useCallback(
    (formatType: 'h1' | 'h2' | 'h3' | 'bullet' | 'number' | 'task' | 'quote' | 'rule' | 'link' | 'image' | 'bold' | 'italic' | 'code' | 'codeblock') => {
      if (unifiedEditorRef.current?.applyFormat) {
        unifiedEditorRef.current.applyFormat(formatType);
        return;
      }
      if ((editorTab === 'wysiwyg' || editorTab === 'vibe-canvas') && tiptapEditorRef.current) {
        tiptapEditorRef.current.executeCommand(formatType);
        return;
      }
      const textarea = editorRef.current;
      if (!textarea) return;

      const val = editorContent;
      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;

      // Handle simple inline insertions if selection is within a single line or inline type
      if (formatType === 'bold' || formatType === 'italic' || formatType === 'code' || formatType === 'link' || formatType === 'image') {
        const selectedText = val.slice(start, end);
        let replacement = '';
        let newCursorStart = start;
        let newCursorEnd = end;

        if (formatType === 'bold') {
          if (selectedText.startsWith('**') && selectedText.endsWith('**') && selectedText.length >= 4) {
            replacement = selectedText.slice(2, -2);
            newCursorStart = start;
            newCursorEnd = start + replacement.length;
          } else {
            const inner = selectedText || '굵은 텍스트';
            replacement = `**${inner}**`;
            newCursorStart = start + 2;
            newCursorEnd = start + 2 + inner.length;
          }
        } else if (formatType === 'italic') {
          if (selectedText.startsWith('*') && selectedText.endsWith('*') && selectedText.length >= 2) {
            replacement = selectedText.slice(1, -1);
            newCursorStart = start;
            newCursorEnd = start + replacement.length;
          } else {
            const inner = selectedText || '기울임 텍스트';
            replacement = `*${inner}*`;
            newCursorStart = start + 1;
            newCursorEnd = start + 1 + inner.length;
          }
        } else if (formatType === 'code') {
          if (selectedText.startsWith('`') && selectedText.endsWith('`') && selectedText.length >= 2) {
            replacement = selectedText.slice(1, -1);
            newCursorStart = start;
            newCursorEnd = start + replacement.length;
          } else {
            const inner = selectedText || '코드';
            replacement = `\`${inner}\``;
            newCursorStart = start + 1;
            newCursorEnd = start + 1 + inner.length;
          }
        } else if (formatType === 'link') {
          const inner = selectedText || '링크 텍스트';
          replacement = `[${inner}](https://)`;
          newCursorStart = start + 1;
          newCursorEnd = start + 1 + inner.length;
        } else if (formatType === 'image') {
          const inner = selectedText || '이미지 설명';
          replacement = `![${inner}](https://)`;
          newCursorStart = start + 2;
          newCursorEnd = start + 2 + inner.length;
        }

        const nextVal = val.slice(0, start) + replacement + val.slice(end);
        textarea.value = nextVal;
        textarea.focus();
        textarea.setSelectionRange(newCursorStart, newCursorEnd);
        handleEditorChange(nextVal);
        setTimeout(() => {
          if (editorRef.current) {
            editorRef.current.focus();
            editorRef.current.setSelectionRange(newCursorStart, newCursorEnd);
          }
        }, 20);
        return;
      }

      if (formatType === 'rule') {
        const replacement = '\n---\n';
        const nextVal = val.slice(0, start) + replacement + val.slice(end);
        textarea.value = nextVal;
        textarea.focus();
        textarea.setSelectionRange(start + replacement.length, start + replacement.length);
        handleEditorChange(nextVal);
        setTimeout(() => {
          if (editorRef.current) {
            editorRef.current.focus();
            editorRef.current.setSelectionRange(start + replacement.length, start + replacement.length);
          }
        }, 20);
        return;
      }

      if (formatType === 'codeblock') {
        const selectedText = val.slice(start, end);
        const inner = selectedText || '코드 작성...';
        const replacement = `\`\`\`typescript\n${inner}\n\`\`\`\n`;
        const nextVal = val.slice(0, start) + replacement + val.slice(end);
        textarea.value = nextVal;
        textarea.focus();
        textarea.setSelectionRange(start + 14, start + 14 + inner.length);
        handleEditorChange(nextVal);
        setTimeout(() => {
          if (editorRef.current) {
            editorRef.current.focus();
            editorRef.current.setSelectionRange(start + 14, start + 14 + inner.length);
          }
        }, 20);
        return;
      }

      // Line-based / Block-based formatting: Find all lines in the selection
      const lineStart = val.lastIndexOf('\n', start - 1) + 1;
      let lineEnd = val.indexOf('\n', end);
      if (lineEnd === -1) lineEnd = val.length;

      const linesBlock = val.slice(lineStart, lineEnd);
      const lines = linesBlock.split('\n');

      // Helper regexes to strip any existing list or heading prefixes cleanly
      const listPrefixRegex = /^(\s*)(?:[-*+]|\d+[.)]|\[[ xXvVoO\u2713\u2714\u2611\u25A0\u25CF]\]|[-*+]\s+\[[ xXvVoO\u2713\u2714\u2611\u25A0\u25CF]\]|>+)\s+/;
      const headingPrefixRegex = /^(\s*)#{1,6}\s+/;

      let newLines: string[] = [];

      if (formatType === 'bullet') {
        // If all non-empty lines are already bullet items, toggle off
        const allAreBullets = lines
          .filter((l) => l.trim().length > 0)
          .every((l) => /^(\s*)[-*+]\s+/.test(l) && !/^(\s*)(?:[-*+]\s+)?\[[ xXvVoO\u2713\u2714\u2611\u25A0\u25CF]\]\s+/.test(l));
        newLines = lines.map((line) => {
          if (!line.trim() && lines.length > 1) return line;
          const indentMatch = line.match(/^(\s*)/);
          const indent = indentMatch ? indentMatch[1] : '';
          const cleanText = line.replace(listPrefixRegex, '').replace(headingPrefixRegex, '').trimStart();
          if (allAreBullets) {
            return `${indent}${cleanText}`;
          }
          return `${indent}- ${cleanText || '목록 항목'}`;
        });
      } else if (formatType === 'number') {
        // If all non-empty lines are already numbered items, toggle off
        const allAreNumbers = lines.filter((l) => l.trim().length > 0).every((l) => /^(\s*)\d+[.)]\s+/.test(l));
        let numCounter = 1;
        newLines = lines.map((line) => {
          if (!line.trim() && lines.length > 1) return line;
          const indentMatch = line.match(/^(\s*)/);
          const indent = indentMatch ? indentMatch[1] : '';
          const cleanText = line.replace(listPrefixRegex, '').replace(headingPrefixRegex, '').trimStart();
          if (allAreNumbers) {
            return `${indent}${cleanText}`;
          }
          const item = `${indent}${numCounter}. ${cleanText || '목록 항목'}`;
          numCounter++;
          return item;
        });
      } else if (formatType === 'task') {
        // Task list toggle: - [ ]
        const allAreTasks = lines
          .filter((l) => l.trim().length > 0)
          .every((l) => /^(\s*)(?:[-*+]\s+)?\[[ xXvVoO\u2713\u2714\u2611\u25A0\u25CF]\]\s+/.test(l));
        newLines = lines.map((line) => {
          if (!line.trim() && lines.length > 1) return line;
          const indentMatch = line.match(/^(\s*)/);
          const indent = indentMatch ? indentMatch[1] : '';
          const cleanText = line.replace(listPrefixRegex, '').replace(headingPrefixRegex, '').trimStart();
          if (allAreTasks) {
            return `${indent}${cleanText}`;
          }
          return `${indent}- [ ] ${cleanText || '할 일 항목'}`;
        });
      } else if (formatType === 'quote') {
        const allAreQuotes = lines.filter((l) => l.trim().length > 0).every((l) => /^(\s*)>\s?/.test(l));
        newLines = lines.map((line) => {
          if (!line.trim() && lines.length > 1) return line;
          if (allAreQuotes) {
            return line.replace(/^(\s*)>\s?/, '$1');
          }
          return `> ${line.replace(/^(\s*)>\s?/, '$1') || '인용문'}`;
        });
      } else if (formatType === 'h1' || formatType === 'h2' || formatType === 'h3') {
        const prefix = formatType === 'h1' ? '# ' : formatType === 'h2' ? '## ' : '### ';
        const defaultTitle = formatType === 'h1' ? '제목 1' : formatType === 'h2' ? '제목 2' : '제목 3';
        const targetPrefixRegex = new RegExp(`^(\\s*)${prefix.trim()}\\s+`);
        const allAreSameHeading = lines.filter((l) => l.trim().length > 0).every((l) => targetPrefixRegex.test(l));
        newLines = lines.map((line) => {
          if (!line.trim() && lines.length > 1) return line;
          const indentMatch = line.match(/^(\s*)/);
          const indent = indentMatch ? indentMatch[1] : '';
          const cleanText = line.replace(headingPrefixRegex, '').replace(listPrefixRegex, '').trimStart();
          if (allAreSameHeading) {
            return `${indent}${cleanText}`;
          }
          return `${indent}${prefix}${cleanText || defaultTitle}`;
        });
      }

      const newBlock = newLines.join('\n');
      const nextVal = val.slice(0, lineStart) + newBlock + val.slice(lineEnd);
      textarea.value = nextVal;
      textarea.focus();
      textarea.setSelectionRange(lineStart, lineStart + newBlock.length);
      handleEditorChange(nextVal);

      setTimeout(() => {
        if (editorRef.current) {
          editorRef.current.focus();
          editorRef.current.setSelectionRange(lineStart, lineStart + newBlock.length);
        }
      }, 20);
    },
    [editorContent, handleEditorChange, editorTab]
  );

  // Smart Word-Processor Grade Table Creator Handler
  const handleInsertTable = useCallback(
    (rows: number, cols: number) => {
      if ((editorTab === 'wysiwyg' || editorTab === 'vibe-canvas') && tiptapEditorRef.current) {
        tiptapEditorRef.current.insertTable(rows, cols);
        setShowTablePicker(false);
        showToast(translateMessage('m062', rows, cols));
        return;
      }

      const tableMd = generateEmptyTable(rows, cols);
      const textarea = editorRef.current;
      if (!textarea) {
        const nextVal = editorContent ? editorContent + '\n\n' + tableMd + '\n' : tableMd + '\n';
        handleEditorChange(nextVal);
        setShowTablePicker(false);
        return;
      }

      const val = editorContent;
      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;

      const textBefore = val.slice(0, start);
      const textAfter = val.slice(end);
      const prefix =
        textBefore.length > 0 && !textBefore.endsWith('\n\n')
          ? textBefore.endsWith('\n')
            ? '\n'
            : '\n\n'
          : '';
      const suffix = textAfter.length > 0 && !textAfter.startsWith('\n') ? '\n\n' : '\n';

      const nextVal = textBefore + prefix + tableMd + suffix + textAfter;
      handleEditorChange(nextVal);
      setShowTablePicker(false);

      showToast(translateMessage('m062', rows, cols));

      setTimeout(() => {
        if (editorRef.current) {
          editorRef.current.focus();
          const newCursor = (textBefore + prefix).length + 2;
          editorRef.current.setSelectionRange(newCursor, newCursor);
        }
      }, 30);
    },
    [editorContent, handleEditorChange, editorTab]
  );

  // Undo & Redo handlers for Unified Toolbar
  const handleUndo = useCallback(() => {
    if ((editorTab === 'wysiwyg' || editorTab === 'vibe-canvas') && tiptapEditorRef.current) {
      tiptapEditorRef.current.undo();
      return;
    }
    const textarea = editorRef.current;
    if (textarea) {
      textarea.focus();
      document.execCommand('undo');
    }
  }, [editorTab]);

  const handleRedo = useCallback(() => {
    if ((editorTab === 'wysiwyg' || editorTab === 'vibe-canvas') && tiptapEditorRef.current) {
      tiptapEditorRef.current.redo();
      return;
    }
    const textarea = editorRef.current;
    if (textarea) {
      textarea.focus();
      document.execCommand('redo');
    }
  }, [editorTab]);

  // Insert drawn memo directly into current editor document
  const handleInsertDrawingToEditor = useCallback(
    (dataUrl: string) => {
      const markdownImage = `\n\n![자유 형식 메모](${dataUrl})\n\n`;
      if ((editorTab === 'wysiwyg' || editorTab === 'vibe-canvas') && tiptapEditorRef.current) {
        tiptapEditorRef.current.insertFormattedMarkdown(markdownImage, '자유 형식 메모');
      } else {
        const textarea = editorRef.current;
        if (textarea) {
          const start = textarea.selectionStart ?? editorContent.length;
          const end = textarea.selectionEnd ?? editorContent.length;
          const nextVal = editorContent.slice(0, start) + markdownImage + editorContent.slice(end);
          handleEditorChange(nextVal);
        } else {
          handleEditorChange(editorContent ? editorContent + markdownImage : markdownImage);
        }
      }
    },
    [editorTab, editorContent, handleEditorChange]
  );

  // Insert snippet from Markdown Help Popover
  const handleInsertSnippet = useCallback(
    (snippet: string) => {
      const textarea = editorRef.current;
      if (!textarea) {
        handleEditorChange(editorContent ? editorContent + '\n' + snippet : snippet);
        showToast(translateMessage('m063'));
        return;
      }

      const val = editorContent;
      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      const nextVal = val.slice(0, start) + snippet + val.slice(end);
      textarea.value = nextVal;
      textarea.focus();
      const newCursor = start + snippet.length;
      textarea.setSelectionRange(newCursor, newCursor);
      handleEditorChange(nextVal);

      showToast(translateMessage('m063'));

      setTimeout(() => {
        if (editorRef.current) {
          editorRef.current.focus();
          editorRef.current.setSelectionRange(newCursor, newCursor);
        }
      }, 20);
    },
    [editorContent, handleEditorChange]
  );

  // Copy Markdown Content to Clipboard
  const handleCopyToClipboard = async () => {
    if (!editorContent.trim()) {
      showToast(translateMessage('m064'), 'warn');
      return;
    }

    try {
      await navigator.clipboard.writeText(editorContent);
      showToast(translateMessage('m065'));
    } catch (err) {
      const textArea = document.createElement('textarea');
      textArea.value = editorContent;
      document.body.appendChild(textArea);
      textArea.select();
      document.execCommand('copy');
      document.body.removeChild(textArea);
      showToast(translateMessage('m065'));
    }
  };

  // Format Document: Clean up markdown indentation, line breaks, list formatting, tables, and spacing
  const formatMarkdownDocument = (content: string): string => {
    if (!content) return '';

    // Calculate visual width for string (handling full-width CJK/Korean chars as width 2)
    const getVisualWidth = (str: string): number => {
      let width = 0;
      for (let k = 0; k < str.length; k++) {
        const code = str.charCodeAt(k);
        if (code > 0x7f) {
          width += 2;
        } else {
          width += 1;
        }
      }
      return width;
    };

    // Pad string visually to target width
    const padString = (str: string, targetWidth: number, align: 'left' | 'center' | 'right' = 'left'): string => {
      const currentWidth = getVisualWidth(str);
      if (currentWidth >= targetWidth) return str;
      const missing = targetWidth - currentWidth;
      if (align === 'center') {
        const leftPad = Math.floor(missing / 2);
        const rightPad = missing - leftPad;
        return ' '.repeat(leftPad) + str + ' '.repeat(rightPad);
      } else if (align === 'right') {
        return ' '.repeat(missing) + str;
      } else {
        return str + ' '.repeat(missing);
      }
    };

    const lines = content.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
    const formattedLines: string[] = [];
    let inCodeBlock = false;
    let codeFence = '';

    for (let i = 0; i < lines.length; i++) {
      const rawLine = lines[i];
      const trimmed = rawLine.trim();

      // Check for code block fence (``` or ~~~)
      if (trimmed.startsWith('```') || trimmed.startsWith('~~~')) {
        if (!inCodeBlock) {
          inCodeBlock = true;
          codeFence = trimmed.slice(0, 3);
          // Ensure a blank line before opening code block if previous line has content
          if (
            formattedLines.length > 0 &&
            formattedLines[formattedLines.length - 1].trim() !== ''
          ) {
            formattedLines.push('');
          }
          formattedLines.push(rawLine.trimEnd());
        } else {
          // Closing code block
          if (trimmed.startsWith(codeFence)) {
            inCodeBlock = false;
            codeFence = '';
            formattedLines.push(rawLine.trimEnd());
            // Ensure a blank line after closing code block if there's following non-empty content
            if (i < lines.length - 1 && lines[i + 1].trim() !== '') {
              formattedLines.push('');
            }
          } else {
            // Inside code block with nested ``` - preserve
            formattedLines.push(rawLine);
          }
        }
        continue;
      }

      // If inside code block, keep exact line untouched
      if (inCodeBlock) {
        formattedLines.push(rawLine);
        continue;
      }

      // Blank line handling: avoid more than 1 consecutive blank line
      if (trimmed === '') {
        if (
          formattedLines.length === 0 ||
          formattedLines[formattedLines.length - 1].trim() === ''
        ) {
          continue;
        }
        formattedLines.push('');
        continue;
      }

      const line = rawLine.trimEnd();

      // Heading formatting: ensure space after # and proper preceding blank line
      const headingMatch = line.match(/^(#{1,6})\s*(.*)$/);
      if (headingMatch && !line.startsWith('#!')) {
        const hashes = headingMatch[1];
        const title = headingMatch[2].trim();

        // Ensure single blank line before heading if not at the start
        if (
          formattedLines.length > 0 &&
          formattedLines[formattedLines.length - 1].trim() !== ''
        ) {
          formattedLines.push('');
        }
        formattedLines.push(`${hashes} ${title}`);
        continue;
      }

      // Horizontal Rule: ---, ***, ___
      if (/^(\*{3,}|-{3,}|_{3,})$/.test(trimmed)) {
        if (
          formattedLines.length > 0 &&
          formattedLines[formattedLines.length - 1].trim() !== ''
        ) {
          formattedLines.push('');
        }
        formattedLines.push('---');
        continue;
      }

      // Blockquote formatting: > Text
      const quoteMatch = line.match(/^(\s*)(>+)\s*(.*)$/);
      if (quoteMatch) {
        const indent = quoteMatch[1];
        const quotes = quoteMatch[2];
        const text = quoteMatch[3].trim();
        formattedLines.push(`${indent}${quotes} ${text}`.trimEnd());
        continue;
      }

      // List item formatting (ordered, unordered, task list)
      // Unordered list: - item, * item, + item
      const unorderMatch = line.match(/^(\s*)([-*+])\s+(\[[\sxX]\]\s+)?(.*)$/);
      if (unorderMatch) {
        const indent = unorderMatch[1];
        const taskBox = unorderMatch[3] ? (unorderMatch[3].toLowerCase().includes('x') ? '[x] ' : '[ ] ') : '';
        const text = unorderMatch[4].trim();
        formattedLines.push(`${indent}- ${taskBox}${text}`);
        continue;
      }

      // Ordered list: 1. item, 1) item
      const orderMatch = line.match(/^(\s*)(\d+)[.)]\s+(.*)$/);
      if (orderMatch) {
        const indent = orderMatch[1];
        const num = orderMatch[2];
        const text = orderMatch[3].trim();
        formattedLines.push(`${indent}${num}. ${text}`);
        continue;
      }

      // Contiguous Table Rows Processing: | cell | cell |
      if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
        const tableLines: string[] = [];
        let j = i;
        while (
          j < lines.length &&
          lines[j].trim().startsWith('|') &&
          lines[j].trim().endsWith('|')
        ) {
          tableLines.push(lines[j].trim());
          j++;
        }
        i = j - 1; // Advance main loop index

        // Ensure a blank line before table if previous line has content
        if (
          formattedLines.length > 0 &&
          formattedLines[formattedLines.length - 1].trim() !== ''
        ) {
          formattedLines.push('');
        }

        // Parse cells into matrix
        const tableRows: string[][] = tableLines.map((tl) =>
          tl
            .split('|')
            .slice(1, -1)
            .map((cell) => cell.trim())
        );

        if (tableRows.length > 0) {
          const isRow1Divider = tableLines.length > 1 && /^\|[-:\s|]+\|$/.test(tableLines[1]);
          const maxCols = Math.max(...tableRows.map((r) => r.length));

          // Extract column alignments from divider row
          const alignments: ('left' | 'center' | 'right')[] = [];
          if (isRow1Divider) {
            for (let c = 0; c < maxCols; c++) {
              const divCell = tableRows[1][c] || '';
              if (divCell.startsWith(':') && divCell.endsWith(':')) {
                alignments.push('center');
              } else if (divCell.endsWith(':')) {
                alignments.push('right');
              } else {
                alignments.push('left');
              }
            }
          }

          // Process consecutive duplicate cells in data rows
          const dataStartIdx = isRow1Divider ? 2 : 1;
          const prevValues: string[] = [];

          for (let r = dataStartIdx; r < tableRows.length; r++) {
            for (let c = 0; c < maxCols; c++) {
              const cellVal = tableRows[r][c] || '';
              const prevVal = prevValues[c];

              // Replace consecutive duplicate column values with ditto guide symbol '"'
              if (
                cellVal !== '' &&
                prevVal !== undefined &&
                cellVal === prevVal &&
                cellVal !== '"' &&
                cellVal !== '^' &&
                cellVal !== '〃'
              ) {
                tableRows[r][c] = '"';
              } else {
                if (cellVal !== '"' && cellVal !== '^' && cellVal !== '〃') {
                  prevValues[c] = cellVal;
                }
              }
            }
          }

          // Calculate max visual width for each column
          const colWidths: number[] = [];
          for (let c = 0; c < maxCols; c++) {
            let maxW = 3;
            for (let r = 0; r < tableRows.length; r++) {
              if (isRow1Divider && r === 1) continue;
              const cellVal = tableRows[r][c] || '';
              maxW = Math.max(maxW, getVisualWidth(cellVal));
            }
            colWidths.push(maxW);
          }

          // Format rows with aligned padding
          for (let r = 0; r < tableRows.length; r++) {
            if (isRow1Divider && r === 1) {
              const divCells = colWidths.map((w, c) => {
                const align = alignments[c] || 'left';
                if (align === 'center') return `:${'-'.repeat(Math.max(1, w - 2))}:`;
                if (align === 'right') return `${'-'.repeat(Math.max(1, w - 1))}:`;
                return `:${'-'.repeat(Math.max(1, w - 1))}`;
              });
              formattedLines.push(`| ${divCells.join(' | ')} |`);
            } else {
              const formattedCells = [];
              for (let c = 0; c < maxCols; c++) {
                const cellVal = tableRows[r][c] || '';
                const align = (r === 0 ? 'left' : alignments[c]) || 'left';
                formattedCells.push(padString(cellVal, colWidths[c], align));
              }
              formattedLines.push(`| ${formattedCells.join(' | ')} |`);
            }
          }
        }
        continue;
      }

      // Regular line / paragraph text
      formattedLines.push(line);
    }

    // Clean leading and trailing blank lines and ensure ends with newline
    while (formattedLines.length > 0 && formattedLines[0].trim() === '') {
      formattedLines.shift();
    }
    while (
      formattedLines.length > 0 &&
      formattedLines[formattedLines.length - 1].trim() === ''
    ) {
      formattedLines.pop();
    }

    return formattedLines.join('\n') + '\n';
  };

  // Format Document Action Handler
  const handleFormatDocument = useCallback(() => {
    if (!editorContent.trim()) {
      showToast(translateMessage('m066'), 'warn');
      return;
    }
    const formatted = formatMarkdownDocument(editorContent);
    if (formatted.trim() === editorContent.trim()) {
      showToast(translateMessage('m067'));
      return;
    }
    handleEditorChange(formatted);
    showToast(translateMessage('m068'));
  }, [editorContent, handleEditorChange]);

  // AI Clean Document Action Handler
  const handleAiCleanDocument = useCallback(() => {
    if (!editorContent.trim()) {
      showToast(translateMessage('m066'), 'warn');
      return;
    }
    setIsAiCleaning(true);
    showToast(translateMessage('m069'), 'info');

    setTimeout(() => {
      let cleaned = editorContent;
      // 1. Remove AI response collection headers/footers
      cleaned = cleaned.replace(/---\s*>\s*\u{1F4CC}\s*\[AI 응답 수집 - .*?\]\n+/gu, '');
      // 2. Remove common chatbot greetings/preambles at start of content
      cleaned = cleaned.replace(/^(안녕하세요[^\n]*|질의하신[^\n]*|다음은[^\n]*분석[^\n]*입니다:?|네,[^\n]*요청하신[^\n]*입니다:?)\n+/gm, '');
      // 3. Remove redundant artificial greeting blocks
      cleaned = cleaned.replace(/# \[Gemini.*?\] .*? 분석 및 답변\n+질의하신 .*? 기술 분석 및 솔루션 제안입니다\.\n+## 핵심 요약\n+.*?(?=\n##|\n#|$)/gs, '');
      cleaned = cleaned.replace(/# \[.*?\] .*?\n+## 개요\n+/g, '## 개요\n');
      cleaned = cleaned.replace(/# AI Podium 스타일 AI 지식 비서에 오신 것을 환영합니다\n+## 개요\n+.*?\n+## 주요 기능\n+.*?(?=\n##|\n#|$)/gs, '');
      // 4. Normalize headings: ensure a single space after # hashes (#Heading -> # Heading)
      cleaned = cleaned.replace(/^(#{1,6})([^#\s])/gm, '$1 $2');
      // 5. Normalize checkboxes (-[] or * [] -> - [ ])
      cleaned = cleaned.replace(/^(\s*)[-*]\s*\[([ xX])\]/gm, '$1- [$2]');
      // 6. Trim trailing whitespace from each line
      cleaned = cleaned.replace(/[ \t]+$/gm, '');
      // 7. Collapse excessive blank lines (3 or more -> 2)
      cleaned = cleaned.replace(/\n{3,}/g, '\n\n').trim();

      if (cleaned !== editorContent) {
        handleEditorChange(cleaned);
        showToast(translateMessage('m070'));
      } else {
        showToast(translateMessage('m071'));
      }
      setIsAiCleaning(false);
    }, 600);
  }, [editorContent, handleEditorChange]);



  // Real-time optimized Table of Contents (TOC) Heading List
  const tocItems = useMemo(() => {
    return parseTocItems(editorContent);
  }, [editorContent]);

  // Backward-compatible helper for legacy references
  const getTocItems = useCallback((content: string) => {
    return parseTocItems(content);
  }, []);

  // Real-time Scroll Synchronization: Detect active heading in view as editor scrolls
  useEffect(() => {
    if (!isTocOpen || tocItems.length === 0) return;

    let rafId: number | null = null;

    const syncActiveHeading = (target: HTMLElement | Window | Document) => {
      // 1. Markdown / Split Mode Textarea
      const textarea = document.getElementById('markdown-editor') as HTMLTextAreaElement | null;
      if (textarea && (target === textarea || (target as HTMLElement).contains?.(textarea))) {
        const totalLines = editorContent.split('\n').length || 1;
        const maxScroll = textarea.scrollHeight - textarea.clientHeight;
        const scrollRatio = maxScroll > 0 ? textarea.scrollTop / maxScroll : 0;
        const approxLine = Math.floor(scrollRatio * totalLines);

        let activeIdx = 0;
        for (let i = 0; i < tocItems.length; i++) {
          if (tocItems[i].lineIndex <= approxLine) {
            activeIdx = i;
          } else {
            break;
          }
        }
        setActiveTocIndex(activeIdx);
        return;
      }

      // 2. WYSIWYG (.tiptap-prosemirror-body) or Preview (#markdown-preview, #markdown-preview-split)
      const container =
        document.querySelector('.tiptap-prosemirror-body') ||
        document.querySelector('.ProseMirror') ||
        document.getElementById('markdown-preview') ||
        document.getElementById('markdown-preview-split');

      if (container) {
        const headings = Array.from(
          container.querySelectorAll<HTMLElement>('h1, h2, h3, h4, h5, h6')
        );
        if (headings.length > 0) {
          const containerRect = container.getBoundingClientRect();
          let activeIdx = 0;
          for (let i = 0; i < headings.length; i++) {
            const rect = headings[i].getBoundingClientRect();
            // Relative distance from top of editor container
            if (rect.top - containerRect.top <= 100) {
              activeIdx = i;
            } else {
              break;
            }
          }
          if (activeIdx < tocItems.length) {
            setActiveTocIndex(activeIdx);
          }
        }
      }
    };

    const handleScrollSync = (event: Event) => {
      const target = event.target as HTMLElement;
      if (!target) return;

      // Ignore scroll events originating from within the TOC drawer itself
      if (target.closest?.('#table-of-contents-drawer')) return;

      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        syncActiveHeading(target);
      });
    };

    // Perform an initial sync check when TOC opens
    syncActiveHeading(window);

    window.addEventListener('scroll', handleScrollSync, { capture: true, passive: true });
    return () => {
      window.removeEventListener('scroll', handleScrollSync, { capture: true });
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [isTocOpen, tocItems, editorContent]);

  // Keep active TOC item visible inside the TOC drawer
  useEffect(() => {
    if (isTocOpen && tocItemRefs.current[activeTocIndex]) {
      tocItemRefs.current[activeTocIndex]?.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest'
      });
    }
  }, [activeTocIndex, isTocOpen]);

  // Jump to TOC item in editor with multi-mode support (Markdown textarea, WYSIWYG, Preview)
  const jumpToTocItem = (itemOrOffset: TocItem | number, lineIndex?: number) => {
    let item: TocItem | undefined;
    let idx = 0;

    if (typeof itemOrOffset === 'object' && 'charOffset' in itemOrOffset) {
      item = itemOrOffset;
      idx = tocItems.findIndex((t) => t.id === item!.id);
      if (idx === -1) idx = 0;
    } else {
      const offset = itemOrOffset;
      item = tocItems.find((t) => t.charOffset === offset) || tocItems[0];
      idx = tocItems.findIndex((t) => t.charOffset === offset);
      if (idx === -1) idx = 0;
    }

    if (!item) return;

    setActiveTocIndex(idx);

    // 1. Textarea Navigation (Markdown / Split modes)
    const textarea = (editorRef.current || document.getElementById('markdown-editor')) as HTMLTextAreaElement | null;
    if (textarea) {
      textarea.focus();
      textarea.setSelectionRange(item.charOffset, item.charOffset);
      const totalLines = editorContent.split('\n').length || 1;
      const maxScroll = textarea.scrollHeight - textarea.clientHeight;
      const targetScroll = maxScroll > 0 ? (item.lineIndex / totalLines) * maxScroll : 0;
      textarea.scrollTo({ top: Math.max(0, targetScroll), behavior: 'smooth' });
    }

    // 2. DOM Headings Navigation (WYSIWYG / Preview modes)
    const container =
      document.querySelector('.tiptap-prosemirror-body') ||
      document.querySelector('.ProseMirror') ||
      document.getElementById('markdown-preview') ||
      document.getElementById('markdown-preview-split');

    if (container) {
      const headings = Array.from(container.querySelectorAll<HTMLElement>('h1, h2, h3, h4, h5, h6'));
      const targetHeading = headings[idx] || headings.find((h) => h.textContent?.trim().includes(item!.text));
      if (targetHeading) {
        targetHeading.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }

    showToast(translateMessage('m072', item.text), 'info');
  };

  // Provider change handler
  const handleProviderSelect = (p: 'cloud' | 'local-pc' | 'local-server') => {
    setProvider(p);
    setIsVerified(false);
    if (p === 'local-pc' || p === 'local-server') {
      triggerFetchOllamaTags();
    }
  };

  // Emergency Data Purge (Wipe All Data)
  const handleWipeAllData = () => {
    try {
      localStorage.clear();
      sessionStorage.clear();
      clearDb().catch(console.warn);

      // Reset all state to factory defaults
      setPreferences(DEFAULT_PREFERENCES);
      setCloudApiKey('');
      setLocalEndpointAddress('http://localhost:11434');
      setGithubConfig(null);
      setWorkspaceRootType('local');
      setProjectEvents([]);
      setRecentAiChanges(null);
      setHasUnreadAiChanges(false);

      const defaultSession: ChatSession = {
        id: 'session-1',
        title: '프로젝트 개요 (Project Notes)',
        createdAt: '방금 전',
        fileName: 'project_notes.md',
        editorTab: 'wysiwyg',
        editorContent: '# AI Podium Vibe Coding Workspace\n\n새로운 프로젝트를 시작하세요.\n- 좌측 패널: 프로젝트 세션 및 파일 탐색기\n- 중앙 패널: Single Source of Truth (SSOT) 마크다운 에디터\n- 우측 패널: AI 어시스턴트 & Vibe Multi-Engine\n',
        messages: [
          {
            id: 'welcome-msg-reset',
            sender: 'ai',
            text: '모든 로컬 저장소 및 캐시 데이터가 안전하게 파기되었습니다. 깨끗한 상태에서 작업을 다시 시작할 수 있습니다.',
            timestamp: new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })
          }
        ]
      };
      setSessions([defaultSession]);
      setActiveSessionId('session-1');
      setTrashSessions([]);

      const initialDoc = '# AI Podium Vibe Coding Workspace\n\n새로운 프로젝트를 시작하세요.\n- 좌측 패널: 프로젝트 세션 및 파일 탐색기\n- 중앙 패널: Single Source of Truth (SSOT) 마크다운 에디터\n- 우측 패널: AI 어시스턴트 & Vibe Multi-Engine\n';
      setFiles({ 'project_notes.md': initialDoc });
      setFileFolders({ 'project_notes.md': '프로젝트 개요 (Project Notes)' });
      setCurrentActiveFile('project_notes.md');
      setFileName('project_notes.md');
      setEditorContent(initialDoc);

      showToast(translateMessage('m073'), 'success');
      setIsPreferencesModalOpen(false);
    } catch (e) {
      console.error('Wipe error:', e);
      window.location.reload();
    }
  };

  // Verify connection (Real API and Local Host verification with multi-vendor BYOK support)
  const handleVerify = async (vendor?: string, keyOrEp?: string) => {
    setIsVerifying(true);
    try {
      const isLocal = vendor === 'local' || (!vendor && provider !== 'cloud');
      if (!isLocal) {
        const activeVendor = (vendor && vendor !== 'local') ? vendor : (getVendorForModel(selectedModel) || 'gemini');
        const rawKey = (typeof keyOrEp === 'string' && keyOrEp.trim())
          ? keyOrEp
          : (apiKeys[activeVendor] || (activeVendor === 'gemini' ? cloudApiKey : ''));
        const activeKey = (rawKey || '').trim();

        if (activeVendor === 'gemini') {
          if (!activeKey) {
            setIsVerified(false);
            showToast(translateMessage('m074'), 'warn');
            return;
          }

          const diag = await verifyGeminiApiKeyDetailed(activeKey);
          if (diag.valid) {
            setIsVerified(true);
            showToast(translateMessage('m075'), 'success');

            // Dynamically fetch and register provider active models
            try {
              const models = await fetchProviderActiveModels(activeVendor, activeKey);
              if (models && models.length > 0) {
                const simplified = models.map((m) => ({
                  id: m.id,
                  name: m.name,
                  desc: m.desc,
                  tier: m.tier,
                }));
                setDynamicProviderModels((prev) => ({
                  ...prev,
                  [activeVendor]: simplified
                }));
              }
            } catch (err) {
              console.warn('동적 모델 목록 갱신 실패:', err);
            }
            return;
          } else {
            setIsVerified(false);
            const errDetail = diag.errorMessage || (diag.statusCode ? `HTTP ${diag.statusCode}` : translateMessage('mAuthError'));
            console.error(`Gemini verification error: ${errDetail}`);
            showToast(translateMessage('m076', errDetail), 'error');
            return;
          }
        }

        const res = await fetch('/api/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            apiKey: activeKey || undefined,
            vendor: activeVendor
          })
        });
        const data = await res.json();
        if (res.ok && data.valid) {
          setIsVerified(true);
          const vendorLabel = activeVendor.toUpperCase();
          showToast(translateMessage('m077', vendorLabel, data.model || activeVendor), 'success');

          // Dynamically fetch and register provider active models
          try {
            const models = await fetchProviderActiveModels(activeVendor, activeKey);
            if (models && models.length > 0) {
              const simplified = models.map((m) => ({ id: m.id, name: m.name }));
              setDynamicProviderModels((prev) => ({
                ...prev,
                [activeVendor]: simplified
              }));
            }
          } catch (err) {
            console.warn('동적 모델 목록 갱신 실패:', err);
          }
        } else {
          setIsVerified(false);
          showToast(translateMessage('m076', data.error || translateMessage('mHttpAuthError', res.status)), 'error');
        }
      } else {
        const cleanEndpoint = ((typeof keyOrEp === 'string' && keyOrEp.trim()) ? keyOrEp : (localEndpointAddress || 'http://localhost:11434')).trim().replace(/\/+$/, '');
        const tags = await fetchOllamaTags(cleanEndpoint);
        if (tags && tags.length > 0) {
          const formatted = tags.map((t) => ({
            id: t.id,
            name: t.name
          }));
          setDiscoveredLocalModels(formatted);
          try {
            localStorage.setItem('aipodium_discovered_models', JSON.stringify(formatted));
          } catch {}
          setIsVerified(true);
          showToast(translateMessage('m078', tags.length), 'success');
        } else {
          setIsVerified(false);
          showToast(translateMessage('m079'), 'error');
        }
      }
    } catch (err: any) {
      setIsVerified(false);
      const isAbort = err?.name === 'AbortError';
      const isCors = err?.message?.includes('Failed to fetch') || err?.name === 'TypeError';
      const msg = isAbort
        ? translateMessage('mOllamaTimeout')
        : isCors
        ? translateMessage('mOllamaCors')
        : (err?.message || translateMessage('mNetworkFailed'));
      showToast(translateMessage('m080', msg), 'error');
    } finally {
      setIsVerifying(false);
    }
  };

  // Switch to another project and link its editor content
  const handleSelectSession = (sessionId: string) => {
    if (sessionId === activeSessionId) return;

    // Ephemeral in-memory zeroing of decrypted API keys upon project switch
    clearAiDecryptedKeyMemory();
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('aipodium:project_switch'));
    }

    checkUnsavedChanges(() => {

    // Save only the tab/filename state to session, do NOT auto-save editorContent to preserve manual save architecture.
    setSessions((prev) =>
      prev.map((s) =>
        s.id === activeSessionId
          ? {
              ...s,
              fileName: fileName,
              editorTab: editorTab
            }
          : s
      )
    );

    const targetSession = sessions.find((s) => s.id === sessionId);
    if (!targetSession) return;

    setActiveSessionId(sessionId);

    const newFileName = targetSession.fileName && targetSession.fileName !== 'tech_notes.md' ? targetSession.fileName : 'Untitled-1';
    // Load from canonical 'files' SSOT if it exists, otherwise fallback to session cache or default
    const newContent = files[newFileName] !== undefined
      ? files[newFileName]
      : (targetSession.editorContent !== undefined ? targetSession.editorContent : '');
    const newTab = targetSession.editorTab || 'wysiwyg';

    setEditorContent(newContent);
    setFileName(newFileName);
    setCurrentActiveFile(newFileName);
    setEditorTab(newTab);
    
    // Auto-populate files dictionary with initial content if not present, unless it's an untitled draft
    const isUntitled =
      newFileName.startsWith('Untitled-') ||
      untitledDocs[newFileName] !== undefined ||
      /^새 프로젝트(\s*\d*)?\.md$/i.test(newFileName) ||
      newFileName === '새 문서.md';

    if (isUntitled) {
      setUntitledDocs((prev) => ({
        ...prev,
        [newFileName]: newContent
      }));
    } else {
      if (files[newFileName] === undefined) {
        setFiles((prev) => ({
          ...prev,
          [newFileName]: newContent
        }));
      }
      setFileFolders((prev) => {
        if (prev[newFileName] === targetSession.title) return prev;
        return {
          ...prev,
          [newFileName]: targetSession.title
        };
      });
    }

    showToast(translateMessage('m081', targetSession.title));

    // If sliding panel is unpinned, automatically tuck away when selecting a project
    if (!isChatHistoryPinned) {
      setIsChatHistoryOpen(false);
    }
    });
  };

  // Create New Session (Project) with Synchronized Folder Generation
  const handleCreateNewSession = (customTitle?: string) => {
    checkUnsavedChanges(() => {

    // Save only the tab/filename state to session, do NOT auto-save editorContent
    setSessions((prev) =>
      prev.map((s) =>
        s.id === activeSessionId
          ? {
              ...s,
              fileName: fileName,
              editorTab: editorTab
            }
          : s
      )
    );

    const defaultTitle = `새 프로젝트 ${sessions.length + 1}`;
    const projectTitle = customTitle ? customTitle.trim() : defaultTitle;
    const newSessionId = `session-${Date.now()}`;

    // Generate an in-memory untitled document tab so user can assign their own filename upon first save
    let num = untitledCounterRef.current;
    let newDocTabName = `Untitled-${num}`;
    while (untitledDocs[newDocTabName] !== undefined || files[newDocTabName] !== undefined) {
      num++;
      newDocTabName = `Untitled-${num}`;
    }
    untitledCounterRef.current = num + 1;

    const initialContent = '';

    const newSession: ChatSession = {
      id: newSessionId,
      title: projectTitle,
      createdAt: '방금 전',
      fileName: newDocTabName,
      editorContent: initialContent,
      editorTab: 'wysiwyg',
      messages: []
    };

    setSessions((prev) => [newSession, ...prev]);
    setActiveSessionId(newSessionId);
    setFileName(newDocTabName);
    setCurrentActiveFile(newDocTabName);
    setEditorContent(initialContent);
    setEditorTab('wysiwyg');

    // Keep draft in-memory in untitledDocs until user explicitly saves
    setUntitledDocs((prev) => ({
      ...prev,
      [newDocTabName]: initialContent
    }));

    setOpenTabs((prev) => (prev.includes(newDocTabName) ? prev : [...prev, newDocTabName]));

    // Synchronize Folder Window: create/open folder named exact same as project title
    setOpenFolders((prev) => ({
      ...prev,
      [projectTitle]: true
    }));
    showToast(translateMessage('m082', projectTitle));
  });
  };

  // Synchronized Project Rename Across All Windows (Decoupled from file names)
  const handleRenameProject = (sessionId: string, newTitle: string) => {
    if (!newTitle || !newTitle.trim()) return;
    const trimmedTitle = newTitle.trim();
    const targetSession = sessions.find((s) => s.id === sessionId);
    if (!targetSession) return;

    const oldTitle = targetSession.title;
    if (oldTitle === trimmedTitle) return;

    // 1. Update Project Session Title (Preserve file names inside the project)
    setSessions((prev) =>
      prev.map((s) => {
        if (s.id !== sessionId) return s;
        let updatedFileName = s.fileName;
        if (updatedFileName && updatedFileName.startsWith(`${oldTitle}/`)) {
          updatedFileName = `${trimmedTitle}/${updatedFileName.slice(oldTitle.length + 1)}`;
        }
        return {
          ...s,
          title: trimmedTitle,
          fileName: updatedFileName,
        };
      })
    );

    // 2. Synchronize File Contents Store (Only update path prefixes if any files used oldTitle/ prefix)
    setFiles((prev) => {
      let hasChanges = false;
      const updated: Record<string, string> = {};
      for (const [k, v] of Object.entries(prev)) {
        if (k.startsWith(`${oldTitle}/`)) {
          hasChanges = true;
          const rest = k.slice(oldTitle.length + 1);
          updated[`${trimmedTitle}/${rest}`] = v;
        } else {
          updated[k] = v;
        }
      }
      return hasChanges ? updated : prev;
    });

    // 3. Synchronize Folder Mapping: All files belonging to oldTitle now belong to trimmedTitle
    // The files inside KEEP THEIR OWN NAMES and are not renamed to the folder name!
    setFileFolders((prev) => {
      const updated: Record<string, string> = {};
      for (const [k, v] of Object.entries(prev)) {
        const newKey = k.startsWith(`${oldTitle}/`)
          ? `${trimmedTitle}/${k.slice(oldTitle.length + 1)}`
          : k;
        const newVal = v === oldTitle ? trimmedTitle : v;
        updated[newKey] = newVal;
      }
      return updated;
    });

    // 4. Update Folder Open State Mapping
    setOpenFolders((prev) => {
      const updated = { ...prev };
      if (updated[oldTitle] !== undefined) {
        updated[trimmedTitle] = updated[oldTitle];
        delete updated[oldTitle];
      } else {
        updated[trimmedTitle] = true;
      }
      for (const [k, v] of Object.entries(prev)) {
        if (k.startsWith(`${oldTitle}/`)) {
          const rest = k.slice(oldTitle.length + 1);
          updated[`${trimmedTitle}/${rest}`] = v;
          delete updated[k];
        }
      }
      return updated;
    });

    // 5. Update Active Session State if Active (Only if path had oldTitle/ prefix)
    if (activeSessionId === sessionId) {
      if (currentActiveFile.startsWith(`${oldTitle}/`)) {
        const updatedPath = `${trimmedTitle}/${currentActiveFile.slice(oldTitle.length + 1)}`;
        setFileName(updatedPath);
        setCurrentActiveFile(updatedPath);
      }
    }

    // 6. Update openTabs if any had oldTitle/ prefix
    setOpenTabs((prev) =>
      prev.map((tab) =>
        tab.startsWith(`${oldTitle}/`)
          ? `${trimmedTitle}/${tab.slice(oldTitle.length + 1)}`
          : tab
      )
    );

    showToast(translateMessage('m083', trimmedTitle));
  };

  // Request Delete Session (Shows Warning Modal)
  const requestDeleteSession = (sessionId: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const targetSession = sessions.find((s) => s.id === sessionId);
    if (!targetSession) return;

    if (sessions.length <= 1) {
      showToast(translateMessage('m084'), 'warn');
      return;
    }

    setDeleteConfirmSession(targetSession);
  };

  // Execute Confirmed Delete Session (Moves to Trash)
  const executeDeleteSession = () => {
    if (!deleteConfirmSession) return;

    const targetId = deleteConfirmSession.id;
    const targetTitle = deleteConfirmSession.title;

    const trashedSession: ChatSession = {
      ...deleteConfirmSession,
      deletedAt: new Date().toLocaleString('ko-KR')
    };

    setTrashSessions((prev) => [trashedSession, ...prev]);

    const remaining = sessions.filter((s) => s.id !== targetId);
    setSessions(remaining);

    if (activeSessionId === targetId && remaining.length > 0) {
      const nextSession = remaining[0];
      setActiveSessionId(nextSession.id);
      const nextContent = nextSession.editorContent !== undefined
        ? nextSession.editorContent
        : `# ${nextSession.title}\n\n프로젝트 노트`;
      const nextFileName = nextSession.fileName || `${nextSession.title}.md`;
      setEditorContent(nextContent);
      setFileName(nextFileName);
      setCurrentActiveFile(nextFileName);
      setEditorTab(nextSession.editorTab || 'wysiwyg');
    }

    setDeleteConfirmSession(null);
    showToast(translateMessage('m085', targetTitle));
  };

  // Restore Session from Trash
  const handleRestoreSession = (trashId: string) => {
    const target = trashSessions.find((s) => s.id === trashId);
    if (!target) return;

    setTrashSessions((prev) => prev.filter((s) => s.id !== trashId));
    setSessions((prev) => [target, ...prev]);

    const memoFileName = target.fileName || `${target.title}.md`;
    const memoContent = target.editorContent || `# ${target.title}\n\n복구된 프로젝트 노트`;

    setFiles((prev) => ({
      ...prev,
      [memoFileName]: memoContent
    }));

    setFileFolders((prev) => ({
      ...prev,
      [memoFileName]: target.title
    }));

    setOpenFolders((prev) => ({
      ...prev,
      [target.title]: true
    }));

    setActiveSessionId(target.id);
    setFileName(memoFileName);
    setCurrentActiveFile(memoFileName);
    setEditorContent(memoContent);

    showToast(translateMessage('m086', target.title));
  };

  // Permanently Delete Session from Trash
  const handlePermanentDeleteSession = (trashId: string) => {
    const target = trashSessions.find((s) => s.id === trashId);
    if (!target) return;
    setTrashSessions((prev) => prev.filter((s) => s.id !== trashId));
    showToast(translateMessage('m087', target.title));
  };

  // Empty Entire Trash
  const handleEmptyTrash = () => {
    if (trashSessions.length === 0) return;
    if (confirm(translateMessage('mConfirmEmptyTrash'))) {
      setTrashSessions([]);
      showToast(translateMessage('m088'));
    }
  };

  // Clear Active Session Messages
  const handleClearChat = () => {
    setSessions((prev) =>
      prev.map((s) => (s.id === activeSessionId ? { ...s, messages: [] } : s))
    );
    showToast(translateMessage('m089'));
  };

  // Export Chat Session (JSON or Text/Markdown)
  const handleExportChatSession = (format: 'json' | 'txt', targetSessionId?: string) => {
    const targetSession = sessions.find((s) => s.id === (targetSessionId || activeSessionId)) || activeSession;
    if (!targetSession || targetSession.messages.length === 0) {
      showToast('No chat history to export.', 'warn');
      return;
    }

    const safeTitle = targetSession.title.replace(/[^a-zA-Z0-9_-]/g, '_');
    let blob: Blob;
    let extension: string = format;

    if (format === 'json') {
      const jsonContent = JSON.stringify(targetSession, null, 2);
      blob = new Blob([jsonContent], { type: 'application/json' });
    } else {
      let textContent = `# ${targetSession.title}\n`;
      textContent += `Created: ${targetSession.createdAt}\n`;
      textContent += `Total Messages: ${targetSession.messages.length}\n`;
      textContent += `========================================\n\n`;

      targetSession.messages.forEach((msg) => {
        const senderLabel = msg.sender === 'user' ? 'User' : `AI (${msg.model || 'Assistant'})`;
        textContent += `### [${senderLabel}] - ${msg.timestamp}\n\n${msg.text}\n\n`;
        if (msg.attachments && msg.attachments.length > 0) {
          textContent += `Attachments: ${msg.attachments.map((a) => a.name).join(', ')}\n\n`;
        }
        textContent += `---\n\n`;
      });

      blob = new Blob([textContent], { type: 'text/markdown;charset=utf-8' });
      extension = 'md';
    }

    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${safeTitle}_project_export.${extension}`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    showToast(`Exported ${extension.toUpperCase()} file successfully!`);
  };


  
  // SSOT Document Generation: Creates or scaffolds the SSOT markdown file directly in the workspace
  const handleGenerateSSOTDocument = async (config: SSOTGeneratorConfig) => {
    const targetFname = config.docTitle.endsWith('.md') ? config.docTitle : `${config.docTitle}.md`;
    const targetFolder = config.selectedFolder;
    const timeStr = new Date().toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' });

    // Gather text from selected source files or fallback to sourceContent / editorContent & chatContext
    let sourceTextsCombined = '';
    if (config.selectedFiles && config.selectedFiles.length > 0) {
      sourceTextsCombined = config.selectedFiles
        .map((fn) => `### [참조 소스 파일] ${fn}\n\n${files[fn] || ''}`)
        .join('\n\n---\n\n');
    } else if (config.sourceContent && config.sourceContent.trim()) {
      sourceTextsCombined = config.sourceContent.trim();
    } else if (editorContent && editorContent.trim().length > 0) {
      sourceTextsCombined = `### Active Editor Content:\n${editorContent.trim()}`;
    }

    const activeSession = sessions.find((s) => s.id === activeSessionId) || sessions[0];
    const chatContext = config.chatContext || activeSession?.messages
      ?.filter((m) => m.sender === 'ai' || (m as any).role === 'assistant')
      ?.map((m) => m.text || (m as any).content || '')
      ?.filter(Boolean)
      ?.join('\n\n') || '';

    if (!sourceTextsCombined.trim() && !chatContext.trim()) {
      showToast(translateMessage('m090'), 'warn');
      return;
    }

    if (chatContext.trim()) {
      sourceTextsCombined = sourceTextsCombined
        ? `${sourceTextsCombined}\n\n### [대화 컨텍스트]\n${chatContext.trim()}`
        : `### [대화 컨텍스트]\n${chatContext.trim()}`;
    }

    if (config.autoGenerateWithAi && sourceTextsCombined.trim()) {
      showToast(translateMessage('m091', targetFname), 'info');

      const getFallbackDoc = () =>
        `# ${targetFname.replace(/\.md$/i, '')}\n\n> **작성일:** ${timeStr} | **대상 소스 폴더:** ${targetFolder}\n\n## 1. 프로젝트 개요\n\n## 2. 주요 내용 종합\n\n---\n\n## 3. 참조 소스 파일 요약\n${sourceTextsCombined}`;

      try {
        let templateSupplement = '';
        if (config.templateMarkdownContent && config.templateMarkdownContent.trim()) {
          templateSupplement = `\n\n다음 [기준 템플릿]의 목차 위계, 표 서식, 제목 스타일을 엄격히 본떠서 결과물을 작성하세요:\n\n${config.templateMarkdownContent.trim()}`;
        } else if (config.templateDoc) {
          const tContent = files[config.templateDoc];
          if (tContent && tContent.trim()) {
            templateSupplement = `\n\n다음 [기준 템플릿]의 목차 위계, 표 서식, 제목 스타일을 엄격히 본떠서 결과물을 작성하세요:\n\n${tContent.trim()}`;
          }
        }

        const prompt = `당신은 프로젝트의 단일 진실 공급원(SSOT)을 구축하는 전문 수석 테크니컬 라이터 및 기획자입니다.
다음 원본 문서 자료들을 바탕으로 사용자의 지시사항에 맞추어 일관되고 완결성 높은 SSOT 마크다운 문서를 작성하세요.

[핵심 작성 원칙]:
1. 대화형 미사여구(인사말, 맺음말, 안내 멘트)를 일절 배제하고 반드시 마크다운 헤더(#)로 즉시 시작하세요.
2. 원본 소스 간 중복되거나 상충하는 내용은 논리적으로 정합화하여 단일 진실 공급원(SSOT) 기준의 확정된 내용만을 기술하세요.
3. 표준 마크다운 문법(#, ##, -, **, 표 |---|)을 활용하여 전문적이고 가독성 높은 구조로 완성하세요.

[작성 톤 & 스타일]: ${config.designTone}
[사용자 지시사항]: ${config.instruction || '선택된 소스 문서들의 핵심 내용을 종합하여 프로젝트의 명확한 기준이 되는 SSOT 문서로 작성해 줘.'}${templateSupplement}

[분석할 원본 문서 자료들]:
${sourceTextsCombined}

위 소스 자료를 빠짐없이 종합하여, 누락 없이 완결성 있는 고품질 마크다운 SSOT 문서를 작성해 주세요.`;

        const ssotModel = config.model || selectedModel || roleModels.ssot || roleModels.architect || DEFAULT_FALLBACK_MODELS[0]?.id || 'gemini-2.5-flash';
        const isExplicitCloudSsot =
          availableChatModels.find((m) => m.id === ssotModel)?.group === 'cloud' ||
          /^(gemini-|gpt-|o1-|o3-|claude-|deepseek-chat|deepseek-reasoner|groq-)/i.test(ssotModel) ||
          ssotModel === 'llama-3.3-70b-versatile' ||
          ssotModel === 'llama-3.1-8b-instant';
        const isSsotLocal =
          config.provider === 'local-pc' ||
          config.provider === 'local-server' ||
          isLocalOllamaModelId(ssotModel, availableChatModels) ||
          (!config.provider && !isExplicitCloudSsot && (provider === 'local-pc' || provider === 'local-server'));
        const targetProvider = config.provider || (ssotModel === WEB_LLM_MODEL_ID ? 'webllm' : isSsotLocal ? 'local-pc' : 'cloud');

        let finalContent = getFallbackDoc();

        if (ssotModel === WEB_LLM_MODEL_ID || targetProvider === 'webllm') {
          let accumulated = '';
          await streamWebLLMCompletion(
            [
              { role: 'system', content: '당신은 단일 진실 공급원(SSOT) 기준 문서를 작성하는 전문 수석 테크니컬 라이터입니다.' },
              { role: 'user', content: prompt }
            ],
            (delta: string) => {
              accumulated += delta;
            },
            0.4
          );
          if (accumulated.trim()) {
            finalContent = accumulated;
          }
        } else if (isSsotLocal || targetProvider === 'local-pc' || targetProvider === 'local-server') {
          const cleanEndpoint = (config.ollamaEndpoint || localEndpointAddress || 'http://localhost:11434')
            .trim()
            .replace(/\/+$/, '');
          const cleanOllamaModel = ssotModel.trim().replace(/^ollama\//i, '');
          const res = await fetch(`${cleanEndpoint}/api/chat`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              model: cleanOllamaModel,
              messages: [
                { role: 'system', content: '당신은 단일 진실 공급원(SSOT) 기준 문서를 작성하는 전문 수석 테크니컬 라이터입니다.' },
                { role: 'user', content: prompt }
              ],
              stream: false,
              options: aiParameters
                ? {
                    temperature: aiParameters.temperature,
                    num_predict: aiParameters.maxTokens,
                    top_p: aiParameters.topP,
                  }
                : undefined,
            })
          });

          if (res.ok) {
            const data = await res.json();
            const generatedMarkdown = data?.message?.content || data?.response || '';
            if (generatedMarkdown.trim()) {
              finalContent = generatedMarkdown;
            }
          }
        } else {
          const apiKeyToUse =
            config.apiKey ||
            (config.apiKeys ? config.apiKeys[ssotModel] || config.apiKeys.gemini : undefined) ||
            getApiKeyForModel(ssotModel) ||
            cloudApiKey;

          let accumulated = '';
          await aiClient.streamCompletion('cloud', {
            model: ssotModel,
            messages: [
              { role: 'system', content: '당신은 단일 진실 공급원(SSOT) 기준 문서를 작성하는 전문 수석 테크니컬 라이터입니다.' },
              { role: 'user', content: prompt }
            ],
            temperature: aiParameters?.temperature,
            maxTokens: aiParameters?.maxTokens,
            topP: aiParameters?.topP,
            apiKey: apiKeyToUse || undefined,
            systemInstruction: '당신은 단일 진실 공급원(SSOT) 기준 문서를 작성하는 전문 수석 테크니컬 라이터입니다.',
            googleSearchGrounding: preferences.googleSearchGrounding ?? false,
            onChunk: (delta: string) => {
              accumulated += delta;
            },
          });

          if (accumulated.trim()) {
            finalContent = accumulated;
          }
        }

        // Save directly to files & open in editor
        setFiles((prev) => ({ ...prev, [targetFname]: finalContent }));
        setFileFolders((prev) => ({ ...prev, [targetFname]: targetFolder }));
        setOpenTabs((prev) => (prev.includes(targetFname) ? prev : [...prev, targetFname]));
        setCurrentActiveFile(targetFname);
        setFileName(targetFname);
        setEditorContent(finalContent);

        setSessions((prev) =>
          prev.map((s) => {
            if (s.id === activeSessionId || s.title === targetFolder) {
              return { ...s, fileName: targetFname, editorContent: finalContent };
            }
            return s;
          })
        );

        showToast(translateMessage('m092', targetFname, targetFolder), 'success');
      } catch (err) {
        console.error('SSOT generation error:', err);
        const fallbackContent = getFallbackDoc();
        setFiles((prev) => ({ ...prev, [targetFname]: fallbackContent }));
        setFileFolders((prev) => ({ ...prev, [targetFname]: targetFolder }));
        setOpenTabs((prev) => (prev.includes(targetFname) ? prev : [...prev, targetFname]));
        setCurrentActiveFile(targetFname);
        setFileName(targetFname);
        setEditorContent(fallbackContent);
        showToast(translateMessage('m093'), 'info');
      }
    } else {
      const scaffold = `# ${targetFname.replace(/\.md$/i, '')}\n\n> **작성일:** ${timeStr} | **대상 폴더:** ${targetFolder}\n\n## 1. 프로젝트 개요\n\n## 2. 주요 내용 종합\n` +
        (sourceTextsCombined ? `\n\n---\n\n## 3. 참조 소스 파일 데이터\n${sourceTextsCombined}` : '');

      setFiles((prev) => ({ ...prev, [targetFname]: scaffold }));
      setFileFolders((prev) => ({ ...prev, [targetFname]: targetFolder }));
      setOpenTabs((prev) => (prev.includes(targetFname) ? prev : [...prev, targetFname]));
      setCurrentActiveFile(targetFname);
      setFileName(targetFname);
      setEditorContent(scaffold);

      setSessions((prev) =>
        prev.map((s) => {
          if (s.id === activeSessionId || s.title === targetFolder) {
            return { ...s, fileName: targetFname, editorContent: scaffold };
          }
          return s;
        })
      );

      showToast(translateMessage('m094', targetFolder), 'success');
    }
  };


  // AI Secondary Processing 3: AI Spreadsheet
  const handleGenerateAiSpreadsheet = () => {
    const currentTitle = activeSession?.title || 'AI_Spreadsheet';
    const safeTitle = currentTitle.replace(/[^a-zA-Z0-9가-힣_-]/g, '_');
    const timeStr = new Date().toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' });
    const timeFull = new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' });

    const htmlSheet = `<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8">
  <title>${activeSession?.title || '데이터 시트'} - AI Spreadsheet</title>
  <style>
    * {
      box-sizing: border-box;
    }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      margin: 0;
      padding: 2rem 1.5rem;
      background: #0f172a;
      color: #f1f5f9;
    }
    .sheet-card {
      max-width: 960px;
      margin: 0 auto;
      background: #1e293b;
      border: 1px solid #334155;
      border-radius: 8px;
      padding: 1.5rem;
      box-shadow: 0 10px 25px -5px rgba(0,0,0,0.3);
    }
    .sheet-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-bottom: 1px solid #334155;
      padding-bottom: 1rem;
      margin-bottom: 1.25rem;
    }
    .sheet-title {
      font-size: 1.25rem;
      font-weight: 700;
      color: #38bdf8;
      display: flex;
      align-items: center;
      gap: 0.5rem;
    }
    .sheet-meta {
      font-size: 0.8rem;
      color: #94a3b8;
      font-family: monospace;
    }

    /* Real-time Filter Input Toolbar */
    .filter-toolbar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem;
      margin-bottom: 1rem;
      padding: 0.75rem 1rem;
      background: #0f172a;
      border: 1px solid #334155;
      border-radius: 6px;
    }
    .filter-input-container {
      position: relative;
      flex: 1;
      min-width: 260px;
      display: flex;
      align-items: center;
    }
    .filter-icon {
      position: absolute;
      left: 0.75rem;
      color: #64748b;
      font-size: 0.85rem;
      pointer-events: none;
    }
    .filter-input {
      width: 100%;
      background: #1e293b;
      border: 1px solid #475569;
      border-radius: 6px;
      padding: 0.5rem 2.2rem 0.5rem 2.25rem;
      font-size: 0.825rem;
      color: #f8fafc;
      outline: none;
      transition: all 0.15s ease-in-out;
    }
    .filter-input::placeholder {
      color: #64748b;
    }
    .filter-input:focus {
      border-color: #38bdf8;
      box-shadow: 0 0 0 2px rgba(56, 189, 248, 0.2);
      background: #0f172a;
    }
    .filter-clear-btn {
      position: absolute;
      right: 0.6rem;
      background: transparent;
      border: none;
      color: #94a3b8;
      cursor: pointer;
      font-size: 0.75rem;
      width: 1.25rem;
      height: 1.25rem;
      display: none;
      align-items: center;
      justify-content: center;
      border-radius: 50%;
      transition: background 0.15s, color 0.15s;
    }
    .filter-clear-btn:hover {
      background: #334155;
      color: #f1f5f9;
    }
    .filter-actions {
      display: flex;
      align-items: center;
      gap: 0.5rem;
    }
    .filter-count-badge {
      font-size: 0.75rem;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      padding: 0.3rem 0.6rem;
      border-radius: 4px;
      background: #1e293b;
      color: #94a3b8;
      border: 1px solid #334155;
      white-space: nowrap;
    }
    .filter-count-badge.filter-active {
      background: #082f49;
      color: #38bdf8;
      border-color: #0284c7;
      font-weight: 600;
    }
    .filter-count-badge.filter-zero {
      background: #450a0a;
      color: #fca5a5;
      border-color: #991b1b;
    }
    .quick-chips {
      display: flex;
      align-items: center;
      gap: 0.35rem;
    }
    .quick-chip {
      background: #1e293b;
      border: 1px solid #334155;
      color: #cbd5e1;
      font-size: 0.7rem;
      padding: 0.25rem 0.5rem;
      border-radius: 4px;
      cursor: pointer;
      transition: all 0.15s;
    }
    .quick-chip:hover {
      background: #334155;
      color: #ffffff;
      border-color: #475569;
    }
    .quick-chip.active {
      background: #0284c7;
      color: #ffffff;
      border-color: #38bdf8;
    }

    .table-wrapper {
      overflow-x: auto;
      border: 1px solid #475569;
      border-radius: 6px;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 0.85rem;
      text-align: left;
    }
    thead {
      background: #0f172a;
    }
    th {
      padding: 0.75rem 1rem;
      color: #cbd5e1;
      font-weight: 600;
      border-bottom: 2px solid #64748b;
      border-right: 1px solid #334155;
      user-select: none;
    }
    th:last-child { border-right: none; }
    td {
      padding: 0.65rem 1rem;
      border-bottom: 1px solid #334155;
      border-right: 1px solid #334155;
      color: #e2e8f0;
    }
    td:last-child { border-right: none; }
    tr:hover td {
      background: #273549;
    }
    .num {
      text-align: right;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    }
    .badge {
      display: inline-block;
      padding: 0.2rem 0.5rem;
      border-radius: 4px;
      font-size: 0.75rem;
      font-weight: 600;
    }
    .badge-done { background: #064e3b; color: #6ee7b7; }
    .badge-prog { background: #1e3a8a; color: #93c5fd; }
    .badge-wait { background: #713f12; color: #fde047; }
    tfoot td {
      background: #0f172a;
      font-weight: 700;
      color: #38bdf8;
      border-top: 2px solid #64748b;
    }
    .formula-note {
      margin-top: 1rem;
      font-size: 0.75rem;
      color: #94a3b8;
      font-family: monospace;
      display: flex;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 0.5rem;
    }
  </style>
</head>
<body>
  <div class="sheet-card">
    <div class="sheet-header">
      <div class="sheet-title">
        <span>${activeSession?.title || 'AI 프로젝트 데이터 분석 시트'}</span>
      </div>
      <div class="sheet-meta">
        <span>생성일시: ${timeStr} ${timeFull}</span>
      </div>
    </div>

    <!-- Text-based Real-time Filter Input Toolbar -->
    <div class="filter-toolbar">
      <div class="filter-input-container">
        <span class="filter-icon">필터</span>
        <input 
          type="text" 
          id="sheet-filter-input" 
          class="filter-input" 
          placeholder="실시간 테이블 행 필터링 (항목명, 구분, 우선순위, 상태, 비용 등 검색)..."
          autocomplete="off"
          spellcheck="false"
        />
        <button type="button" id="sheet-filter-clear" class="filter-clear-btn" title="검색어 지우기">✕</button>
      </div>

      <div class="filter-actions">
        <div class="quick-chips">
          <button type="button" class="quick-chip active" data-filter="">전체</button>
          <button type="button" class="quick-chip" data-filter="완료">완료</button>
          <button type="button" class="quick-chip" data-filter="진행중">진행중</button>
          <button type="button" class="quick-chip" data-filter="대기">대기</button>
          <button type="button" class="quick-chip" data-filter="높음">높음</button>
        </div>
        <span id="sheet-filter-count" class="filter-count-badge">총 5개 행</span>
      </div>
    </div>

    <div class="table-wrapper">
      <table id="ai-spreadsheet-table">
        <thead>
          <tr>
            <th style="width: 50px;">ID</th>
            <th>모듈 / 작업 항목</th>
            <th>구분</th>
            <th>우선순위</th>
            <th>진행 상태</th>
            <th class="num">예상 공수 (hrs)</th>
            <th class="num">진척률 (%)</th>
            <th class="num">산정 비용 (₩)</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td class="num">01</td>
            <td><strong>SSOT 프로젝트 폴더 지식 수집</strong></td>
            <td>Architecture</td>
            <td>높음</td>
            <td><span class="badge badge-done">완료</span></td>
            <td class="num">16</td>
            <td class="num">100%</td>
            <td class="num">1,600,000</td>
          </tr>
          <tr>
            <td class="num">02</td>
            <td><strong>AI Word Processor & 매뉴얼 빌더</strong></td>
            <td>Engine</td>
            <td>높음</td>
            <td><span class="badge badge-done">완료</span></td>
            <td class="num">24</td>
            <td class="num">100%</td>
            <td class="num">2,400,000</td>
          </tr>
          <tr>
            <td class="num">03</td>
            <td><strong>AI Spreadsheet & Slide Builder 2차 가공</strong></td>
            <td>Feature</td>
            <td>높음</td>
            <td><span class="badge badge-done">완료</span></td>
            <td class="num">20</td>
            <td class="num">100%</td>
            <td class="num">2,000,000</td>
          </tr>
          <tr>
            <td class="num">04</td>
            <td><strong>Event Manager 일정 & 마일스톤 연동</strong></td>
            <td>Management</td>
            <td>보통</td>
            <td><span class="badge badge-prog">진행중</span></td>
            <td class="num">12</td>
            <td class="num">85%</td>
            <td class="num">1,200,000</td>
          </tr>
          <tr>
            <td class="num">05</td>
            <td><strong>다국어 및 로컬/원격 연결 최종 검증</strong></td>
            <td>QA / Deploy</td>
            <td>보통</td>
            <td><span class="badge badge-wait">대기</span></td>
            <td class="num">8</td>
            <td class="num">30%</td>
            <td class="num">800,000</td>
          </tr>
        </tbody>
        <tfoot>
          <tr>
            <td colspan="5">합계 (Total Sum) / 평균 (Average)</td>
            <td class="num">=SUM(F2:F6) : 80</td>
            <td class="num">=AVERAGE(G2:G6) : 83%</td>
            <td class="num">=SUM(H2:H6) : 8,000,000</td>
          </tr>
        </tfoot>
      </table>
    </div>

    <div class="formula-note">
      <span>* 실시간 행 검색: 임의의 셀 텍스트 일치 시 동적 필터링 및 집계 재계산</span>
      <span>* 엑셀/Google Sheets 호환 CSV 내보내기 지원</span>
    </div>
  </div>

  <script>
    (function() {
      function setupRealTimeFilter() {
        const input = document.getElementById('sheet-filter-input');
        const clearBtn = document.getElementById('sheet-filter-clear');
        const countBadge = document.getElementById('sheet-filter-count');
        const table = document.getElementById('ai-spreadsheet-table');
        const chipButtons = document.querySelectorAll('.quick-chip');
        if (!input || !table) return;

        const tbody = table.querySelector('tbody');
        if (!tbody) return;
        const rows = Array.from(tbody.querySelectorAll('tr'));
        const totalRows = rows.length;

        // Create empty result row
        let noMatchRow = document.getElementById('sheet-no-match-row');
        if (!noMatchRow) {
          noMatchRow = document.createElement('tr');
          noMatchRow.id = 'sheet-no-match-row';
          noMatchRow.style.display = 'none';
          const noMatchCell = document.createElement('td');
          noMatchCell.colSpan = 8;
          noMatchCell.style.textAlign = 'center';
          noMatchCell.style.padding = '2rem 1rem';
          noMatchCell.style.color = 'var(--text-tertiary, inherit)';
          noMatchCell.style.fontStyle = 'italic';
          noMatchCell.textContent = '일치하는 데이터 행이 없습니다.';
          noMatchRow.appendChild(noMatchCell);
          tbody.appendChild(noMatchRow);
        }

        function filterTable() {
          const rawQuery = input.value || '';
          const query = rawQuery.trim().toLowerCase();
          let matchCount = 0;
          let sumHours = 0;
          let sumProgress = 0;
          let sumCost = 0;

          if (query.length > 0) {
            clearBtn.style.display = 'flex';
          } else {
            clearBtn.style.display = 'none';
          }

          // Update active chip state
          chipButtons.forEach(btn => {
            const filterVal = (btn.getAttribute('data-filter') || '').toLowerCase();
            if ((!query && !filterVal) || (query && filterVal && query === filterVal)) {
              btn.classList.add('active');
            } else {
              btn.classList.remove('active');
            }
          });

          rows.forEach(row => {
            if (row.id === 'sheet-no-match-row') return;
            const cells = Array.from(row.querySelectorAll('td'));
            const fullRowText = cells.map(td => td.textContent || '').join(' ').toLowerCase();

            if (!query || fullRowText.includes(query)) {
              row.style.display = '';
              matchCount++;

              // Parse numeric cells: index 5: hrs, index 6: %, index 7: cost
              const hrs = parseFloat(cells[5]?.textContent?.replace(/[^0-9.-]/g, '') || '0') || 0;
              const prog = parseFloat(cells[6]?.textContent?.replace(/[^0-9.-]/g, '') || '0') || 0;
              const cost = parseFloat(cells[7]?.textContent?.replace(/[^0-9.-]/g, '') || '0') || 0;

              sumHours += hrs;
              sumProgress += prog;
              sumCost += cost;
            } else {
              row.style.display = 'none';
            }
          });

          if (matchCount === 0 && query) {
            noMatchRow.style.display = '';
          } else {
            noMatchRow.style.display = 'none';
          }

          // Update count badge
          if (query) {
            countBadge.textContent = matchCount + ' / ' + totalRows + ' 행 표시';
            countBadge.className = matchCount > 0 ? 'filter-count-badge filter-active' : 'filter-count-badge filter-zero';
          } else {
            countBadge.textContent = '총 ' + totalRows + '개 행';
            countBadge.className = 'filter-count-badge';
          }

          // Dynamic footer recalculation
          const tfoot = table.querySelector('tfoot');
          if (tfoot) {
            const avgProg = matchCount > 0 ? Math.round(sumProgress / matchCount) : 0;
            const formattedCost = sumCost.toLocaleString('ko-KR');
            const footTds = tfoot.querySelectorAll('td');
            if (footTds.length >= 4) {
              if (query) {
                footTds[0].textContent = '필터 집계 (' + matchCount + '개 항목 일치)';
                footTds[1].textContent = sumHours + ' hrs';
                footTds[2].textContent = avgProg + '%';
                footTds[3].textContent = formattedCost + ' ₩';
              } else {
                footTds[0].textContent = '합계 (Total Sum) / 평균 (Average)';
                footTds[1].textContent = '=SUM(F2:F6) : ' + sumHours;
                footTds[2].textContent = '=AVERAGE(G2:G6) : ' + avgProg + '%';
                footTds[3].textContent = '=SUM(H2:H6) : ' + formattedCost;
              }
            }
          }
        }

        input.addEventListener('input', filterTable);
        input.addEventListener('keyup', (e) => {
          if (e.key === 'Escape') {
            input.value = '';
            filterTable();
          } else {
            filterTable();
          }
        });

        clearBtn.addEventListener('click', () => {
          input.value = '';
          input.focus();
          filterTable();
        });

        chipButtons.forEach(btn => {
          btn.addEventListener('click', () => {
            const filterVal = btn.getAttribute('data-filter') || '';
            input.value = filterVal;
            input.focus();
            filterTable();
          });
        });
      }

      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', setupRealTimeFilter);
      } else {
        setupRealTimeFilter();
      }
    })();
  </script>
</body>
</html>`;

    const sheetFileName = `${safeTitle}_sheet_${Date.now().toString().slice(-4)}.html`;
    setFiles((prev) => ({ ...prev, [sheetFileName]: htmlSheet }));
    setFileFolders((prev) => ({ ...prev, [sheetFileName]: activeSession?.title || 'docs' }));
    setCurrentActiveFile(sheetFileName);
    setFileName(sheetFileName);
    setEditorContent(htmlSheet);
    setEditorTab('preview');

    showToast(translateMessage('m095', sheetFileName));

    setRecentAiChanges({
      file: sheetFileName,
      source: 'AI Spreadsheet',
      timestamp: timeFull,
      preview: `'${sheetFileName}' 스프레드시트가 에디터에 로드되었습니다.`
    });
    setHasUnreadAiChanges(true);
  };

  // AI Secondary Processing 4: AI Slide Builder
  const handleGenerateAiSlideBuilder = () => {
    const currentTitle = activeSession?.title || 'AI_Presentation';
    const safeTitle = currentTitle.replace(/[^a-zA-Z0-9가-힣_-]/g, '_');
    const timeStr = new Date().toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' });
    const timeFull = new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' });

    const htmlSlides = `<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8">
  <title>${activeSession?.title || '발표 슬라이드'} - AI Slide Builder</title>
  <style>
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      margin: 0;
      padding: 2rem;
      background: #090d16;
      color: #f8fafc;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 2rem;
    }
    .slide-deck-header {
      width: 100%;
      max-width: 860px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-bottom: 1px solid #1e293b;
      padding-bottom: 0.75rem;
    }
    .slide-deck-title {
      font-size: 1.1rem;
      font-weight: 700;
      color: #818cf8;
    }
    .slide-card {
      width: 100%;
      max-width: 860px;
      min-height: 460px;
      background: #0f172a;
      border: 1px solid #1e293b;
      border-radius: 12px;
      padding: 2.5rem;
      box-sizing: border-box;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.5);
      position: relative;
    }
    .slide-number {
      position: absolute;
      top: 1.5rem;
      right: 2rem;
      font-size: 0.75rem;
      font-family: monospace;
      color: #64748b;
      background: #1e293b;
      padding: 0.25rem 0.6rem;
      border-radius: 4px;
    }
    .slide-badge {
      font-size: 0.75rem;
      font-weight: 700;
      color: #818cf8;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      margin-bottom: 0.5rem;
    }
    h2 {
      font-size: 1.8rem;
      font-weight: 800;
      color: #f8fafc;
      margin: 0 0 1.25rem 0;
      line-height: 1.25;
    }
    .slide-body {
      flex: 1;
      font-size: 1.05rem;
      line-height: 1.7;
      color: #cbd5e1;
    }
    .slide-body ul {
      margin: 0;
      padding-left: 1.5rem;
    }
    .slide-body li {
      margin-bottom: 0.75rem;
    }
    .feature-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 1rem;
      margin-top: 1rem;
    }
    .feature-box {
      background: #1e293b;
      border: 1px solid #334155;
      border-radius: 8px;
      padding: 1.25rem;
    }
    .feature-box h4 {
      margin: 0 0 0.5rem 0;
      color: #38bdf8;
      font-size: 1rem;
    }
    .feature-box p {
      margin: 0;
      font-size: 0.85rem;
      color: #94a3b8;
      line-height: 1.5;
    }
    .slide-footer {
      border-top: 1px solid #1e293b;
      padding-top: 1rem;
      display: flex;
      justify-content: space-between;
      color: #64748b;
      font-size: 0.8rem;
    }
  </style>
</head>
<body>
  <div class="slide-deck-header">
    <div class="slide-deck-title">AI Slide Builder Presentation Deck</div>
    <div style="font-size: 0.8rem; color: #64748b; font-family: monospace;">생성일: ${timeStr}</div>
  </div>

  <!-- Slide 1: Title Slide -->
  <div class="slide-card">
    <div class="slide-number">01 / 04</div>
    <div>
      <div class="slide-badge">Architecture & Overview</div>
      <h2>${activeSession?.title || 'AI Podium 통합 아키텍처'}</h2>
      <p style="font-size: 1.1rem; color: #94a3b8; margin-top: 1rem;">
        단일 진실 공급원(SSOT) 기반 AI 대화 수집 및 2차 가공 시스템
      </p>
    </div>
    <div class="feature-grid">
      <div class="feature-box">
        <h4>1차 수집</h4>
        <p>AI 멀티 모델 대화 ➔ SSOT 즉시 수집</p>
      </div>
      <div class="feature-box">
        <h4>SSOT 오거나이저</h4>
        <p>프로젝트 폴더별 연동 및 지식 자산화</p>
      </div>
    </div>
    <div class="slide-footer">
      <span>AI Podium Workstation</span>
      <span>Slide 1 of 4</span>
    </div>
  </div>

  <!-- Slide 2: Core Features -->
  <div class="slide-card">
    <div class="slide-number">02 / 04</div>
    <div>
      <div class="slide-badge">Secondary Processing</div>
      <h2>핵심 2차 산출물 생성 체계</h2>
      <div class="slide-body">
        <ul>
          <li><strong>AI Word Processor:</strong> 편집 가능한 정식 HTML/DOCX 문서 자동 생성</li>
          <li><strong>AI Spreadsheet:</strong> 수식 집계 및 CSV 호환 데이터 테이블 도출</li>
          <li><strong>AI Slide Builder:</strong> 프레젠테이션 덱 및 PPTX 내보내기 제공</li>
          <li><strong>Event Manager:</strong> 프로젝트 대화로부터 일정 및 마일스톤 자동 추출</li>
        </ul>
      </div>
    </div>
    <div class="slide-footer">
      <span>AI Podium Secondary Engine</span>
      <span>Slide 2 of 4</span>
    </div>
  </div>

  <!-- Slide 3: Technical Highlights -->
  <div class="slide-card">
    <div class="slide-number">03 / 04</div>
    <div>
      <div class="slide-badge">Technical Details</div>
      <h2>프로젝트 내용 발췌 및 분석</h2>
      <div class="slide-body">
        <div style="background: #1e293b; padding: 1rem; border-radius: 8px; font-family: monospace; font-size: 0.85rem; color: #38bdf8; max-height: 200px; overflow-y: auto;">
          ${(editorContent || '').slice(0, 400).replace(/</g, '&lt;').replace(/>/g, '&gt;')}...
        </div>
      </div>
    </div>
    <div class="slide-footer">
      <span>SSOT Project Data</span>
      <span>Slide 3 of 4</span>
    </div>
  </div>

  <!-- Slide 4: Roadmap & Action Items -->
  <div class="slide-card">
    <div class="slide-number">04 / 04</div>
    <div>
      <div class="slide-badge">Roadmap & Next Steps</div>
      <h2>차기 마일스톤 및 릴리즈 계획</h2>
      <div class="feature-grid">
        <div class="feature-box">
          <h4>배포 안정화</h4>
          <p>Multi-Model 연결 검증 및 고속 렌더링 유지</p>
        </div>
        <div class="feature-box">
          <h4>외부 연동</h4>
          <p>Google Workspace & iCal 캘린더 동기화 확장</p>
        </div>
      </div>
    </div>
    <div class="slide-footer">
      <span>AI Podium Project Management</span>
      <span>Slide 4 of 4</span>
    </div>
  </div>
</body>
</html>`;

    const slideFileName = `${safeTitle}_slides_${Date.now().toString().slice(-4)}.html`;
    setFiles((prev) => ({ ...prev, [slideFileName]: htmlSlides }));
    setFileFolders((prev) => ({ ...prev, [slideFileName]: activeSession?.title || 'docs' }));
    setCurrentActiveFile(slideFileName);
    setFileName(slideFileName);
    setEditorContent(htmlSlides);
    setEditorTab('preview');

    showToast(translateMessage('m096', slideFileName));

    setRecentAiChanges({
      file: slideFileName,
      source: 'AI Slide Builder',
      timestamp: timeFull,
      preview: `'${slideFileName}' 슬라이드 덱이 에디터에 로드되었습니다.`
    });
    setHasUnreadAiChanges(true);
  };

  // Event Manager: Export Schedule to Editor Tab
  const handleExportEventsToEditor = () => {
    const timeStr = new Date().toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' });
    const mdTable = `# [${activeSession?.title || '프로젝트'}] 통합 일정 & 마일스톤 계획표

> 생성 일시: ${timeStr} | 총 등록 일정: ${projectEvents.length}건

| 상태 | 일자 | 유형 | 우선순위 | 일정 / 마일스톤 명칭 | 비고 |
| :--- | :--- | :--- | :---: | :--- | :--- |
${projectEvents
  .map(
    (e) =>
      `| ${e.completed ? '완료' : '진행'} | \`${e.date}\` | **${e.type.toUpperCase()}** | ${e.priority === 'high' ? '높음' : e.priority === 'medium' ? '보통' : '낮음'} | ${e.title} | ${e.notes || '-'} |`
  )
  .join('\n')}

---
*Exported from AI Podium Event Manager Engine*`;

    const eventFileName = `project_schedule_${Date.now().toString().slice(-4)}.md`;
    setFiles((prev) => ({ ...prev, [eventFileName]: mdTable }));
    setFileFolders((prev) => ({ ...prev, [eventFileName]: 'docs' }));
    setCurrentActiveFile(eventFileName);
    setFileName(eventFileName);
    setEditorContent(mdTable);
    setEditorTab('preview');
    setIsEventManagerOpen(false);

    showToast(translateMessage('m097', eventFileName));
  };

  // Helper to open file in editor / add to tab bar
  const handleOpenFile = (fname: string) => {
    // If current document is in-memory untitled doc, preserve buffer
    if (untitledDocs[currentActiveFile] !== undefined) {
      setUntitledDocs((prev) => ({ ...prev, [currentActiveFile]: editorContent }));
    }

    if (files[fname] !== undefined || untitledDocs[fname] !== undefined) {
      const targetContent = files[fname] !== undefined ? files[fname] : (untitledDocs[fname] || '');
      setOpenTabs((prev) => (prev.includes(fname) ? prev : [...prev, fname]));
      setCurrentActiveFile(fname);
      setFileName(fname);
      if (fname.toLowerCase().endsWith('.pdf')) {
        const mdName = fname.replace(/\.pdf$/i, '.md');
        const pairedMd = pdfMarkdownMap[fname] ?? files[mdName] ?? '';
        setEditorContent(pairedMd);
        setEditorTab('wysiwyg');
        setIsSection1Collapsed(true);
      } else {
        setEditorContent(targetContent);
        if (fname.toLowerCase().endsWith('.html') || fname.toLowerCase().endsWith('.htm')) {
          setEditorTab('preview');
        } else if (isCodeFileName(fname)) {
          setEditorTab('edit');
        } else {
          setEditorTab('wysiwyg');
        }
      }
      showToast(translateMessage('m098', fname));
    }
  };

  // PDF Viewer: Realtime Markdown sync to cache and project storage
  const handlePdfMarkdownChange = useCallback((newMarkdown: string) => {
    if (!currentActiveFile) return;
    setPdfMarkdownMap((prev) => ({ ...prev, [currentActiveFile]: newMarkdown }));

    // Generate/sync paired .md file in files state
    const mdName = currentActiveFile.replace(/\.pdf$/i, '.md');
    setFiles((prev) => ({
      ...prev,
      [mdName]: newMarkdown,
    }));

    setFileFolders((prev) => {
      const parentFolder = prev[currentActiveFile] || activeSession?.title || '문서 라이브러리 (Documents)';
      if (prev[mdName] !== parentFolder) {
        return { ...prev, [mdName]: parentFolder };
      }
      return prev;
    });

    setEditorContent(newMarkdown);
  }, [currentActiveFile, activeSession]);

  // PDF Viewer: Clear Markdown cache for specific document
  const handlePdfClearMarkdownCache = useCallback((targetFileName: string) => {
    setPdfMarkdownMap((prev) => {
      const next = { ...prev };
      delete next[targetFileName];
      return next;
    });

    const mdName = targetFileName.replace(/\.pdf$/i, '.md');
    setFiles((prev) => {
      const next = { ...prev };
      delete next[mdName];
      return next;
    });

    try {
      const stored = localStorage.getItem('aipodium_pdf_markdowns');
      if (stored) {
        const parsed = JSON.parse(stored);
        delete parsed[targetFileName];
        delete parsed[mdName];
        localStorage.setItem('aipodium_pdf_markdowns', JSON.stringify(parsed));
      }
    } catch (e) {
      console.warn('Failed to clear markdown cache in localStorage:', e);
    }
  }, []);

  // PDF Viewer: Upload / Replace PDF file handler
  const handlePdfUploadFromViewer = useCallback((file: File) => {
    if (file.size === 0) {
      showToast(translateMessage('m042', file.name), 'warn');
      return;
    }
    try {
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = reader.result as string;
        const fname = file.name;
        const targetFolder = fileFolders[currentActiveFile] || activeSession?.title || '문서 라이브러리 (Documents)';
        setFiles((prev) => ({ ...prev, [fname]: dataUrl }));
        setFileFolders((prev) => ({ ...prev, [fname]: targetFolder }));
        setFileName(fname);
        setCurrentActiveFile(fname);
        if (!openTabs.includes(fname)) {
          setOpenTabs((prev) => [...prev, fname]);
        }
        showToast(translateMessage('m099', fname), 'success');
      };
      reader.readAsDataURL(file);
    } catch (err: any) {
      showToast(translateMessage('m044', err.message), 'error');
    }
  }, [currentActiveFile, fileFolders, activeSession, openTabs]);

  // Helper to render chat message text with clickable workspace folder/file mention chips
  const renderFormattedMessageText = (text: string) => {
    if (!text) return null;

    const mentionRegex = /@\[(folder|file|\u{1F4C1}|\u{1F4C4})?\s*([^\]]+)\]/gu;
    const parts: React.ReactNode[] = [];
    let lastIndex = 0;
    let match: RegExpExecArray | null;

    while ((match = mentionRegex.exec(text)) !== null) {
      const fullMatch = match[0];
      const iconType = match[1];
      const refName = match[2]?.trim();
      const matchStart = match.index;

      if (matchStart > lastIndex) {
        parts.push(text.substring(lastIndex, matchStart));
      }

      const isFolder = iconType === 'folder' || iconType === '\u{1F4C1}' || (!iconType && (sessions.some((s) => s.title === refName) || Object.values(fileFolders).includes(refName as any)));
      const isFile = iconType === 'file' || iconType === '\u{1F4C4}' || (!iconType && files[refName] !== undefined);

      parts.push(
        <span
          key={`mention-${matchStart}-${refName}`}
          onClick={(e) => {
            e.stopPropagation();
            if (isFile && files[refName]) {
              handleOpenFile(refName);
              showToast(translateMessage('m100', refName));
            } else if (isFolder) {
              const targetSession = sessions.find((s) => s.title === refName);
              if (targetSession) {
                handleSelectSession(targetSession.id);
              }
              setOpenFolders((prev) => ({ ...prev, [refName]: true }));
              showToast(translateMessage('m101', refName));
            }
          }}
          className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[0.6875rem] font-mono cursor-pointer transition mx-0.5 shadow-xs border ${
            isFile
              ? 'bg-[var(--accent-primary)]/10 text-[var(--accent-primary)] border-[var(--accent-primary)]/25 hover:bg-[var(--accent-primary)]/20 hover:text-[var(--text-main)]'
              : 'bg-amber-950/80 text-amber-300 border-amber-700/60 hover:bg-amber-900 hover:text-white'
          }`}
          title={isFile ? `클릭하여 '${refName}' 파일 열기` : `클릭하여 '[${refName}]' 폴더 열기`}
        >
          <span>{isFolder ? translateMessage('wFolder') : translateMessage('wFile')}</span>
          <span className="font-semibold underline decoration-dotted underline-offset-2">{refName}</span>
        </span>
      );

      lastIndex = matchStart + fullMatch.length;
    }

    if (lastIndex < text.length) {
      parts.push(text.substring(lastIndex));
    }

    return parts.length > 0 ? parts : text;
  };

  // Onboarding Interactive Guide Bot Simulation (For guest users without API keys or Ollama)
  const executeOnboardingSimulation = (
    queryText: string,
    chipKey?: 'gemini-key' | 'ollama-guide' | 'demo-knowledge',
    meta?: {
      originalText?: string;
      translatedText?: string;
      ghostWriterLevel?: string;
      selectionContext?: EditorSelectionContext;
      rewriteHistory?: RewriteHistoryMetadata;
    },
    attachedFiles?: ChatAttachment[],
    overrideSessionId?: string
  ) => {
    const filesToAttach = attachedFiles || (chatAttachments.length > 0 ? [...chatAttachments] : []);
    const targetSessionId = overrideSessionId || activeSessionId;
    const userTimestamp = new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' });
    const userMsg: ChatMessage = {
      id: `msg-user-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      sender: 'user',
      text: queryText || (filesToAttach.length > 0 ? `[첨부 파일: ${filesToAttach.map((a) => a.name).join(', ')}]` : ''),
      timestamp: userTimestamp,
      attachments: filesToAttach.length > 0 ? [...filesToAttach] : undefined,
      selectionContext: meta?.selectionContext
        ? { text: meta.selectionContext.text.trim(), fileName: meta.selectionContext.fileName }
        : undefined,
      originalText: meta?.originalText,
      translatedText: meta?.translatedText,
      ghostWriterLevel: meta?.ghostWriterLevel,
    };

    setSessions((prev) =>
      prev.map((session) => {
        if (session.id === targetSessionId) {
          return {
            ...session,
            messages: [...session.messages, userMsg],
          };
        }
        return session;
      })
    );

    setChatInput('');
    resetChatInputHeight();
    setChatAttachments([]);
    setIsAiLoading(true);
    isUserScrolledUpRef.current = false;
    setIsScrolledUp(false);
    requestAnimationFrame(() => {
      if (chatContainerRef.current) {
        chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
      }
    });

    // 0.5초 가상 로딩 (점 3개 깜빡임) 후 미리 정의된 안내 스크립트 스트리밍 출력
    setTimeout(() => {
      const responseData = getOnboardingResponse(chipKey || queryText);
      const aiMsgId = `msg-ai-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const aiTimestamp = new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' });
      const aiMsg: ChatMessage = {
        id: aiMsgId,
        sender: 'ai',
        model: 'AI 지식 비서',
        text: '',
        timestamp: aiTimestamp,
        isStreaming: true,
        actionButtons: responseData.actionButtons,
        rewriteHistory: meta?.rewriteHistory,
      };

      setSessions((prev) =>
        prev.map((session) => {
          if (session.id === targetSessionId) {
            return {
              ...session,
              messages: [...session.messages, aiMsg],
            };
          }
          return session;
        })
      );

      let queue = responseData.text;
      let currentText = '';

      let rafId: number | null = null;
      let lastFrameTime = performance.now();
      let accumulator = 0;

      const step = (now: number) => {
        const dt = Math.min(now - lastFrameTime, 100);
        lastFrameTime = now;
        accumulator += dt;

        if (accumulator >= 20) {
          accumulator = 0;

          if (queue.length > 0) {
            const qLen = queue.length;
            let takeCount = 1;
            if (qLen > 300) {
              takeCount = Math.min(16, Math.ceil(qLen * 0.1));
            } else if (qLen > 120) {
              takeCount = Math.min(8, Math.ceil(qLen * 0.08));
            } else if (qLen > 40) {
              takeCount = Math.min(4, Math.ceil(qLen * 0.06));
            } else if (qLen > 15) {
              takeCount = 2;
            } else {
              takeCount = 1;
            }

            const chunk = queue.slice(0, takeCount);
            queue = queue.slice(takeCount);
            currentText += chunk;

            setSessions((prev) =>
              prev.map((s) => {
                if (s.id !== targetSessionId) return s;
                return {
                  ...s,
                  messages: s.messages.map((m) => {
                    if (m.id !== aiMsgId) return m;
                    return {
                      ...m,
                      text: currentText,
                      isStreaming: true,
                    };
                  }),
                };
              })
            );

            if (!isUserScrolledUpRef.current && chatContainerRef.current) {
              chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
            }
          } else {
            if (rafId) cancelAnimationFrame(rafId);
            setSessions((prev) =>
              prev.map((s) => {
                if (s.id !== targetSessionId) return s;
                return {
                  ...s,
                  messages: s.messages.map((m) => {
                    if (m.id !== aiMsgId) return m;
                    return {
                      ...m,
                      text: responseData.text,
                      isStreaming: false,
                      rewriteHistory: finalizeRewriteHistory(
                        m.rewriteHistory,
                        responseData.text,
                        getCoreTranslations(language).chat.rewriteResultLabel
                      ),
                    };
                  }),
                };
              })
            );

            if (!isUserScrolledUpRef.current && chatContainerRef.current) {
              chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
            }
            setIsAiLoading(false);
            return;
          }
        }

        rafId = requestAnimationFrame(step);
      };

      rafId = requestAnimationFrame(step);
    }, 500);
  };

  const handleOnboardingChipClick = (chipType: 'gemini-key' | 'ollama-guide' | 'demo-knowledge') => {
    let queryText = '';
    if (chipType === 'gemini-key') queryText = 'Gemini API 키 등록 방법';
    else if (chipType === 'ollama-guide') queryText = 'Ollama 로컬 AI 연결 가이드';
    else if (chipType === 'demo-knowledge') queryText = '가상 지식 정리 체험';

    executeOnboardingSimulation(queryText, chipType);
  };

  // Start explicit WebLLM download and initialization
  const handleStartWebLlmDownload = async () => {
    if (!isWebGPUSupported()) {
      showToast(translateMessage('m102'));
      return;
    }

    setWebllmProgress((prev) => ({ ...prev, isLoading: true, progressPercent: 0, progressText: 'WebGPU 가속 어댑터 확인 중...' }));

    const hasAdapter = await getWebGPUDevice();
    if (!hasAdapter) {
      setWebllmProgress((prev) => ({ ...prev, isLoading: false, isReady: false, progressText: '' }));
      showToast(translateMessage('m103'));
      return;
    }

    try {
      await initWebLLMEngine((report) => {
        const percent = Math.min(100, Math.max(0, Math.round(report.progress * 100)));
        setWebllmProgress((prev) => ({
          ...prev,
          isLoading: true,
          progressPercent: percent,
          progressText: report.text || '가중치 다운로드 중...',
        }));
      });
      setWebllmProgress({
        isSupported: true,
        isLoading: false,
        isReady: true,
        progressText: '로컬 AI 엔진 준비 완료',
        progressPercent: 100,
      });
      setSelectedModel(WEB_LLM_MODEL_ID);
      setProvider('local-pc');
      showToast(translateMessage('m104'));
    } catch (err: any) {
      setWebllmProgress((prev) => ({
        ...prev,
        isLoading: false,
        isReady: false,
        progressText: '',
      }));
      const rawMsg = err?.message || (typeof err === 'string' ? err : '');
      let userFriendlyMsg = rawMsg;
      if (!userFriendlyMsg || userFriendlyMsg.includes('알 수 없는') || userFriendlyMsg.includes('Error')) {
        userFriendlyMsg = '네트워크 연결 상태 및 브라우저 그래픽 가속 설정을 확인해 주세요. (새 탭 권장)';
      }
      showToast(translateMessage('m105', userFriendlyMsg));
    }
  };

  // Inline AI Message Translation Handler (Phase 4.1)
  const handleTranslateMessage = useCallback(
    async (messageId: string, content: string): Promise<string> => {
      const model = selectedModel;
      const isExplicitCloud =
        availableChatModels.find((m) => m.id === model)?.group === 'cloud' ||
        /^(gemini-|gpt-|o1-|o3-|claude-|deepseek-chat|deepseek-reasoner|groq-)/i.test(model) ||
        model === 'llama-3.3-70b-versatile' ||
        model === 'llama-3.1-8b-instant';
      const activeProvider: 'webllm' | 'cloud' | 'local-pc' =
        model === WEB_LLM_MODEL_ID
          ? 'webllm'
          : isLocalOllamaModelId(model, availableChatModels) ||
            (!isExplicitCloud && (provider === 'local-pc' || provider === 'local-server'))
          ? 'local-pc'
          : 'cloud';

      try {
        let resultText = '';
        await aiClient.streamCompletion(activeProvider, {
          model: model,
          messages: [
            {
              role: 'system',
              content:
                'You are a professional translator. Translate the given text into natural, fluent Korean. Preserve technical terms, markdown format, and code blocks exactly.',
            },
            {
              role: 'user',
              content: content,
            },
          ],
          temperature: 0.3,
          apiKey: cloudApiKey || undefined,
          endpoint: activeProvider === 'local-pc' ? (localEndpointAddress || 'http://localhost:11434') : undefined,
          ollamaEndpoint: activeProvider === 'local-pc' ? (localEndpointAddress || 'http://localhost:11434') : undefined,
          onChunk: (deltaText) => {
            resultText += deltaText;
            setSessions((prev) =>
              prev.map((s) => ({
                ...s,
                messages: s.messages.map((m) =>
                  m.id === messageId ? { ...m, translatedText: resultText } : m
                ),
              }))
            );
          },
        });

        const finalResult = resultText.trim();
        if (finalResult) {
          setSessions((prev) =>
            prev.map((s) => ({
              ...s,
              messages: s.messages.map((m) =>
                m.id === messageId ? { ...m, translatedText: finalResult } : m
              ),
            }))
          );
        }
        return finalResult;
      } catch (error) {
        console.error('Translation error:', error);
        showToast(translateMessage('m106'), 'error');
        return '';
      }
    },
    [selectedModel, provider, availableChatModels, cloudApiKey, localEndpointAddress, showToast]
  );

  // Handle send message logic
  const handleSendMessage = async (
    overrideText?: string,
    meta?: {
      originalText?: string;
      translatedText?: string;
      ghostWriterLevel?: string;
      selectionContext?: EditorSelectionContext;
    }
  ) => {
    if (chatAttachments.some((a) => a.isParsing)) {
      showToast(translateMessage('m107'));
      return;
    }

    const userMessageText = (overrideText !== undefined ? overrideText : chatInput).trim();
    if (!userMessageText && chatAttachments.length === 0) return;

    // Snapshot current attachments & editor selection context
    const attachedFiles = [...chatAttachments];
    const activeEditorSelection =
      (meta?.selectionContext?.text?.trim() ? meta.selectionContext : null) ||
      (editorSelection?.text?.trim() ? editorSelection : null);

    // Inject Attached File Content & Selected Editor Text into the Outgoing AI Prompt
    const selectedExcerpt = activeEditorSelection?.text?.trim() || '';
    const requestText =
      userMessageText ||
      (attachedFiles.length > 0 ? `[첨부 파일: ${attachedFiles.map((a) => a.name).join(', ')}]` : '');

    let finalPrompt = selectedExcerpt
      ? `[Selected Context]\n"""\n${selectedExcerpt}\n"""\n\n[User Request]\n${requestText}`
      : requestText;

    if (attachedFiles.length > 0) {
      const contextBlock = attachedFiles
        .map((file) => {
          if (file.type === 'link') {
            return `\n\n--- [Reference Web/Repo: ${file.url || file.name}] ---\n${file.parsedMarkdown || file.content || ''}\n--- [End] ---\n`;
          }
          return `\n\n--- [Attached Document: ${file.name}] ---\n${file.parsedMarkdown || file.content || ''}\n--- [End of Document] ---\n`;
        })
        .join('\n');
      finalPrompt = `${finalPrompt}\n\n[Reference Context]:\n${contextBlock}`;
    }

    const userTimestamp = new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' });
    const userMsg: ChatMessage = {
      id: `msg-user-${Date.now()}`,
      sender: 'user',
      text: userMessageText || (attachedFiles.length > 0 ? `[첨부 파일: ${attachedFiles.map((a) => a.name).join(', ')}]` : ''),
      timestamp: userTimestamp,
      attachments: attachedFiles.length > 0 ? [...attachedFiles] : undefined,
      selectionContext: activeEditorSelection
        ? { text: activeEditorSelection.text.trim(), fileName: activeEditorSelection.fileName }
        : undefined,
      originalText: meta?.originalText,
      translatedText: meta?.translatedText,
      ghostWriterLevel: meta?.ghostWriterLevel,
    };

    let targetSessionId = activeSessionId;

    // Check if the current workspace is in a fresh/unbound session (e.g. !activeProjectId or a new session)
    const currentActiveSession = sessions.find((s) => s.id === activeSessionId) || sessions[0];
    const isFreshSession =
      !activeProjectId ||
      !currentActiveSession ||
      currentActiveSession.id === 'session-default' ||
      !currentActiveSession.messages ||
      currentActiveSession.messages.length === 0 ||
      !currentActiveSession.messages.some((m) => m.sender === 'user');

    let freshNewFilePath: string | null = null;

    if (isFreshSession) {
      // 1. Auto-generate a concise project title from the first prompt text (strip punctuation, truncate to 20 chars)
      const rawFirstText = userMessageText || attachedFiles[0]?.name || '새 프로젝트';
      const autoTitle = generateProjectTitleFromPrompt(rawFirstText);
      const folderName = autoTitle;

      // 1. Fix Auto-Created Project Folder File Routing:
      // Do NOT write or append AI responses into the previously active file (welcome.md).
      // Ensure a new document path is created inside that new folder:
      const newFilePath = `${folderName}/notes_${Date.now().toString().slice(-4)}.md`;
      freshNewFilePath = newFilePath;

      // Set currentFile immediately to newFilePath
      setFiles((prev) => ({
        ...prev,
        [newFilePath]: '',
      }));
      setFileFolders((prev) => ({
        ...prev,
        [newFilePath]: folderName,
      }));
      setCurrentActiveFile(newFilePath);
      setFileName(newFilePath);
      setEditorContent('');

      // In the file tree, ensure the newly created folder is automatically expanded so the newly created document is visibly selected under it.
      setOpenFolders((prev) => ({
        ...prev,
        [folderName]: true,
      }));
      try {
        const saved = JSON.parse(localStorage.getItem('aipodium_open_folders') || '{}');
        saved[folderName] = true;
        localStorage.setItem('aipodium_open_folders', JSON.stringify(saved));
      } catch {}

      setOpenTabs((prev) => {
        const withoutGuides = prev.filter((t) => t !== 'welcome.md' && t !== 'ai_guide.md');
        return [newFilePath, ...withoutGuides.filter((t) => t !== newFilePath)];
      });

      // 2. Create and persist a new project record into IndexedDB (workspaceStorageService.createProject(title))
      const newProject = await workspaceStorageService.createProject(autoTitle, {
        fileName: newFilePath,
        editorContent: '',
        editorTab: 'wysiwyg',
        messages: [userMsg],
      });

      // 3. Assign the new projectId to the active session and bind the current conversation messages
      targetSessionId = newProject.id;
      setActiveSessionId(newProject.id);

      // 4. Update the project list state so the new project immediately reflects in the sidebar
      setSessions((prev) => {
        const remaining = prev.filter(
          (s) => s.id !== 'session-default' && s.id !== activeSessionId && s.id !== newProject.id
        );
        return [{ ...newProject, messages: [] }, ...remaining];
      });

      // Smooth Drawer Auto-Collapse: Automatically collapse the left Project List panel
      setIsProjectListOpen(false);
    } else {
      // 3. Protect Guide Files from Being Overwritten by Chat Responses (Requirement 3)
      // If currentFile starts with guide/ or equals welcome.md / ai_guide.md, block automatic response appending to it.
      // Force the creation of a new file inside the current project session folder instead.
      const isGuideActive =
        !currentActiveFile ||
        currentActiveFile === 'welcome.md' ||
        currentActiveFile === 'ai_guide.md' ||
        currentActiveFile.startsWith('guide/') ||
        fileFolders[currentActiveFile] === '가이드 & 도움말';

      if (isGuideActive) {
        const currentFolder = currentActiveSession?.title || 'AI 지식 비서';
        const newFilePath = `${currentFolder}/notes_${Date.now().toString().slice(-4)}.md`;
        freshNewFilePath = newFilePath;

        setFiles((prev) => ({
          ...prev,
          [newFilePath]: '',
        }));
        setFileFolders((prev) => ({
          ...prev,
          [newFilePath]: currentFolder,
        }));
        setCurrentActiveFile(newFilePath);
        setFileName(newFilePath);
        setEditorContent('');
        setOpenFolders((prev) => ({
          ...prev,
          [currentFolder]: true,
        }));
        try {
          const saved = JSON.parse(localStorage.getItem('aipodium_open_folders') || '{}');
          saved[currentFolder] = true;
          localStorage.setItem('aipodium_open_folders', JSON.stringify(saved));
        } catch {}
        setOpenTabs((prev) => {
          const withoutGuides = prev.filter((t) => t !== 'welcome.md' && t !== 'ai_guide.md');
          return [newFilePath, ...withoutGuides.filter((t) => t !== newFilePath)];
        });
      }
    }

    // Route to Onboarding Interactive Guide Bot for guest users without API keys or Ollama
    if (isOnboardingMode) {
      executeOnboardingSimulation(
        userMessageText,
        undefined,
        {
          ...meta,
          selectionContext: activeEditorSelection || meta?.selectionContext,
        },
        attachedFiles,
        targetSessionId
      );
      setChatInput('');
      resetChatInputHeight();
      setChatAttachments([]);
      return;
    }

    const customInstruction = preferences.aiPersona?.systemInstruction?.trim();
    const formattingDirectives = `\n\n[출력 서식 규칙]:\n1. 제목, 목록, 본문은 장식 기호 없이 순수 텍스트로 작성하세요.\n2. 제목은 큰 헤딩 대신 볼드체(**제목**)로 작성하고 본문 글자 크기는 일정하게 유지하세요.`;
    const sysInstruction = customInstruction
      ? `Persona Name: ${preferences.aiPersona.name}\nRole: ${preferences.aiPersona.role}\n\n${customInstruction}${formattingDirectives}`
      : `You are a helpful AI assistant in AI Podium workspace.${formattingDirectives}`;

    let targetsToExecute: { modelKey: string; labelSuffix?: string }[] = [];

    if (mode === 'multi') {
      const activeMulti = selectedMultiModels.length > 0 ? selectedMultiModels : [selectedModel];
      targetsToExecute = activeMulti.map((m) => ({ modelKey: m }));
    } else if (mode === 'routing') {
      // Intelligent Auto Routing
      const combined = `${finalPrompt} ${editorContent || ''}`.toLowerCase();
      const isComplex =
        combined.length > 1200 ||
        /```|code|function|class|algorithm|refactor|architecture|typescript|python|sql|math|calcul|regex|구조|설계|리팩토링|아키텍처|성능 최적화/i.test(combined);
      const isLite =
        userMessageText.length < 60 &&
        /번역|요약|맞춤법|오타|간단히|한줄|translate|summarize|proofread/i.test(userMessageText);

      if (provider !== 'cloud') {
        const coderModel = availableChatModels.find((m) => m.group === 'local' && /coder|code|dev|qwen/i.test(m.id))?.id;
        const liteModel = availableChatModels.find((m) => m.group === 'local' && /mini|lite|8b|7b|small|gemma/i.test(m.id))?.id;

        if (isComplex && coderModel) {
          targetsToExecute = [{ modelKey: coderModel, labelSuffix: ` [Auto-Routed: Ollama Coder (${coderModel})]` }];
        } else if (isLite && liteModel) {
          targetsToExecute = [{ modelKey: liteModel, labelSuffix: ` [Auto-Routed: Ollama Lite (${liteModel})]` }];
        } else {
          targetsToExecute = [{ modelKey: selectedModel || 'llama-3.3-70b', labelSuffix: ' [Auto-Routed: Local Ollama]' }];
        }
      } else if (isComplex) {
        targetsToExecute = [{ modelKey: 'gemini-2.5-pro', labelSuffix: ' [Auto-Routed: Gemini 2.5 Pro (심층 추론·코드 특화)]' }];
      } else if (isLite) {
        targetsToExecute = [{ modelKey: 'gemini-2.5-flash', labelSuffix: ' [Auto-Routed: Gemini 2.5 Flash (초고속 종합)]' }];
      } else {
        const defaultCloudId = DEFAULT_FALLBACK_MODELS[0]?.id || 'gemini-2.5-flash';
        targetsToExecute = [{ modelKey: defaultCloudId, labelSuffix: ` [Auto-Routed: ${getModelDisplayName(defaultCloudId)} (고속 범용)]` }];
      }
    } else {
      targetsToExecute = [{ modelKey: selectedModel || DEFAULT_FALLBACK_MODELS[0]?.id || 'gemini-2.5-flash' }];
    }

    // Prepare initial AI placeholders with streaming state
    const initialAiItems = targetsToExecute.map(({ modelKey, labelSuffix }, idx) => {
      const modelOpt = availableChatModels.find((m) => m.id === modelKey) || ghostWriterModelOptions.find((m) => m.id === modelKey);
      const displayName = (modelOpt?.name || modelKey) + (labelSuffix || '');
      const id = `msg-ai-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 7)}`;
      return {
        id,
        modelKey,
        labelSuffix,
        displayName,
        msg: {
          id,
          sender: 'ai' as const,
          model: displayName,
          text: '',
          timestamp: new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' }),
          isStreaming: true,
        }
      };
    });

    // Mount user message and initial streaming AI placeholders
    setSessions((prev) =>
      prev.map((session) => {
        if (session.id === targetSessionId) {
          return {
            ...session,
            messages: [...session.messages, userMsg, ...initialAiItems.map((item) => item.msg)],
          };
        }
        return session;
      })
    );

    // Reset Attachment State: Clear attached files list and input only after message has been formatted and dispatched
    setChatInput('');
    resetChatInputHeight();
    setChatAttachments([]);

    setIsAiLoading(true);
    isUserScrolledUpRef.current = false;
    setIsScrolledUp(false);
    requestAnimationFrame(() => {
      if (chatContainerRef.current) {
        chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
      }
    });

    let completedStreams = 0;
    const totalStreams = initialAiItems.length;

    // Execute streaming pipeline for each AI target
    initialAiItems.forEach(async ({ id: msgId, modelKey }) => {
      let queue = '';
      let currentText = '';
      let isDone = false;
      let finalMeta: { tokens?: ChatMessage['tokens']; groundingSources?: ChatMessage['groundingSources'] } | undefined = undefined;
      let rafId: number | null = null;
      let lastFrameTime = performance.now();
      let accumulator = 0;

      const step = (now: number) => {
        const dt = Math.min(now - lastFrameTime, 100);
        lastFrameTime = now;
        accumulator += dt;

        // Smooth 45~50fps dispatch interval synchronized with display refresh rate
        if (accumulator >= 20) {
          accumulator = 0;

          if (queue.length > 0) {
            // Adaptive Elastic Pacing: fluid, organic token flow with no stuttering
            const qLen = queue.length;
            let takeCount = 1;
            if (qLen > 300) {
              takeCount = Math.min(16, Math.ceil(qLen * 0.1));
            } else if (qLen > 120) {
              takeCount = Math.min(8, Math.ceil(qLen * 0.08));
            } else if (qLen > 40) {
              takeCount = Math.min(4, Math.ceil(qLen * 0.06));
            } else if (qLen > 15) {
              takeCount = 2;
            } else {
              takeCount = 1;
            }

            const chunk = queue.slice(0, takeCount);
            queue = queue.slice(takeCount);
            currentText += chunk;

            setSessions((prev) =>
              prev.map((s) => {
                if (s.id !== targetSessionId) return s;
                return {
                  ...s,
                  messages: s.messages.map((m) => {
                    if (m.id !== msgId) return m;
                    return {
                      ...m,
                      text: currentText,
                      isStreaming: true,
                    };
                  }),
                };
              })
            );

            if (!isUserScrolledUpRef.current && chatContainerRef.current) {
              chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
            }
          } else if (isDone) {
            if (rafId) cancelAnimationFrame(rafId);
            setSessions((prev) =>
              prev.map((s) => {
                if (s.id !== targetSessionId) return s;
                return {
                  ...s,
                  messages: s.messages.map((m) => {
                    if (m.id !== msgId) return m;
                    return {
                      ...m,
                      text: currentText,
                      isStreaming: false,
                      tokens: finalMeta?.tokens ?? m.tokens,
                      groundingSources: finalMeta?.groundingSources ?? m.groundingSources,
                      rewriteHistory: finalizeRewriteHistory(
                        m.rewriteHistory,
                        currentText,
                        getCoreTranslations(language).chat.rewriteResultLabel
                      ),
                    };
                  }),
                };
              })
            );

            if (!isUserScrolledUpRef.current && chatContainerRef.current) {
              chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
            }

            if (freshNewFilePath) {
              setFiles((prev) => ({
                ...prev,
                [freshNewFilePath!]: currentText,
              }));
              setEditorContent((prev) => (!prev.trim() ? currentText : prev));
              setSessions((prev) =>
                prev.map((s) =>
                  s.id === targetSessionId
                    ? {
                        ...s,
                        editorContent: currentText,
                        fileName: freshNewFilePath!,
                      }
                    : s
                )
              );
            }

            completedStreams += 1;
            if (completedStreams >= totalStreams) {
              setIsAiLoading(false);
            }
            return;
          }
        }

        rafId = requestAnimationFrame(step);
      };

      rafId = requestAnimationFrame(step);

      const pushChunk = (chunk: string) => {
        if (chunk) queue += chunk;
      };

      const finishStream = (meta?: { tokens?: ChatMessage['tokens']; groundingSources?: ChatMessage['groundingSources'] }) => {
        if (meta) finalMeta = meta;
        isDone = true;
      };

      const isExplicitCloudModel =
        availableChatModels.find((m) => m.id === modelKey)?.group === 'cloud' ||
        /^(gemini-|gpt-|o1-|o3-|claude-|deepseek-chat|deepseek-reasoner|groq-)/i.test(modelKey) ||
        modelKey === 'llama-3.3-70b-versatile' ||
        modelKey === 'llama-3.1-8b-instant';
      const effectiveProvider: 'webllm' | 'cloud' | 'local-pc' =
        modelKey === WEB_LLM_MODEL_ID
          ? 'webllm'
          : isLocalOllamaModelId(modelKey, availableChatModels) ||
            (!isExplicitCloudModel && (provider === 'local-pc' || provider === 'local-server'))
          ? 'local-pc'
          : 'cloud';

      try {
        // Pre-initialization check for WebLLM engine
        if (effectiveProvider === 'webllm' && !getLoadedWebLLMEngine()) {
          if (webllmProgress.isLoading) {
            pushChunk('브라우저 WebLLM 엔진을 초기화하는 중입니다. 완료 후 답변이 이어집니다...\n\n');
            let waitCount = 0;
            while (!getLoadedWebLLMEngine() && waitCount < 120) {
              await new Promise((r) => setTimeout(r, 500));
              waitCount++;
            }
          } else {
            await handleStartWebLlmDownload();
          }
        }

        const targetApiKey = getApiKeyForModel(modelKey) || cloudApiKey;
        const fullSystem = sysInstruction
          ? `${sysInstruction}\n\n[Editor Context]\n${editorContent || ''}`
          : (editorContent ? `[Editor Context]\n${editorContent}` : undefined);

        const resolvedEndpoint = localEndpointAddress || 'http://localhost:11434';
        const result = await aiClient.streamCompletion(effectiveProvider, {
          model: modelKey,
          messages: [
            ...(fullSystem ? [{ role: 'system' as const, content: fullSystem }] : []),
            { role: 'user' as const, content: finalPrompt },
          ],
          temperature: aiParameters?.temperature,
          maxTokens: aiParameters?.maxTokens,
          topP: aiParameters?.topP,
          apiKey: targetApiKey || undefined,
          endpoint: resolvedEndpoint,
          ollamaEndpoint: resolvedEndpoint,
          systemInstruction: sysInstruction,
          editorContent: editorContent || undefined,
          googleSearchGrounding: preferences.googleSearchGrounding ?? false,
          onChunk: (delta: string) => {
            pushChunk(delta);
          },
        });

        finishStream({
          tokens: result.usage
            ? {
                prompt: result.usage.promptTokens,
                completion: result.usage.completionTokens,
                total:
                  result.usage.totalTokens ??
                  result.usage.promptTokens + result.usage.completionTokens,
              }
            : undefined,
          groundingSources: result.groundingSources?.map((g) => ({
            title: g.title || '',
            url: g.url || '',
          })),
        });
      } catch (e: any) {
        const isAbort = e?.name === 'AbortError';
        const isCors = e?.message?.includes('Failed to fetch') || e?.name === 'TypeError';
        let errorText = '';
        if (effectiveProvider === 'local-pc') {
          if (isCors) {
            errorText = `**로컬 Ollama 연결 차단 (브라우저 CORS 제한)**\n\n브라우저 보안 정책으로 인해 로컬 Ollama(\`${localEndpointAddress || 'http://localhost:11434'}\`) 호출이 차단되었습니다.\n\n### 즉시 해결 방법 (CORS 허용 실행):\n**Windows (PowerShell):**\n\`\`\`powershell\n$env:OLLAMA_ORIGINS="*" ; ollama serve\n\`\`\`\n\n**macOS / Linux:**\n\`\`\`bash\nOLLAMA_ORIGINS="*" ollama serve\n\`\`\`\n\n*[설정]의 [AI 엔진 설정]에서 **[CORS 자가진단]**을 실행해 연결을 확인할 수 있습니다.*`;
          } else if (isAbort) {
            errorText = `**로컬 Ollama 응답 시간 초과 (60초)**\n\n모델 추론 시간이 60초를 초과했습니다. 더 가벼운 양자화 모델을 사용하거나 로컬 리소스를 확인하세요.`;
          } else {
            errorText = `**로컬 Ollama 호출 실패**: ${e.message}\n\n*터미널에서 'OLLAMA_ORIGINS="*" ollama serve' 실행 여부 및 로컬 모델 설치 상태를 확인하세요.*`;
          }
        } else {
          errorText = `Network Error: ${e.message}\n\n*백엔드 서버 또는 AI API 연결에 실패했습니다.*`;
        }
        pushChunk(errorText);
        finishStream();
      }
    });
  };

  // Editor Font Zoom Actions (Ctrl + +, Ctrl + -, Ctrl + 0)
  const handleEditorZoomIn = useCallback(() => {
    setEditorFontSize((prev) => {
      const next = Math.min(22, prev + 1);
      showToast(translateMessage('m108', next));
      return next;
    });
  }, [showToast]);

  const handleEditorZoomOut = useCallback(() => {
    setEditorFontSize((prev) => {
      const next = Math.max(12, prev - 1);
      showToast(translateMessage('m108', next));
      return next;
    });
  }, [showToast]);

  const handleEditorZoomReset = useCallback(() => {
    setEditorFontSize(12);
    showToast(translateMessage('m109'));
  }, [showToast]);

  // Ctrl + Mouse Wheel font size adjustment on editor container
  useEffect(() => {
    const container = editorContainerRef.current;
    if (!container) return;

    const handleWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        if (e.deltaY < 0) {
          handleEditorZoomIn();
        } else if (e.deltaY > 0) {
          handleEditorZoomOut();
        }
      }
    };

    container.addEventListener('wheel', handleWheel, { passive: false });
    return () => {
      container.removeEventListener('wheel', handleWheel);
    };
  }, [handleEditorZoomIn, handleEditorZoomOut]);

  // Global Keyboard Shortcuts
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      // Editor Font Size Zoom Shortcuts (Ctrl + +, Ctrl + -, Ctrl + 0)
      if (e.ctrlKey || e.metaKey) {
        if (e.key === '+' || e.key === '=' || e.code === 'NumpadAdd') {
          e.preventDefault();
          handleEditorZoomIn();
          return;
        }
        if (e.key === '-' || e.key === '_' || e.code === 'NumpadSubtract') {
          e.preventDefault();
          handleEditorZoomOut();
          return;
        }
        if (e.key === '0' || e.code === 'Numpad0') {
          e.preventDefault();
          handleEditorZoomReset();
          return;
        }
      }

      // SSOT Generator Modal (Ctrl+K or Cmd+K)
      if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) {
        e.preventDefault();
        handleOpenSSOTGeneratorModal(activeSession?.title || 'Main Project');
        return;
      }

      // Format Document (Shift+Alt+F or Ctrl+Shift+I)
      if (
        (e.shiftKey && e.altKey && (e.key === 'F' || e.key === 'f')) ||
        (e.ctrlKey && e.shiftKey && (e.key === 'I' || e.key === 'i'))
      ) {
        e.preventDefault();
        handleFormatDocument();
      }
      
      // Save Document (Ctrl+S or Cmd+S)
      if ((e.ctrlKey || e.metaKey) && (e.key === 'S' || e.key === 's')) {
        e.preventDefault();
        handleSaveDocument();
      }

      // AI Canvas / Studio Shortcuts
      if (e.altKey && !e.shiftKey && !e.ctrlKey && !e.metaKey) {
        const key = e.key.toLowerCase();
        // Prevent shortcuts if typing in the markdown editor or chat input
        const target = e.target as HTMLElement;
        if (target && (target.tagName === 'TEXTAREA' || target.tagName === 'INPUT')) {
           return;
        }

        if (key === 'c') {
          e.preventDefault();
          handleOpenSSOTGeneratorModal(activeSession?.title || 'Main Project');
        } else if (key === 's') {
          e.preventDefault();
          handleGenerateAiSpreadsheet();
        } else if (key === 'd') {
          e.preventDefault();
          handleGenerateAiSlideBuilder();
        } else if (key === 'v') {
          e.preventDefault();
          handleOpenSSOTGeneratorModal(activeSession?.title || 'Main Project');
        } else if (key === 'p') {
          e.preventDefault();
          setIsPromptLibraryModalOpen(true);
        } else if (key === 'e') {
          e.preventDefault();
          setIsEventManagerOpen(true);
        } else if (key === ',') {
          e.preventDefault();
          setIsPreferencesModalOpen(true);
        }
      }
    };
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [
    handleFormatDocument,
    handleSaveDocument,
    handleGenerateAiSpreadsheet,
    handleGenerateAiSlideBuilder,
    setIsEventManagerOpen,
    setIsPreferencesModalOpen,
    handleOpenSSOTGeneratorModal,
    handleEditorZoomIn,
    handleEditorZoomOut,
    handleEditorZoomReset,
    showToast
  ]);

  // Quick Submenu Action Handlers (View & Settings)
  const handleQuickFontSize = useCallback((size: 'sm' | 'md' | 'lg' | 'xl') => {
    const sizeLabels: Record<string, string> = { sm: '작게 (14px)', md: '보통 (16px)', lg: '크게 (18px)', xl: '아주 크게 (20px)' };
    const updated = { ...preferences, fontSize: size };
    setPreferences(updated);
    saveSafePreferences(updated);
    applyThemeToDocument(preferences.compactness || 'dense', size, preferences.seasonTheme || 'default');
    showToast(translateMessage('m110', sizeLabels[size]), 'success');
  }, [preferences, showToast]);

  const handleQuickCompactness = useCallback((compactness: 'dense' | 'spacious') => {
    const updated = { ...preferences, compactness };
    setPreferences(updated);
    saveSafePreferences(updated);
    applyThemeToDocument(compactness, preferences.fontSize || 'md', preferences.seasonTheme || 'default');
    showToast(translateMessage('m111', translateMessage(compactness === 'dense' ? 'wDense' : 'wRelaxed')), 'success');
  }, [preferences, showToast]);

  const handleQuickSeasonTheme = useCallback((seasonTheme: SeasonThemeId) => {
    const updated = { ...preferences, seasonTheme };
    setPreferences(updated);
    saveSafePreferences(updated);
    applyThemeToDocument(
      preferences.compactness || 'dense',
      preferences.fontSize || 'md',
      seasonTheme
    );
    const coreMenu = getCoreTranslations(language).menu;
    const seasonLabel = coreMenu.seasons[seasonTheme];
    showToast(coreMenu.seasonChanged(seasonLabel), 'success');
  }, [preferences, language, showToast]);

  const handleQuickDefaultModel = useCallback((modelId: string, modelName: string) => {
    const updatedRoles = { ...roleModels, chat: modelId };
    setRoleModels(updatedRoles);
    setSelectedModel(modelId);
    const updated = { ...preferences, defaultModel: modelId, roleModels: updatedRoles };
    setPreferences(updated);
    saveSafePreferences(updated);
    try {
      localStorage.setItem('aipodium_ai_role_models', JSON.stringify(updatedRoles));
    } catch {}
    showToast(translateMessage('m112', modelName), 'success');
  }, [preferences, roleModels, showToast]);

  const handleQuickGhostWriter = useCallback((level: GhostWriterLevel) => {
    const updated = { ...preferences, ghostWriterLevel: level };
    setPreferences(updated);
    setGhostWriterLevel(level);
    saveSafePreferences(updated);
    showToast(translateMessage('m113', level === 'off' ? 'OFF' : level + '%'), 'success');
  }, [preferences, showToast]);

  const currentModelName = useMemo(() => {
    const targetId = preferences.defaultModel || selectedModel;
    return getModelDisplayName(targetId);
  }, [preferences.defaultModel, selectedModel]);

  const sidebarModels = useMemo(() => {
    if (provider === 'local-pc' || provider === 'local-server') {
      const localList = availableChatModels.filter((m) => m.group === 'local');
      return localList.length > 0
        ? localList
        : DEFAULT_FALLBACK_MODELS.filter((m) => m.group === 'local');
    }
    const cloudList = availableChatModels.filter((m) => m.group === 'cloud');
    return cloudList.length > 0
      ? cloudList
      : DEFAULT_FALLBACK_MODELS.filter((m) => m.group === 'cloud');
  }, [provider, availableChatModels]);

  const currentGhostLabel = useMemo(() => {
    const g = preferences.ghostWriterLevel || ghostWriterLevel;
    return g === 'off' ? 'Off' : `${g}%`;
  }, [preferences.ghostWriterLevel, ghostWriterLevel]);

  // Active AI Engine Provider (cloud | local-pc | webllm)
  const activeAiEngineProvider: 'webllm' | 'cloud' | 'local-pc' = useMemo(() => {
    if (selectedModel === WEB_LLM_MODEL_ID) return 'webllm';
    if (
      provider === 'local-pc' ||
      provider === 'local-server' ||
      isLocalOllamaModelId(selectedModel, availableChatModels)
    ) {
      return 'local-pc';
    }
    return 'cloud';
  }, [selectedModel, provider, availableChatModels]);

  // Active Storage Medium Label
  // Guest Mode: '게스트 임시 저장소'
  // Local Browser DB: '브라우저 저장소'
  // Local Folder Mounted: '로컬 폴더 연동됨'
  // GitHub Connected: 'GitHub 동기화'
  const storageTargetLabel = useMemo(() => {
    if (isGuest) {
      return '게스트 임시 저장소';
    }
    if ((githubConfig?.token && githubConfig?.repo) || activeWorkspace.type === 'github') {
      return 'GitHub 동기화';
    }
    if (Boolean(getMemoryDirectoryHandle()) || (activeWorkspace.type === 'local' && Boolean(getMemoryDirectoryHandle()))) {
      return '로컬 폴더 연동됨';
    }
    return '브라우저 저장소';
  }, [isGuest, githubConfig?.token, githubConfig?.repo, activeWorkspace]);

  const ssotIssueCount = useMemo(
    () => (currentActiveFile ? analyzeSSOTDriftLocally(editorContent || '').issues.length : 0),
    [currentActiveFile, editorContent]
  );

  // Real-Time Dynamic AI Engine Readiness Status
  const aiEngineStatus = useMemo(() => {
    if (activeAiEngineProvider === 'cloud') {
      const targetKey = getApiKeyForModel(selectedModel) || cloudApiKey;
      const hasKey = Boolean(
        targetKey?.trim() ||
        Object.values(apiKeys).some((k) => typeof k === 'string' && k.trim().length > 0)
      );
      if (hasKey) {
        return {
          label: 'Cloud AI 준비됨',
          iconClass: 'text-emerald-400',
        };
      }
      return {
        label: 'API 키 필요',
        iconClass: 'text-amber-400',
      };
    }

    if (activeAiEngineProvider === 'local-pc') {
      if (isVerified) {
        return {
          label: 'Ollama 연결됨',
          iconClass: 'text-emerald-400',
        };
      }
      return {
        label: 'Ollama 오프라인',
        iconClass: 'text-rose-400',
      };
    }

    if (activeAiEngineProvider === 'webllm') {
      if (webllmProgress.isReady) {
        return {
          label: 'WebGPU 활성',
          iconClass: 'text-emerald-400',
        };
      }
      return {
        label: '모델 준비 중...',
        iconClass: 'text-amber-400 animate-pulse',
      };
    }

    return {
      label: 'AI 준비 안 됨',
      iconClass: 'text-zinc-500',
    };
  }, [
    activeAiEngineProvider,
    selectedModel,
    cloudApiKey,
    apiKeys,
    getApiKeyForModel,
    isVerified,
    webllmProgress.isReady,
    webllmProgress.isLoading,
  ]);


  const handleUserAuthenticated = useCallback(async (user: AuthUser, vaultKey?: string) => {
    setCurrentUser(user);
    setIsLocked(false);
    applyDefaultPanelsForCurrentDevice();
    if (vaultKey) {
      activeVaultKeyRef.current = vaultKey;
    }
    const isGuestUser = user.provider === 'guest' || user.isGuest === true || !hasMasterPinConfigured();
    if (isGuestUser) {
      cancelPendingAutoSaveTimers();
      isStorageWriteBlockedRef.current = true;
      blockStorageWrites(true);

      setSessions([createInitialEmptySession()]);
      setFiles(getCleanGuestSampleWorkspace());
      setFileFolders(getCleanGuestSampleFolders());
      setCurrentFile('Untitled-1.md');
      setEditorContent('');
      setOpenTabs(['Untitled-1.md']);
      setUntitledDocs({ 'Untitled-1.md': '' });
      setActiveSessionId('session-default');
      setEditorTab('wysiwyg');
    } else {
      isStorageWriteBlockedRef.current = false;
      blockStorageWrites(false);
      await reloadSecureWorkspaceData(vaultKey);
    }
    const shouldShowOnboarding = localStorage.getItem('aipodium_engine_dont_show') !== 'true';
    if (shouldShowOnboarding) {
      setIsEngineOnboardingOpen(true);
    }
    showToast(
      isGuestUser
        ? '게스트 모드로 진입했습니다. 작성한 데이터는 기기에 저장되지 않습니다.'
        : '로컬 계정이 잠금 해제되었습니다. 모든 변경 사항이 암호화 저장됩니다.',
      'info'
    );
  }, [applyDefaultPanelsForCurrentDevice, cancelPendingAutoSaveTimers, reloadSecureWorkspaceData, showToast]);

  const initialAuthHandledRef = useRef(false);
  useEffect(() => {
    if (initialAuthPayload && !initialAuthHandledRef.current) {
      initialAuthHandledRef.current = true;
      void handleUserAuthenticated(initialAuthPayload.user, initialAuthPayload.vaultKey);
    }
  }, [initialAuthPayload, handleUserAuthenticated]);

  // Public Editorial & Legal Pages: Accessible directly via URL without login or vault unlock
  if (publicRoute) {
    return <PublicPages route={publicRoute} onNavigate={navigatePublic} />;
  }

  // Authentication & Local Lock Guard: If locked or not logged in, route to AuthPage
  if (!currentUser || isLocked) {
    return (
      <AuthPage
        onNavigatePublic={navigatePublic}
        onAuthenticated={handleUserAuthenticated}
      />
    );
  }

  return (
    <div
      style={{
        background: 'var(--bg-main)',
        color: 'var(--text-main)'
      }}
      className="h-[100dvh] max-h-[100dvh] overflow-hidden flex flex-col font-sans select-none season-shell"
    >
      {/* Top Navigation Bar / Header */}
      <header
        className="relative h-11 md:h-9 bg-[var(--bg-activity)] season-shell border-b border-[var(--border-hairline)] px-3 flex items-center justify-between z-[35] shrink-0"
      >
        <div className="flex items-center gap-2 min-w-0 max-md:flex-1">
          {/* Logo / App Name & Semantic Version Label */}
          <div className="hidden md:flex items-center gap-2 cursor-pointer" onClick={() => showToast('AI Podium v0.1.0')}>
            <span className="text-[13px] font-semibold text-[var(--text-main)] tracking-tight">
              AI Podium
            </span>
            <span className={`${isMobile ? 'hidden' : ''} text-[11px] font-mono tabular-nums text-[var(--text-tertiary)]`}>
              v0.1.0
            </span>
          </div>

          {/* Top Dropdown Menu Bar Component */}
          <TopMenuBar
            handleCreateNewSession={handleCreateNewSession}
            handleCreateNewFile={handleCreateNewFile}
            handleTriggerOpenLocalFile={() => openFileInputRef.current?.click()}
            handleTriggerDocImport={() => docFileInputRef.current?.click()}
            handleSaveDocument={handleSaveDocument}
            handleSaveAsFile={handleSaveAsFile}
            handleExportPdf={handleExportPdf}
            handleExportDocx={handleExportDocx}
            handleExportPptx={handleExportPptx}
            handleExportCsv={handleExportCsv}
            setIsWorkspaceModalOpen={setIsWorkspaceModalOpen}
            activeWorkspace={activeWorkspace}
            handleOpenGoogleDrive={handleOpenGoogleDrive}
            googleUser={googleUser}
            setIsTrashOpen={setIsTrashOpen}
            trashSessionsCount={trashSessions.length}
            handleCopyToClipboard={handleCopyToClipboard}
            handleFormatDocument={handleFormatDocument}
            effectivePrompts={effectivePrompts}
            handleInstantInjectPrompt={handleInstantInjectPrompt}
            setIsPromptLibraryModalOpen={setIsPromptLibraryModalOpen}
            handleClearChat={handleClearChat}
            messagesCount={messages.length}
            handleDeleteFile={handleDeleteFile}
            currentActiveFile={currentActiveFile}
            isSection1Collapsed={isSection1Collapsed}
            setIsSection1Collapsed={setIsSection1Collapsed}
            isSection3Collapsed={isSection3Collapsed}
            setIsSection3Collapsed={setIsSection3Collapsed}
            applyDefaultPanelsForCurrentDevice={applyDefaultPanelsForCurrentDevice}
            isTocOpen={isTocOpen}
            setIsTocOpen={setIsTocOpen}
            showLineNumbers={showLineNumbers}
            setShowLineNumbers={setShowLineNumbers}
            showIndentGuides={showIndentGuides}
            setShowIndentGuides={setShowIndentGuides}
            showStickyScroll={showStickyScroll}
            setShowStickyScroll={setShowStickyScroll}
            onOpenQuickJump={(mode) => setQuickJumpRequest({ mode, nonce: Date.now() })}
            editorTab={editorTab}
            setEditorTab={setEditorTab}
            onUpdateSessionEditorTab={handleSelectEditorViewMode}
            editorFontSize={editorFontSize}
            handleEditorZoomIn={handleEditorZoomIn}
            handleEditorZoomOut={handleEditorZoomOut}
            handleEditorZoomReset={handleEditorZoomReset}
            preferences={preferences}
            handleQuickFontSize={handleQuickFontSize}
            handleQuickCompactness={handleQuickCompactness}
            handleQuickSeasonTheme={handleQuickSeasonTheme}
            handleOpenSSOTGeneratorModal={handleOpenSSOTGeneratorModal}
            activeSessionTitle={activeSession?.title}
            setIsSsotAuditorOpen={setIsSsotAuditorOpen}
            ssotAuditScore={ssotAuditSummary.score}
            setIsCouncilModalOpen={setIsCouncilModalOpen}
            councilScore={councilSummary.overallScore}
            pdfViewerRef={pdfViewerRef}
            handleOpenFile={handleOpenFile}
            setPreferencesInitialTab={setPreferencesInitialTab}
            setIsPreferencesModalOpen={setIsPreferencesModalOpen}
            setIsAiRoleModalOpen={setIsAiRoleModalOpen}
            provider={provider}
            currentModelName={currentModelName}
            sidebarModels={sidebarModels}
            selectedModel={selectedModel}
            handleQuickDefaultModel={handleQuickDefaultModel}
            ghostWriterLevel={ghostWriterLevel}
            currentGhostLabel={currentGhostLabel}
            handleQuickGhostWriter={handleQuickGhostWriter}
            lockNow={lockNow}
            setIsShortcutsModalOpen={setIsShortcutsModalOpen}
            setIsAboutModalOpen={setIsAboutModalOpen}
            showToast={showToast}
            mode={mode}
            onModeChange={setMode}
          />
        </div>

        {/* Hidden Input for Local File Loading (Markdown & Documents) */}
        <input
          ref={openFileInputRef}
          type="file"
          accept=".md,.markdown,.txt,.pdf,.docx,.xlsx,.xls,.pptx,.ppt,.csv,.json"
          onChange={handleOpenLocalFile}
          className="hidden"
        />

        {/* Hidden Input for Dedicated Office / PDF Document Batch Import */}
        <input
          ref={docFileInputRef}
          type="file"
          accept=".pdf,.docx,.xlsx,.xls,.pptx,.ppt,.md,.markdown,.txt,.csv"
          multiple
          onChange={(e) => {
            if (e.target.files && e.target.files.length > 0) {
              handleImportDocumentFiles(Array.from(e.target.files));
            }
            if (e.target) e.target.value = '';
          }}
          className="hidden"
        />

        {/* Right Controls: Command Palette, Status, & Persistent Fixed-Position Right Workspace Drawer Toggle */}
        <div className={`${isMobile ? 'hidden' : 'flex'} items-center gap-1.5`}>

          {/* PWA App Install Button */}
          <PWAInstallButton />

          {/* GitHub Connection & Real-time Auto-Push Sync Status Indicator */}
          {((githubConfig?.token && githubConfig?.repo) || (workspaceRootType === 'github' && Boolean(githubConfig))) && (
            <GithubSyncStatusIndicator
              status={githubSyncStatus}
              repo={githubConfig?.repo}
              branch={githubConfig?.branch}
              onClick={handleOpenGithubModal}
              onForceSync={handleForceGithubSync}
            />
          )}

          {/* User Profile Badge Avatar in Header */}
          {currentUser && (
            <UserProfileBadge
              user={currentUser}
              variant="header"
              onSignOut={async () => {
                const isGuestUser = auth.isGuest || currentUser?.provider === 'guest' || currentUser?.isGuest === true || !hasMasterPinConfigured();
                
                // 1. Immediately cancel pending auto-save timers and block storage writes
                cancelPendingAutoSaveTimers();

                if (isGuestUser) {
                  // 2. Full storage wipe (IndexedDB & localStorage/sessionStorage)
                  await purgeGuestWorkspaceData();
                  // 3. Reset in-memory React state to clean slate
                  setSessions([createInitialEmptySession()]);
                  setFiles(getCleanGuestSampleWorkspace());
                  setFileFolders(getCleanGuestSampleFolders());
                  setCurrentFile('Untitled-1.md');
                  setEditorContent('');
                  setOpenTabs(['Untitled-1.md']);
                  setUntitledDocs({ 'Untitled-1.md': '' });
                  setActiveSessionId('session-default');

                }
                await auth.logout();
                setCurrentUser(null);
                setIsLocked(true);
                isStorageWriteBlockedRef.current = false;
                blockStorageWrites(false);

                showToast(
                  isGuestUser
                    ? '게스트 세션이 종료되고 임시 데이터가 모두 삭제되었습니다.'
                    : '로그아웃되었습니다.'
                );
              }}
              onLockWorkspace={
                isGuest
                  ? undefined
                  : () => {
                      lockNow();
                      showToast(translateMessage('m114'), 'info');
                    }
              }
              onOpenUpgrade={
                isGuest
                  ? async () => {
                      cancelPendingAutoSaveTimers();
                      await purgeGuestWorkspaceData();
                      await auth.logout();
                      setCurrentUser(null);
                      setIsLocked(true);
                      showToast('웰컴 화면에서 로컬 계정을 등록해 주세요.', 'info');
                    }
                  : undefined
              }
              onOpenSettings={() => {
                setPreferencesInitialTab('integrations');
                setIsPreferencesModalOpen(true);
              }}
              onOpenGoogleAccount={handleOpenGoogleAccount}
            />
          )}
        </div>

      </header>

      {/* WebLLM Guide Banner: Suppressed when downloading so ChatPanel exclusively displays the centered download progress indicator */}
      {!webllmProgress.isLoading && (selectedModel === WEB_LLM_MODEL_ID) && !isWebLlmBannerDismissed && !webllmProgress.isReady && (
        <React.Suspense fallback={null}>
        <WebLlmBanner
          isSupported={webllmProgress.isSupported ?? isWebGPUSupported()}
          isLoading={false}
          isModelLoading={false}
          isReady={webllmProgress.isReady}
          progressText={webllmProgress.progressText}
          progressPercent={webllmProgress.progressPercent}
          downloadProgress={webllmProgress.progressPercent}
          memoryGuide="권장 메모리: 4GB 이상 · 가중치 캐싱 약 1.5GB"
          onStartDownload={handleStartWebLlmDownload}
          onSelectModel={() => {
            setSelectedModel(WEB_LLM_MODEL_ID);
            setRoleModels((prev) => ({ ...prev, chat: WEB_LLM_MODEL_ID }));
            showToast(translateMessage('m115'));
          }}
          onDismiss={() => {
            setIsWebLlmBannerDismissed(true);
            try {
              localStorage.setItem('aipodium_webllm_banner_dismissed', 'true');
            } catch {}
          }}
        />
        </React.Suspense>
      )}

      {/* MAIN AREA: 3-PANE OVERLAY-FIRST LAYOUT WITH OPTIONAL PIN-TO-DOCK SIDEBARS */}
      <main ref={mainContainerRef} className={`flex-1 flex items-stretch min-h-0 overflow-hidden relative w-full ${isMobile ? '' : 'h-full'}`}>

        {/* Left Chat Overlay Mode: Permanent 40px Left Activity Rail keeps Center Editor width 100% stable */}
        {!isMobile && !isLeftPanelPinned && (
          <div
            id="chat-activity-rail-placeholder"
            className="relative w-10 h-full min-h-0 shrink-0 bg-[var(--bg-surface)] season-shell border-r border-white/[0.07] z-20 select-none"
          >
            <div
              id="chat-activity-rail"
              className="w-10 h-full flex flex-col items-center pt-1.5 pb-3 select-none"
            >
              <div className="flex flex-col items-start gap-3 self-start pl-2">
                <button
                  type="button"
                  id="chat-rail-open-btn"
                  onClick={() => toggleLeftPanel(true)}
                  className="p-1 rounded-md hover:bg-white/[0.05] text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors duration-150 flex items-center justify-center cursor-pointer"
                  title="대화창 펼치기"
                  aria-label="대화창 펼치기"
                >
                  <PanelLeftOpen className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ==================== LEFT PANE: AI Chat Area (Overlay by default on z-30; docked when Pinned) ==================== */}
        <aside
          data-panel-mode={!isMobile && !isLeftPanelPinned ? 'overlay' : 'pinned'}
          style={{
            width: isMobile
              ? '100%'
              : !isLeftPanelPinned
              ? `${panelWidths.chat}px`
              : isLeftPanelVisible
              ? `${panelWidths.chat}px`
              : '40px',
            transitionTimingFunction: activeResizer === 'chat' ? undefined : 'cubic-bezier(0.16, 1, 0.3, 1)',
          }}
          className={`h-full min-h-0 flex flex-col bg-[var(--bg-surface)] season-shell shrink-0 overflow-hidden max-w-[calc(100vw-32px)] sm:max-w-none ${
            isMobile
              ? `!relative !w-full !max-w-none !flex-1 !shrink !inset-auto !shadow-none !border-r-0 ${mobileTab === 'chat' ? '' : '!hidden'}`
              : !isLeftPanelPinned
              ? `absolute inset-y-0 left-0 z-30 border-r border-white/[0.09] ${
                  activeResizer === 'chat'
                    ? 'transition-none'
                    : 'transition-[transform,opacity] duration-[300ms] ease-[cubic-bezier(0.16,1,0.3,1)]'
                } ${
                  isLeftPanelVisible
                    ? 'translate-x-0 opacity-100 pointer-events-auto shadow-[16px_0_40px_-12px_rgba(0,0,0,0.75)]'
                    : '-translate-x-full opacity-0 pointer-events-none shadow-none'
                }`
              : `relative ${
                  activeResizer === 'chat'
                    ? 'transition-none'
                    : 'transition-[width] duration-[350ms] ease-[cubic-bezier(0.16,1,0.3,1)]'
                } ${
                  isLeftPanelVisible
                    ? 'z-10 opacity-100 pointer-events-auto border-r border-white/[0.07]'
                    : 'z-20 select-none border-r border-white/[0.07]'
                }`
          }`}
        >
          {/* Overlay Right-Edge Resize Handle */}
          {!isMobile && !isLeftPanelPinned && isLeftPanelVisible && (
            <div
              id="chat-resizer-handle"
              onMouseDown={handleLeftResizeStart}
              className="hidden lg:flex absolute top-0 right-0 bottom-0 w-2 z-40 cursor-col-resize items-center justify-center select-none group"
              title={`드래그하여 대화 패널 너비 조절 (${CHAT_PANEL_MIN_WIDTH}px ~ 520px)`}
            >
              <div
                className={`w-[1px] h-full transition-colors duration-150 ${
                  activeResizer === 'chat'
                    ? 'bg-[var(--accent-primary)]'
                    : 'bg-transparent group-hover:bg-[var(--accent-primary)]/60'
                }`}
              />
              <div
                className={`absolute top-1/2 -translate-y-1/2 flex flex-col items-center justify-center gap-1 w-2 h-7 rounded-full border transition-all duration-150 pointer-events-none ${
                  activeResizer === 'chat'
                    ? 'opacity-100 bg-[var(--accent-primary)] border-[var(--accent-primary)] scale-110'
                    : 'opacity-0 group-hover:opacity-100 bg-[var(--bg-elevated)] border-white/[0.14]'
                }`}
              >
                <div
                  className={`w-0.5 h-2 rounded-full transition-colors ${
                    activeResizer === 'chat' ? 'bg-[var(--bg-main)]' : 'bg-[var(--text-muted)] group-hover:bg-[var(--accent-primary)]'
                  }`}
                />
              </div>
            </div>
          )}

          {!isMobile && isLeftPanelPinned && (
            <div
              id="chat-activity-rail"
              aria-hidden={isLeftPanelVisible}
              style={{ transitionTimingFunction: 'cubic-bezier(0.16, 1, 0.3, 1)' }}
              className={`absolute inset-y-0 left-0 w-10 h-full flex flex-col items-center pt-1.5 pb-3 select-none z-20 transition-opacity duration-[350ms] ease-[cubic-bezier(0.16,1,0.3,1)] ${
                isLeftPanelVisible ? 'opacity-0 pointer-events-none' : 'opacity-100 pointer-events-auto'
              }`}
            >
              <div className="flex flex-col items-start gap-3 self-start pl-2">
                <button
                  type="button"
                  id="chat-rail-open-btn"
                  onClick={() => toggleLeftPanel(true)}
                  className="p-1 rounded-md hover:bg-white/[0.05] text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors duration-150 flex items-center justify-center cursor-pointer"
                  title="대화창 펼치기"
                  aria-label="대화창 펼치기"
                >
                  <PanelLeftOpen className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          <div
            id="chat-panel-container"
            aria-hidden={!isLeftPanelVisible && !isMobile}
            style={{
              width: isMobile ? '100%' : `${panelWidths.chat}px`,
              transitionTimingFunction: activeResizer === 'chat' ? undefined : 'cubic-bezier(0.16, 1, 0.3, 1)',
            }}
            className={`h-full flex flex-col min-h-0 overflow-hidden shrink-0 ${
              activeResizer === 'chat'
                ? 'transition-none'
                : 'transition-[transform,opacity] duration-[350ms] ease-[cubic-bezier(0.16,1,0.3,1)]'
            } ${
              isLeftPanelVisible || isMobile
                ? 'translate-x-0 opacity-100 pointer-events-auto'
                : '-translate-x-3 opacity-0 pointer-events-none'
            }`}
          >
          {/* Left pane chat area */}
          <div className="flex-1 flex flex-col overflow-hidden relative min-h-0">
            {/* Active conversation */}
            <React.Suspense fallback={<div className="flex-1 min-h-0 bg-[var(--bg-surface)]" aria-busy="true" />}>
              <ChatPanel
              onNewChat={() => handleCreateNewSession()}
              headerLeft={
                <>
                  <button
                    type="button"
                    id="left-drawer-collapse-btn"
                    onClick={() => toggleLeftPanel(false)}
                    className="p-1 rounded-md hover:bg-white/[0.05] text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors duration-150 flex items-center justify-center shrink-0 cursor-pointer"
                    title="대화창 접기"
                    aria-label="대화창 접기"
                  >
                    <PanelLeftClose className="w-4 h-4" />
                  </button>
                  {!isMobile && (
                    <button
                      type="button"
                      id="left-drawer-pin-btn"
                      onClick={() => setIsLeftPanelPinned((prev) => !prev)}
                      className={`p-1 rounded-md hover:bg-white/[0.05] transition-colors duration-150 flex items-center justify-center shrink-0 cursor-pointer ${
                        isLeftPanelPinned
                          ? 'bg-white/[0.08] text-[var(--accent-primary)]'
                          : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                      }`}
                      title={isLeftPanelPinned ? '오버레이 모드로 전환' : '화면에 고정'}
                      aria-label={isLeftPanelPinned ? '오버레이 모드로 전환' : '화면에 고정'}
                      aria-pressed={isLeftPanelPinned}
                    >
                      <Pin className={`w-3.5 h-3.5 transition-transform ${isLeftPanelPinned ? 'rotate-0' : 'rotate-45 opacity-75'}`} />
                    </button>
                  )}
                  <button
                    type="button"
                    id="project-drawer-header-toggle-btn"
                    onClick={() => setIsProjectListOpen((prev) => !prev)}
                    className={`p-1 rounded-md hover:bg-white/[0.05] transition-colors duration-150 flex items-center justify-center shrink-0 cursor-pointer ${
                      isProjectListOpen
                        ? 'bg-white/[0.06] text-[var(--accent-primary)]'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                    }`}
                    title={isProjectListOpen ? '프로젝트 목록 닫기' : '프로젝트 목록 열기'}
                    aria-label={isProjectListOpen ? '프로젝트 목록 닫기' : '프로젝트 목록 열기'}
                    aria-pressed={isProjectListOpen}
                  >
                    <Folder className="w-3.5 h-3.5" />
                  </button>
                </>
              }
              headerRight={
                hasUnreadAiChanges && recentAiChanges ? (
                  <button
                    type="button"
                    onClick={() => {
                      if (editorRef.current) editorRef.current.focus();
                    }}
                    className="bg-[var(--bg-elevated)] hover:bg-white/[0.08] text-[var(--text-main)] border border-white/[0.08] px-2 py-0.5 rounded-md text-[11px] font-medium flex items-center gap-1.5 transition shrink-0 cursor-pointer"
                    title="AI가 에디터 내용을 수정했습니다. 에디터로 이동하여 확인하세요."
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-primary)]" />
                    <span className="hidden md:inline">최근 AI 변경</span>
                    <ArrowRight className="w-3 h-3 text-[var(--accent-primary)]" />
                  </button>
                ) : null
              }
              projectDrawer={
                <aside
                  id="project-list-panel"
                  aria-label="프로젝트 목록"
                  className="w-60 max-w-[85vw] h-full bg-[var(--bg-surface)] season-shell border-r border-white/[0.1] shadow-[12px_0_32px_-8px_rgba(0,0,0,0.65)] flex flex-col shrink-0 overflow-hidden transition-transform duration-[350ms] ease-[cubic-bezier(0.16,1,0.3,1)]"
                >
                  {/* Project Drawer Header: Title & New Chat Button */}
                  <div className="bg-[var(--bg-sidebar)] season-shell border-b border-[var(--border-hairline)] px-3 h-9 flex items-center justify-between gap-2 shrink-0 select-none">
                    <span className="text-[13px] font-medium text-[var(--text-main)] truncate">프로젝트 목록</span>
                    <button
                      type="button"
                      onClick={() => {
                        handleCreateNewSession();
                        setIsProjectListOpen(false);
                      }}
                      className="p-1 rounded-md hover:bg-white/[0.05] text-[var(--text-muted)] hover:text-[var(--text-main)] transition cursor-pointer shrink-0"
                      title="새 프로젝트 생성"
                      aria-label="새 프로젝트 생성"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Sidebar Search Bar */}
                  <div className="p-2 border-b border-white/[0.07] space-y-1.5 bg-[var(--bg-surface)] season-shell shrink-0">
                    {/* Search Input Box in Project Sidebar */}
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-[var(--text-tertiary)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={sessionSearchQuery}
                        onChange={(e) => setSessionSearchQuery(e.target.value)}
                        placeholder="프로젝트 검색..."
                        className="w-full bg-[var(--bg-editor)] border border-white/[0.07] focus:border-[rgba(var(--accent-rgb),0.45)] rounded-md pl-7 pr-6 py-1 text-[13px] text-[var(--text-main)] placeholder:text-[var(--text-tertiary)] outline-none transition"
                      />
                      {sessionSearchQuery && (
                        <button
                          type="button"
                          onClick={() => setSessionSearchQuery('')}
                          className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-main)] p-0.5 cursor-pointer"
                          title="검색어 초기화"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Session List */}
                  <div className="flex-1 overflow-y-auto p-1.5 space-y-0.5 text-[13px] custom-scrollbar">
                    {(() => {
                      const query = sessionSearchQuery.toLowerCase().trim();
                      const filteredSessions = sessions.filter((s) => {
                        if (!query) return true;
                        const titleMatch = s.title.toLowerCase().includes(query);
                        const messageMatch = s.messages.some(
                          (m) =>
                            m.text.toLowerCase().includes(query) ||
                            (m.attachments && m.attachments.some((att) => att.name.toLowerCase().includes(query)))
                        );
                        return titleMatch || messageMatch;
                      });

                      if (filteredSessions.length === 0) {
                        return (
                          <div className="text-center py-6 px-3 text-[var(--text-muted)] space-y-2">
                            <Search className="w-5 h-5 mx-auto text-[var(--text-muted)] opacity-60" />
                            <p className="text-[0.6875rem] font-medium text-[var(--text-secondary)]">
                              {sessionSearchQuery ? `'${sessionSearchQuery}' 검색 결과 없음` : '프로젝트가 없습니다.'}
                            </p>
                            {sessionSearchQuery && (
                              <button
                                type="button"
                                onClick={() => setSessionSearchQuery('')}
                                className="text-[0.625rem] text-[var(--accent-primary)] hover:underline font-mono cursor-pointer"
                              >
                                검색어 초기화
                              </button>
                            )}
                          </div>
                        );
                      }

                      return filteredSessions.map((session) => {
                        const isActive = session.id === activeSessionId;
                        const matchedMsgCount = query
                          ? session.messages.filter(
                              (m) =>
                                m.text.toLowerCase().includes(query) ||
                                (m.attachments && m.attachments.some((att) => att.name.toLowerCase().includes(query)))
                            ).length
                          : 0;

                        const isDraggingThis = draggedType === 'project' && draggedId === session.id;
                        const isTarget = dragOverTargetId === session.id;
                        const isDroppingBefore = isTarget && dragDropPosition === 'before';
                        const isDroppingAfter = isTarget && dragDropPosition === 'after';

                        return (
                          <div
                            key={session.id}
                            draggable={true}
                            onDragStart={(e) => handleProjectDragStart(e, session.id)}
                            onDragOver={(e) => handleFolderDragOver(e, session.id)}
                            onDragLeave={(e) => handleFolderDragLeave(e, session.id)}
                            onDrop={(e) => handleFolderDrop(e, session.id)}
                            onDragEnd={handleDragEnd}
                            onClick={() => {
                              handleSelectSession(session.id);
                              setIsProjectListOpen(false);
                            }}
                            className={`group relative flex flex-col px-2.5 py-1.5 rounded-md transition cursor-pointer ${
                              isDraggingThis
                                ? 'opacity-40 border border-dashed border-[var(--accent-primary)] bg-white/[0.04]'
                                : isActive
                                ? 'bg-white/[0.06] text-[var(--text-main)] font-medium'
                                : 'text-[var(--text-secondary)] hover:bg-white/[0.04] hover:text-[var(--text-main)]'
                            }`}
                          >
                            {/* Visual Drop Insertion Indicators */}
                            {isDroppingBefore && (
                              <div className="absolute -top-1 left-0 right-0 h-0.5 bg-[var(--accent-primary)] z-30 pointer-events-none" />
                            )}
                            {isDroppingAfter && (
                              <div className="absolute -bottom-1 left-0 right-0 h-0.5 bg-[var(--accent-primary)] z-30 pointer-events-none" />
                            )}

                            <div className="flex items-center justify-between gap-1">
                              <span className="font-medium truncate flex-1 text-[13px] flex items-center gap-1.5 min-w-0">
                                <span
                                  className="cursor-grab active:cursor-grabbing text-[var(--text-tertiary)] group-hover:text-[var(--text-secondary)] hover:text-[var(--text-main)] p-0.5 -ml-0.5 rounded transition shrink-0"
                                  title="드래그하여 프로젝트 순서 변경"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <GripVertical className="w-3 h-3" />
                                </span>
                                {isActive && (
                                  <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-primary)] shrink-0" />
                                )}
                                {editingTreeTarget?.id === `project:${session.id}` ? (
                                  <div className="flex-1 min-w-0" onClick={(e) => e.stopPropagation()}>
                                    <InlineRenameInput
                                      initialValue={session.title}
                                      isFolder={true}
                                      onCommit={handleCommitRename}
                                      onCancel={() => setEditingTreeTarget(null)}
                                    />
                                  </div>
                                ) : (
                                  <span
                                    className="truncate"
                                    onDoubleClick={(e) => {
                                      e.stopPropagation();
                                      setEditingTreeTarget({
                                        id: `project:${session.id}`,
                                        type: 'session',
                                        name: session.title,
                                        path: session.title,
                                        sessionId: session.id,
                                      });
                                    }}
                                  >
                                    {session.title}
                                  </span>
                                )}
                                {matchedMsgCount > 0 && query && (
                                  <span className="text-[11px] text-[var(--accent-primary)] shrink-0 font-mono tabular-nums">
                                    {matchedMsgCount}
                                  </span>
                                )}
                              </span>

                              <div className="flex items-center gap-1 shrink-0">
                                <span className="text-[11px] font-mono tabular-nums text-[var(--text-tertiary)] group-hover:hidden">
                                  {session.messages.length}
                                </span>
                                <div className="hidden group-hover:flex items-center gap-0.5 transition">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setEditingTreeTarget({
                                        id: `project:${session.id}`,
                                        type: 'session',
                                        name: session.title,
                                        path: session.title,
                                        sessionId: session.id,
                                      });
                                    }}
                                    className="p-0.5 text-[var(--text-muted)] hover:text-[var(--text-main)] transition rounded hover:bg-white/[0.06]"
                                    title="프로젝트 이름 변경"
                                  >
                                    <Pencil className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleExportChatSession('json', session.id);
                                    }}
                                    className="p-0.5 text-[var(--text-muted)] hover:text-[var(--accent-primary)] transition rounded hover:bg-white/[0.06]"
                                    title="JSON으로 내보내기"
                                  >
                                    <Download className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={(e) => requestDeleteSession(session.id, e)}
                                    className="p-0.5 text-[var(--text-muted)] hover:text-rose-400 transition rounded hover:bg-white/[0.06]"
                                    title="프로젝트 삭제"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center justify-between text-[11px] text-[var(--text-tertiary)] font-mono tabular-nums mt-0.5 pl-4">
                              <span>
                                {session.createdAt}
                              </span>
                            </div>
                          </div>
                        );
                      });
                    })()}
                  </div>
                </aside>
              }
              activeSessionId={activeSessionId}
              sessionTitle={activeSession?.title}
              messages={messages}
              isAiLoading={isAiLoading}
              chatInput={chatInput}
              onChatInputChange={setChatInput}
              chatAttachments={chatAttachments}
              onRemoveAttachment={handleRemoveAttachment}
              onAddAttachment={(att) => setChatAttachments((prev) => [...prev, att])}
              onAddFiles={(files) => processFiles(files)}
              onSendMessage={handleSendMessage}
              selectedContext={editorSelection?.text || null}
              editorSelection={editorSelection}
              onClearEditorSelection={() => setEditorSelection(null)}
              onSendToEditor={(text: string) => {
                handleSendToEditor(text);
                if (isMobile) setMobileTab('editor');
              }}
              onApplyRewrite={handleApplyRewriteSegment}
              onRevertRewrite={handleRevertRewriteSegment}
              onDiff={(text, model) => {
                setDiffModalData({
                  isOpen: true,
                  proposedContent: text,
                  title: 'AI 응답과 현재 문서 시맨틱 Diff',
                  sourceLabel: `${model || 'AI Assistant'} 제안본`,
                });
              }}
              onActionChipClick={handleOnboardingChipClick}
              onOpenSettings={(tab) => {
                setPreferencesInitialTab((tab as any) || 'ai-engine');
                setIsPreferencesModalOpen(true);
              }}
              onTranslate={handleTranslateMessage}
              onToast={showToast}
              allMentionItems={allMentionItems}
              renderFormattedMessageText={renderFormattedMessageText}
              selectedModel={selectedModel}
              onSelectModel={handleSelectModel}
              selectedMultiModels={selectedMultiModels}
              onSelectMultiModels={setSelectedMultiModels}
              mode={mode}
              onModeChange={setMode}
              availableChatModels={availableChatModels}
              activeProvider={
                selectedModel === WEB_LLM_MODEL_ID
                  ? 'webllm'
                  : isLocalOllamaModelId(selectedModel, availableChatModels) ||
                    ((provider === 'local-pc' || provider === 'local-server') &&
                      availableChatModels.find((m) => m.id === selectedModel)?.group !== 'cloud')
                  ? 'local-pc'
                  : 'cloud'
              }
              provider={selectedModel === WEB_LLM_MODEL_ID ? 'webllm' : provider}
              onSelectProvider={setProvider}
              onRefreshOllama={async () => {
                await triggerFetchOllamaTags();
              }}
              localEndpointAddress={localEndpointAddress}
              onSelectDefaultLocalTag={(tag) => {
                handleSelectModel(tag);
                setProvider('local-pc');
              }}
              onOpenRoleModal={() => setIsAiRoleModalOpen(true)}
              isOnboardingMode={isOnboardingMode}
              webllmProgress={webllmProgress}
              onStartWebLlmDownload={handleStartWebLlmDownload}
              isWebLlmBannerDismissed={isWebLlmBannerDismissed}
              onDismissWebLlmBanner={() => {
                setIsWebLlmBannerDismissed(true);
                try {
                  localStorage.setItem('aipodium_webllm_banner_dismissed', 'true');
                } catch {}
              }}
              ghostWriterLevel={ghostWriterLevel}
              ghostTargetEnglish={ghostTargetEnglish}
              ghostTemplateText={ghostTemplateText}
              ghostUserInput={ghostUserInput}
              ghostShowFullAnswer={ghostShowFullAnswer}
              isGhostLoading={isGhostLoading}
              onGenerateGhostText={handleGenerateGhostText}
              onGhostUserInputChange={handleGhostUserInputChange}
              onGhostInputKeyDown={handleGhostInputKeyDown}
              onSendGhostMessage={handleSendGhostMessage}
              onSetGhostTargetEnglish={setGhostTargetEnglish}
              onSetGhostTemplateText={setGhostTemplateText}
              onSetGhostUserInput={setGhostUserInput}
              onSetGhostShowFullAnswer={setGhostShowFullAnswer}
              chatInputRef={chatInputRef}
              onInputFocus={() => {
                lastActiveTextTargetRef.current = 'chat';
              }}
              isProjectDrawerOpen={isProjectListOpen}
              onToggleProjectDrawer={() => setIsProjectListOpen((prev) => !prev)}
              onModelSelectorOpenChange={(open) => {
                if (open && isProjectListOpen) {
                  setIsProjectListOpen(false);
                }
              }}

            />
            </React.Suspense>
          </div>
          </div>
        </aside>

        {/* ==================== RESIZE HANDLE: ChatPanel <-> UnifiedEditor (Pinned mode) ==================== */}
        {isLeftPanelVisible && isLeftPanelPinned && !isMobile && (
          <div
            id="chat-resizer-handle"
            onMouseDown={handleLeftResizeStart}
            className={`hidden lg:flex relative w-2 -mx-1 z-20 cursor-col-resize items-center justify-center select-none group transition-colors ${
              activeResizer === 'chat' ? 'bg-[var(--accent-primary)]/10' : 'hover:bg-white/[0.02]'
            }`}
            title={`드래그하여 대화 패널 너비 조절 (${CHAT_PANEL_MIN_WIDTH}px ~ 520px)`}
          >
            {/* Ultra-subtle hairline divider, highlights on hover/drag */}
            <div
              className={`w-[1px] h-full transition-colors duration-150 ${
                activeResizer === 'chat'
                  ? 'bg-[var(--accent-primary)]'
                  : 'bg-white/[0.07] group-hover:bg-[var(--accent-primary)]/60'
              }`}
            />

            {/* Hover-reveal grip affordance */}
            <div
              className={`absolute top-1/2 -translate-y-1/2 flex flex-col items-center justify-center gap-1 w-2 h-7 rounded-full border transition-all duration-150 pointer-events-none z-30 ${
                activeResizer === 'chat'
                  ? 'opacity-100 bg-[var(--accent-primary)] border-[var(--accent-primary)] scale-110'
                  : 'opacity-0 group-hover:opacity-100 bg-[var(--bg-elevated)] border-white/[0.14]'
              }`}
            >
              <div
                className={`w-0.5 h-2 rounded-full transition-colors ${
                  activeResizer === 'chat' ? 'bg-[var(--bg-main)]' : 'bg-[var(--text-muted)] group-hover:bg-[var(--accent-primary)]'
                }`}
              />
            </div>
          </div>
        )}

        {/* ==================== CENTER PANE: Markdown Editor (Flex-1 Canvas) ==================== */}
        <section
          className={`h-full min-h-0 flex-1 min-w-0 flex flex-col bg-[var(--bg-editor)] season-shell overflow-hidden z-10 relative ${
            isInitialAnimating
              ? `transition-[opacity,transform] duration-[350ms] ease-[cubic-bezier(0.16,1,0.3,1)] ${
                  hasInitialMounted ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-1'
                }`
              : ''
          } ${isMobile ? (mobileTab === 'editor' ? 'w-full' : 'hidden') : isSection2Collapsed ? 'hidden' : ''}`}
          onDragOver={(e) => {
            if (e.dataTransfer.types.includes('Files')) {
              e.preventDefault();
            }
          }}
          onDrop={(e) => {
            if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
              e.preventDefault();
              e.stopPropagation();
              handleImportDocumentFiles(Array.from(e.dataTransfer.files));
            }
          }}
        >
          {/* Multi-Tab Document Bar */}
              <div className="bg-[var(--bg-activity)] season-shell border-b border-[var(--border-hairline)] flex items-stretch justify-between px-1.5 select-none h-9 shrink-0 z-20 w-full min-w-0 relative">
                <div className="flex items-center gap-1 overflow-x-auto scrollbar-none flex-1 min-w-0 pr-2">
                  {openTabs.map((tabFileName) => {
                    const isActive = tabFileName === currentActiveFile;
                    const isTabDirty = tabFileName === currentActiveFile ? isCurrentFileDirty : false;
                    return (
                      <div
                        key={tabFileName}
                        onClick={() => {
                          if (!isActive) {
                            handleOpenFile(tabFileName);
                          }
                        }}
                        className={`group relative flex items-center gap-1.5 px-3 text-[13px] font-sans transition cursor-pointer shrink-0 max-w-[200px] rounded-none ${
                          isActive
                            ? 'bg-[var(--bg-editor)] text-[var(--text-main)] font-medium'
                            : 'bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-main)] hover:bg-white/[0.03]'
                        }`}
                        title={tabFileName}
                      >
                        {isActive && (
                          <span className="nav-active-rail absolute bottom-0 left-2 right-2 h-[2px] rounded-full pointer-events-none" />
                        )}
                        <span className="truncate flex-1 text-[13px]">{tabFileName}</span>

                        {/* Unsaved indicator */}
                        {isTabDirty && (
                          <span
                            className="w-1.5 h-1.5 rounded-full bg-[var(--accent-primary)] shrink-0 group-hover:hidden"
                            title="저장되지 않은 변경사항 있음"
                          />
                        )}

                        <button
                          type="button"
                          onClick={(e) => handleCloseTab(tabFileName, e)}
                          className={`p-0.5 rounded hover:bg-white/[0.08] text-[var(--text-muted)] hover:text-[var(--text-main)] shrink-0 transition cursor-pointer ${
                            isTabDirty ? 'hidden group-hover:flex' : 'opacity-0 group-hover:opacity-100'
                          }`}
                          title="탭 닫기"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    );
                  })}

                  {/* New Tab (+) Button */}
                  <button
                    type="button"
                    onClick={handleAddNewNoteTab}
                    className="p-1 px-1.5 rounded-md hover:bg-white/[0.05] text-[var(--text-muted)] hover:text-[var(--text-main)] text-xs transition flex items-center justify-center shrink-0 ml-0.5 cursor-pointer"
                    title="새로운 메모 탭 추가"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Right: Unread Changes alert */}
                {!currentActiveFile?.toLowerCase().endsWith('.pdf') && (
                  <div className="shrink-0 flex items-center gap-1.5 pl-1.5 pr-0.5 relative z-40">
                    {hasUnreadAiChanges && recentAiChanges && (
                      <button
                        type="button"
                        onClick={() => setHasUnreadAiChanges(false)}
                        className="flex items-center gap-1.5 bg-[var(--bg-elevated)] border border-white/[0.08] shadow-[0_12px_28px_-8px_rgba(0,0,0,0.8)] px-2 py-0.5 rounded-md text-[0.625rem] text-[var(--text-main)] font-medium shrink-0 hover:bg-white/[0.08] transition cursor-pointer"
                        title="AI가 최근 내용을 수정했습니다. 클릭 시 확인 완료."
                      >
                        <Bot className="w-3 h-3 text-[var(--accent-primary)] shrink-0" />
                        <span className="hidden sm:inline">최근 AI 변경</span>
                        <X className="w-3 h-3 text-[var(--text-muted)] hover:text-[var(--text-main)] shrink-0 ml-0.5" />
                      </button>
                    )}
                  </div>
                )}

                {/* Right: PDF Active Mode Controls */}
                {currentActiveFile?.toLowerCase().endsWith('.pdf') && (
                  <div className="shrink-0 flex items-center gap-1.5 pl-1.5 pr-1 relative z-40">
                    {/* Primary Markdown Extraction Button */}
                    <button
                      type="button"
                      disabled={pdfViewerState?.isExtracting}
                      onClick={() => pdfViewerRef.current?.extractToMarkdown()}
                      className="h-7 px-3 rounded bg-[var(--btn-primary-bg)] hover:bg-white text-[var(--btn-primary-fg)] text-xs font-medium flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
                      title="마크다운 추출 실행"
                    >
                      {pdfViewerState?.isExtracting ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--btn-primary-fg)] shrink-0" />
                      ) : (
                        <Bot className="w-3.5 h-3.5 text-[var(--btn-primary-fg)] shrink-0" />
                      )}
                      <span className="text-xs font-medium whitespace-nowrap">
                        {pdfViewerState?.isExtracting ? '추출 중...' : '마크다운 추출'}
                      </span>
                    </button>

                    {/* Settings Popover Button */}
                    <div className="relative" ref={pdfSettingsMenuRef}>
                      <button
                        type="button"
                        onClick={() => setIsPdfSettingsOpen((prev) => !prev)}
                        className={`w-7 h-7 rounded-md border flex items-center justify-center transition cursor-pointer ${
                          isPdfSettingsOpen
                            ? 'bg-white/[0.08] text-[var(--text-main)] border-white/[0.16]'
                            : 'bg-transparent text-[var(--text-muted)] border-white/[0.07] hover:text-[var(--text-main)] hover:bg-white/[0.05]'
                        }`}
                        title="PDF 및 추출 설정"
                        aria-label="PDF 및 추출 설정"
                      >
                        <Settings className="w-3.5 h-3.5" />
                      </button>

                      {/* Settings Popover Dropdown */}
                      {isPdfSettingsOpen && (
                        <div className="absolute right-0 top-full mt-1.5 w-64 bg-[var(--bg-elevated)]/95 backdrop-blur-xl border border-white/[0.08] rounded-xl shadow-[0_20px_40px_-15px_rgba(0,0,0,0.85)] p-2.5 z-[var(--z-dropdown)] text-xs text-[var(--text-muted)] select-none">
                          <div className="text-[11px] font-medium text-[var(--text-main)] mb-2 px-1">
                            추출 설정
                          </div>

                          {/* Scope Selection */}
                          <div className="flex items-center justify-between gap-2 p-1.5 rounded-md hover:bg-white/[0.04]">
                            <span className="text-[var(--text-muted)]">추출 범위</span>
                            <div className="flex bg-[var(--bg-surface)] border border-white/[0.07] rounded-md p-0.5">
                              <button
                                type="button"
                                onClick={() => pdfViewerRef.current?.setScope('current')}
                                className={`px-2 py-0.5 rounded text-[11px] font-medium transition cursor-pointer ${
                                  pdfViewerState?.extractScope === 'current'
                                    ? 'bg-white/[0.1] text-[var(--text-main)]'
                                    : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                                }`}
                              >
                                현재 쪽
                              </button>
                              <button
                                type="button"
                                onClick={() => pdfViewerRef.current?.setScope('all')}
                                className={`px-2 py-0.5 rounded text-[11px] font-medium transition cursor-pointer ${
                                  pdfViewerState?.extractScope === 'all'
                                    ? 'bg-white/[0.1] text-[var(--text-main)]'
                                    : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                                }`}
                              >
                                전체
                              </button>
                            </div>
                          </div>

                          {/* Engine Selection */}
                          <div className="mt-2 px-1">
                            <span className="text-[var(--text-muted)] block mb-1.5">파서 엔진</span>
                            <div className="grid grid-cols-2 gap-1">
                              {[
                                { id: 'fast', name: '고속 텍스트' },
                                { id: 'gemini', name: '클라우드 AI' },
                                { id: 'ollama', name: '로컬 비전' },
                                { id: 'ocr', name: '문자 인식' },
                              ].map((engine) => (
                                <button
                                  key={engine.id}
                                  type="button"
                                  onClick={() => pdfViewerRef.current?.setEngine(engine.id as any)}
                                  className={`px-2 py-1.5 rounded-md text-[11px] text-left transition cursor-pointer border ${
                                    pdfViewerState?.extractEngine === engine.id
                                      ? 'bg-white/[0.08] text-[var(--accent-primary)] border-[var(--accent-primary)]/50 font-medium'
                                      : 'bg-[var(--bg-surface)] text-[var(--text-muted)] border-white/[0.07] hover:text-[var(--text-main)] hover:bg-white/[0.04]'
                                  }`}
                                >
                                  {engine.name}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div className="my-2 border-t border-white/[0.07]" />

                          {/* View & Tool Actions */}
                          <button
                            type="button"
                            onClick={() => {
                              pdfViewerRef.current?.toggleSplitView();
                            }}
                            className="w-full text-left px-2.5 py-1.5 rounded-md hover:bg-white/[0.06] flex items-center justify-between text-[var(--text-muted)] hover:text-[var(--text-main)] transition cursor-pointer"
                          >
                            <span>분할 편집 화면 전환</span>
                            <span className="text-[10px] text-[var(--text-tertiary)]">{pdfViewerState?.isSplitView ? '분할 모드' : '단일 뷰'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setIsPdfSettingsOpen(false);
                              pdfViewerRef.current?.clearCacheAndReparse();
                            }}
                            className="w-full text-left px-2.5 py-1.5 rounded-md hover:bg-white/[0.06] text-[var(--text-muted)] hover:text-[var(--text-main)] transition cursor-pointer"
                          >
                            캐시 초기화 및 재파싱
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setIsPdfSettingsOpen(false);
                              pdfViewerRef.current?.openReducerModal();
                            }}
                            className="w-full text-left px-2.5 py-1.5 rounded-md hover:bg-white/[0.06] text-[var(--text-muted)] hover:text-[var(--text-main)] transition cursor-pointer"
                          >
                            PDF 최적화 및 용량 줄이기...
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setIsPdfSettingsOpen(false);
                              pdfViewerRef.current?.openFilePicker();
                            }}
                            className="w-full text-left px-2.5 py-1.5 rounded-md hover:bg-white/[0.06] text-[var(--text-muted)] hover:text-[var(--text-main)] transition cursor-pointer"
                          >
                            다른 PDF 파일 열기...
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setIsPdfSettingsOpen(false);
                              pdfViewerRef.current?.downloadPdf();
                            }}
                            className="w-full text-left px-2.5 py-1.5 rounded-md hover:bg-white/[0.06] text-[var(--text-muted)] hover:text-[var(--text-main)] transition cursor-pointer"
                          >
                            현재 PDF 다운로드
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

            {/* Recent AI Changes Notification Banner */}
            {hasUnreadAiChanges && recentAiChanges && (
              <div className="bg-[var(--bg-elevated)] border-b border-[var(--border-hairline)] p-2 px-4 flex items-center justify-between text-xs text-[var(--text-muted)] shrink-0 z-20">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Bot className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" />
                  <div className="min-w-0 flex items-center gap-2 flex-wrap text-[0.6875rem]">
                    <span className="font-medium text-[var(--text-main)]">최근 AI 변경 알림</span>
                    <span className="text-[var(--accent-primary)] text-[0.625rem] font-mono">
                      {recentAiChanges.source}
                    </span>
                    <span className="text-[0.625rem] text-[var(--text-tertiary)] font-mono">
                      <Clock className="w-3 h-3 inline mr-0.5" />
                      {recentAiChanges.timestamp}
                    </span>
                    <span className="text-[var(--text-muted)] truncate max-w-xs font-mono text-[0.625rem]">
                      [{recentAiChanges.file}] {recentAiChanges.preview}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setHasUnreadAiChanges(false);
                    if (editorRef.current) editorRef.current.focus();
                  }}
                  className="text-[var(--text-secondary)] hover:text-[var(--text-main)] hover:bg-white/[0.06] text-[0.6875rem] font-medium px-2.5 h-6 rounded transition flex items-center gap-1 shrink-0 ml-2 cursor-pointer"
                >
                  <span>확인</span>
                  <Check className="w-3 h-3" />
                </button>
              </div>
            )}

              {/* Main Editor Body */}
              <div
                ref={editorContainerRef}
                style={{ '--editor-font-size': `${editorFontSize}px` } as React.CSSProperties}
                className="flex-1 relative overflow-hidden flex flex-row min-h-0 bg-[var(--bg-editor)] season-shell"
              >
                <div className="h-full relative overflow-hidden flex flex-col min-w-0 w-full">
                  <div className="flex-1 relative overflow-hidden flex flex-col min-h-0">
                    <React.Suspense fallback={<div className="flex-1 min-h-0 bg-[var(--bg-editor)]" aria-busy="true" />}>
                      {currentActiveFile.toLowerCase().endsWith('.pdf') ? (
                        <PdfViewer
                          ref={pdfViewerRef}
                          fileName={currentActiveFile}
                          pdfData={files[currentActiveFile] || SAMPLE_PDF_DATA_URL}
                          markdownContent={
                            pdfMarkdownMap[currentActiveFile] ??
                            files[currentActiveFile.replace(/\.pdf$/i, '.md')] ??
                            ''
                          }
                          onMarkdownChange={handlePdfMarkdownChange}
                          onClearMarkdownCache={handlePdfClearMarkdownCache}
                          onUploadPdf={handlePdfUploadFromViewer}
                          ollamaEndpoint={preferences.pdfParser?.ollamaEndpoint || 'http://localhost:11434'}
                          ollamaModel={preferences.pdfParser?.ollamaModel || 'llama3.2-vision'}
                          onToast={showToast}
                          renderMarkdownToHtml={renderMarkdownToHtml}
                          hideTopToolbar={true}
                          onViewerStateChange={setPdfViewerState}
                        />
                      ) : isMediaFileName(currentActiveFile) ? (
                        (() => {
                          const mediaKind = classifyWorkspaceFile(currentActiveFile);
                          const mediaSrc = files[currentActiveFile] || '';
                          const isDataUrl = mediaSrc.startsWith('data:');
                          const approxKb = Math.max(1, Math.round((mediaSrc.length * 0.75) / 1024));
                          const sizeLabel =
                            approxKb >= 1024
                              ? `${(approxKb / 1024).toFixed(1)} MB`
                              : `${approxKb} KB`;

                          return (
                            <div className="flex-1 min-h-0 flex flex-col bg-[var(--bg-editor)] text-[var(--text-main)] overflow-hidden">
                              <div className="px-4 py-2.5 border-b border-white/[0.07] bg-[var(--bg-surface)] flex items-center justify-between gap-3 shrink-0">
                                <div className="flex items-center gap-2 min-w-0">
                                  <span className="text-xs font-medium text-[var(--text-main)] truncate">
                                    {currentActiveFile}
                                  </span>
                                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/[0.05] text-[var(--text-tertiary)] uppercase shrink-0">
                                    {mediaKind}
                                  </span>
                                  {isDataUrl && (
                                    <span className="text-[10px] font-mono text-[var(--text-tertiary)] shrink-0">
                                      {sizeLabel}
                                    </span>
                                  )}
                                </div>
                                {isDataUrl && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const base64Data = mediaSrc.includes(',') ? mediaSrc.split(',')[1] : '';
                                      const mimeMatch = mediaSrc.match(/^data:([^;]+);/);
                                      const mimeType = mimeMatch ? mimeMatch[1] : 'application/octet-stream';
                                      setChatAttachments((prev) => [
                                        ...prev,
                                        {
                                          id: `media-${Date.now()}`,
                                          name: currentActiveFile.split('/').pop() || currentActiveFile,
                                          type: mediaKind === 'image' ? 'image' : 'file',
                                          size: sizeLabel,
                                          url: mediaSrc,
                                          base64: base64Data,
                                          mimeType,
                                        },
                                      ]);
                                      setIsLeftPanelVisible(true);
                                      if (isMobile) setMobileTab('chat');
                                      showToast(`"${currentActiveFile}" 파일이 AI 채팅에 멀티모달 첨부되었습니다.`, 'success');
                                    }}
                                    className="px-2.5 py-1 rounded-md bg-[var(--accent-primary)]/15 hover:bg-[var(--accent-primary)]/25 border border-[var(--accent-primary)]/30 text-[var(--accent-primary)] text-xs font-medium transition-colors cursor-pointer shrink-0"
                                  >
                                    AI 채팅에 멀티모달 첨부
                                  </button>
                                )}
                              </div>

                              <div className="flex-1 min-h-0 overflow-auto p-6 flex items-center justify-center">
                                {!isDataUrl ? (
                                  <div className="text-xs text-[var(--text-muted)] font-mono max-w-md text-center">
                                    {mediaSrc || '미리보기할 미디어 데이터가 없습니다.'}
                                  </div>
                                ) : mediaKind === 'image' ? (
                                  <img
                                    src={mediaSrc}
                                    alt={currentActiveFile}
                                    className="max-w-full max-h-[75vh] object-contain rounded-lg border border-white/[0.08] bg-[var(--bg-main)]"
                                  />
                                ) : mediaKind === 'video' ? (
                                  <video
                                    src={mediaSrc}
                                    controls
                                    className="max-w-full max-h-[75vh] rounded-lg border border-white/[0.08] bg-black"
                                  />
                                ) : (
                                  <div className="w-full max-w-md rounded-xl border border-white/[0.08] bg-[var(--bg-surface)] p-5 space-y-3">
                                    <div className="text-xs font-medium text-[var(--text-main)] truncate">
                                      {currentActiveFile}
                                    </div>
                                    <audio src={mediaSrc} controls className="w-full" />
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })()
                      ) : (
                        <UnifiedEditor
                          ref={unifiedEditorRef}
                          value={editorContent}
                          onChange={handleEditorChange}
                          mode={editorTab}
                          onModeChange={handleSelectEditorViewMode}
                          onSave={() => handleSaveDocument()}
                          onFocus={() => {
                            lastActiveTextTargetRef.current = 'editor';
                            if (hasUnreadAiChanges) setHasUnreadAiChanges(false);
                          }}
                          onSelectionChange={handleEditorSelectionChange}
                          editorRef={editorRef}
                          tiptapRef={tiptapEditorRef}
                          placeholder="내용을 입력하거나 '/'를 눌러 블록을 추가하세요..."
                          renderMarkdownToHtml={renderMarkdownToHtml}
                          fontSize={editorFontSize}
                          isDrawingOpen={isDrawingOverlayOpen}
                          onToggleDrawing={() => setIsDrawingOverlayOpen((prev) => !prev)}
                          onCloseDrawing={() => setIsDrawingOverlayOpen(false)}
                          isFullscreen={isSection1Collapsed && isSection3Collapsed}
                          showLineNumbers={showLineNumbers}
                          showIndentGuides={showIndentGuides}
                          showStickyScroll={showStickyScroll}
                          quickJumpRequest={quickJumpRequest}
                          onToggleFullscreen={() => {
                            const isFocus = isSection1Collapsed && isSection3Collapsed;
                            if (isFocus) {
                              setIsSection1Collapsed(false);
                              setIsSection3Collapsed(false);
                              showToast(translateMessage('m116'));
                            } else {
                              setIsSection1Collapsed(true);
                              setIsSection3Collapsed(true);
                              showToast(translateMessage('m117'));
                            }
                          }}
                          onToast={showToast}
                          activeProvider={
                            effectiveInlineModel === WEB_LLM_MODEL_ID
                              ? 'webllm'
                              : isLocalOllamaModelId(effectiveInlineModel, availableChatModels) ||
                                ((provider === 'local-pc' || provider === 'local-server') &&
                                  availableChatModels.find((m) => m.id === effectiveInlineModel)?.group !== 'cloud')
                              ? 'local-pc'
                              : 'cloud'
                          }
                          localEndpoint={localEndpointAddress}
                          selectedModel={effectiveInlineModel}
                          onOpenInlineModelSettings={() => setIsAiRoleModalOpen(true)}
                          cloudApiKey={cloudApiKey}
                          apiKeys={apiKeys}
                        />
                      )}
                    </React.Suspense>

                    {/* Table of Contents Floating Sidebar / Drawer Overlay */}
                    {isTocOpen && (
                      <div
                        id="table-of-contents-drawer"
                        className="absolute top-0 right-0 bottom-0 w-72 bg-[var(--bg-sidebar)] border-l border-[var(--border-hairline)] z-20 flex flex-col select-none text-[var(--text-main)] font-sans"
                      >
                        {/* TOC Header */}
                        <div className="h-9 px-3 border-b border-[var(--border-hairline)] flex items-center justify-between shrink-0">
                          <div className="flex items-center gap-2">
                            <ListTree className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                            <span className="text-[13px] font-medium text-[var(--text-main)]">문서 목차</span>
                            {tocItems.length > 0 && (
                              <span className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
                                {tocItems.length}개
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => setIsTocOpen(false)}
                            className="p-1 text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.06] rounded-md transition-colors cursor-pointer"
                            title="목차 닫기"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {/* TOC Content List */}
                        <div className="flex-1 overflow-y-auto p-2 space-y-0.5 text-xs custom-scrollbar">
                          {tocItems.length === 0 ? (
                            <div className="p-6 text-center text-[var(--text-tertiary)] space-y-1 my-auto">
                              <ListTree className="w-7 h-7 mx-auto mb-2 opacity-60" />
                              <p className="text-xs font-medium text-[var(--text-muted)]">문서에 제목 서식이 없습니다</p>
                              <p className="text-[11px] text-[var(--text-tertiary)] leading-relaxed">
                                # 또는 ## 서식으로 제목을 추가하면 목차가 실시간으로 구성됩니다.
                              </p>
                            </div>
                          ) : (
                            tocItems.map((item, idx) => {
                              const isActive = activeTocIndex === idx;
                              const indentPx = Math.max(8, (item.level - 1) * 12 + 8);
                              return (
                                <div
                                  key={item.id}
                                  ref={(el) => {
                                    tocItemRefs.current[idx] = el;
                                  }}
                                  onClick={() => jumpToTocItem(item, idx)}
                                  className={`group flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md cursor-pointer transition-all text-xs ${
                                    isActive
                                      ? 'bg-white/[0.07] text-[var(--text-main)] font-medium'
                                      : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.04]'
                                  }`}
                                  style={{ paddingLeft: `${indentPx}px` }}
                                  title={`${item.text} (${item.lineIndex + 1}번째 줄)`}
                                >
                                  <div className="flex items-center gap-1.5 min-w-0 flex-1">
                                    <span
                                      className={`text-[10px] font-mono shrink-0 select-none ${
                                        isActive ? 'text-[var(--accent-primary)] font-semibold' : 'text-[var(--text-tertiary)]'
                                      }`}
                                    >
                                      H{item.level}
                                    </span>
                                    <span className="truncate flex-1">{item.text}</span>
                                  </div>
                                  {isActive && (
                                    <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-primary)] shrink-0" />
                                  )}
                                </div>
                              );
                            })
                          )}
                        </div>

                        {/* TOC Footer with Scroll Sync Status */}
                        <div className="px-3 py-2 bg-[var(--bg-surface)]/80 border-t border-white/[0.07] flex items-center justify-between text-[11px] text-[var(--text-muted)] shrink-0 font-mono">
                          <span className="flex items-center gap-1.5">
                            <span className="w-1.5 h-1.5 rounded-full bg-[var(--secondary-accent)]" />
                            <span>스크롤 동기화</span>
                          </span>
                          {tocItems.length > 0 && (
                            <span>{Math.min(activeTocIndex + 1, tocItems.length)} / {tocItems.length}</span>
                          )}
                        </div>
                      </div>
                    )}

                    {/* SSOT Drift & Consistency Auditor Floating Drawer Overlay */}
                    {isSsotAuditorOpen && (
                      <React.Suspense fallback={null}>
                        <div className="absolute top-0 right-0 bottom-0 z-30 flex max-w-full">
                          <SSOTDriftAuditor
                            content={editorContent}
                            onUpdateContent={handleEditorChange}
                            onJumpToLine={handleJumpToLine}
                            onClose={() => setIsSsotAuditorOpen(false)}
                            apiKey={cloudApiKey}
                            model={roleModels.architect}
                            isDarkTheme={preferences.themeMode !== 'light'}
                          />
                        </div>
                      </React.Suspense>
                    )}
                  </div>
                </div>
              </div>
        </section>

        {/* ==================== RESIZE HANDLE: UnifiedEditor <-> WorkspaceDrawer (Pinned mode) ==================== */}
        {isRightPanelVisible && isRightPanelPinned && !isMobile && (
          <div
            id="explorer-resizer-handle"
            onMouseDown={handleRightResizeStart}
            className={`hidden lg:flex relative w-2 -mx-1 z-20 cursor-col-resize items-center justify-center select-none group transition-colors ${
              activeResizer === 'explorer' ? 'bg-[var(--accent-primary)]/10' : 'hover:bg-white/[0.02]'
            }`}
            title="드래그하여 파일 탐색기 너비 조절 (200px ~ 420px)"
          >
            {/* Ultra-subtle hairline divider, highlights on hover/drag */}
            <div
              className={`w-[1px] h-full transition-colors duration-150 ${
                activeResizer === 'explorer'
                  ? 'bg-[var(--accent-primary)]'
                  : 'bg-white/[0.07] group-hover:bg-[var(--accent-primary)]/60'
              }`}
            />

            {/* Hover-reveal grip affordance */}
            <div
              className={`absolute top-1/2 -translate-y-1/2 flex flex-col items-center justify-center gap-1 w-2 h-7 rounded-full border transition-all duration-150 pointer-events-none z-30 ${
                activeResizer === 'explorer'
                  ? 'opacity-100 bg-[var(--accent-primary)] border-[var(--accent-primary)] scale-110'
                  : 'opacity-0 group-hover:opacity-100 bg-[var(--bg-elevated)] border-white/[0.14]'
              }`}
            >
              <div
                className={`w-0.5 h-2 rounded-full transition-colors ${
                  activeResizer === 'explorer' ? 'bg-[var(--bg-main)]' : 'bg-[var(--text-muted)] group-hover:bg-[var(--accent-primary)]'
                }`}
              />
            </div>
          </div>
        )}

        {/* Right pane workspace drawer */}
        <React.Suspense
          fallback={
            <div
              style={{
                width: isRightPanelVisible ? `${panelWidths.explorer}px` : '40px',
                transitionTimingFunction: activeResizer === 'explorer' ? undefined : 'cubic-bezier(0.16, 1, 0.3, 1)',
              }}
              className={`h-full min-h-0 shrink-0 bg-[var(--bg-surface)] ${
                activeResizer === 'explorer'
                  ? 'transition-none'
                  : 'transition-[width] duration-[350ms] ease-[cubic-bezier(0.16,1,0.3,1)]'
              } ${
                isRightPanelVisible ? '' : 'w-10'
              }`}
              aria-busy="true"
            />
          }
        >
          <WorkspaceDrawer
            width={panelWidths.explorer}
            isMobile={isMobile}
            isResizing={activeResizer === 'explorer'}
            isPinned={isRightPanelPinned}
            onTogglePin={() => setIsRightPanelPinned((prev) => !prev)}
            onResizeStart={handleRightResizeStart}
            className={
              isMobile
                ? (mobileTab === 'explorer' ? '' : '!hidden')
                : ''
            }
            files={files}
            currentFile={currentActiveFile}
            onSelectFile={(fname) => {
              handleOpenFile(fname);
              if (isMobile) setMobileTab('editor');
            }}
            onCreateFile={handleCreateNewFile}
            onDeleteFile={handleDeleteFile}
            onRenameFile={handleRenameFile}
            onOpenSSOTModal={handleOpenSSOTGeneratorModal}
            onOpenDriftModal={() => setIsSsotAuditorOpen(true)}
            isOpen={isMobile || isRightPanelVisible}
            onToggleOpen={() => toggleRightPanel()}
            sessions={sessions}
            activeSessionId={activeSessionId}
            onSelectSession={handleSelectSession}
            onCreateSession={handleCreateNewSession}
            onDeleteSession={(sId) => requestDeleteSession(sId)}
            onRenameSession={handleRenameProject}
            fileFolders={fileFolders}
            isCurrentFileDirty={isCurrentFileDirty}
            searchQuery={searchQuery}
            onSearchQueryChange={setSearchQuery}
            openFolders={openFolders}
            onToggleFolder={(folderKey) =>
              setOpenFolders((prev) => ({
                ...prev,
                [folderKey]: !(prev[folderKey] ?? true),
              }))
            }
            googleUser={googleUser}
            onOpenGoogleDrive={handleOpenGoogleDrive}
            onOpenWorkspaceModal={() => setIsWorkspaceModalOpen(true)}
            githubConfig={githubConfig}
            githubSyncStatus={githubSyncStatus}
            docFileInputRef={docFileInputRef}
            onImportDocumentFiles={handleImportDocumentFiles}
            onContextMenu={handleOpenFileTreeContextMenu}
            onSendReferenceToOmnibar={handleContextMenuSendReference}
          />
        </React.Suspense>

      </main>

      {isMobile && (
        <nav
          id="mobile-bottom-dock"
          className="h-13 shrink-0 bg-[var(--bg-main)] season-shell border-t border-white/[0.07] flex items-center justify-around z-40 select-none pb-[env(safe-area-inset-bottom)]"
        >
          {([
            { id: 'chat', label: '대화' },
            { id: 'editor', label: '문서' },
            { id: 'explorer', label: '파일' },
          ] as const).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMobileTab(tab.id)}
              className={`relative flex-1 h-full text-xs transition-colors cursor-pointer ${
                mobileTab === tab.id
                  ? 'text-[var(--accent-primary)] font-medium'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
              }`}
            >
              {mobileTab === tab.id && (
                <span className="nav-active-rail absolute top-0 left-3 right-3 h-[2px] rounded-full pointer-events-none" />
              )}
              {tab.label}
            </button>
          ))}
        </nav>
      )}

      {/* Global Bottom Status Bar - Clean Workspace Path Display */}
      <footer className="h-6 bg-[var(--bg-activity)] season-shell border-t border-[var(--border-hairline)] px-3 flex items-center justify-between text-[11px] tabular-nums text-[var(--text-muted)] font-mono shrink-0 select-none z-30">
        <div className="flex items-center gap-3 min-w-0 overflow-hidden">
          <button
            type="button"
            onClick={() => setIsWorkspaceModalOpen(true)}
            className="flex items-center gap-1.5 text-[var(--text-muted)] hover:text-[var(--text-main)] transition cursor-pointer shrink-0 truncate group"
            title={`클릭하여 프로젝트 폴더 연결 및 관리 열기 (${getCurrentDisplayPath()})`}
          >
            <Folder className="w-3.5 h-3.5 text-[var(--accent-primary)]/80 shrink-0" />
            <span className="text-[var(--text-tertiary)]">프로젝트:</span>
            <span className="font-medium text-[var(--text-main)] group-hover:text-[var(--accent-primary)] truncate transition-colors">
              {getCurrentDisplayPath()}
            </span>
          </button>
        </div>

        <div className="flex items-center gap-3 shrink-0 text-[var(--text-secondary)] text-[11px] font-mono tabular-nums">
          {/* Local AI Resource Monitor (VRAM & CPU indicator) - rendered only for webllm or local-pc */}
          {(activeAiEngineProvider === 'webllm' || activeAiEngineProvider === 'local-pc') && (
            <>
              <React.Suspense fallback={null}>
              <LocalAiResourceMonitor
                endpoint={localEndpointAddress}
                isGenerating={isAiLoading}
                activeModel={selectedModel}
                provider={activeAiEngineProvider}
                activeProvider={activeAiEngineProvider}
                variant="statusbar"
                onOpenSettings={() => {
                  setPreferencesInitialTab('ai-engine');
                  setIsPreferencesModalOpen(true);
                }}
              />
              </React.Suspense>
              <span className="text-[var(--text-tertiary)]/50">|</span>
            </>
          )}

          {currentActiveFile && (
            <>
              <button
                type="button"
                onClick={() => setIsSsotAuditorOpen(true)}
                className="px-1.5 rounded hover:bg-white/[0.06] text-[var(--text-secondary)] hover:text-[var(--text-main)] transition cursor-pointer"
                title="문서 적합성 검사 열기"
                aria-label={`문서 적합성 검사 열기, 불일치 ${ssotIssueCount}건`}
              >
                문제 {ssotIssueCount}
              </button>
              <span className="text-[var(--text-tertiary)]/50">|</span>
            </>
          )}

          {/* Active AI Model Indicator */}
          <button
            type="button"
            onClick={() => {
              setPreferencesInitialTab('ai-engine');
              setIsPreferencesModalOpen(true);
            }}
            className="text-[var(--text-secondary)] flex items-center hover:text-[var(--text-main)] transition cursor-pointer focus:outline-none"
            title="클릭하여 AI 엔진 및 엔드포인트 설정 열기"
          >
            <span className="truncate max-w-[160px]">{selectedModel}</span>
          </button>

          {/* API Key Status (shown only when missing) */}
          {aiEngineStatus.label === 'API 키 필요' && (
            <>
              <span className="text-[var(--text-tertiary)]/50">|</span>
              <button
                type="button"
                onClick={() => {
                  setPreferencesInitialTab('ai-engine');
                  setIsPreferencesModalOpen(true);
                }}
                className="text-[var(--accent-primary)] hover:opacity-80 transition cursor-pointer focus:outline-none"
                title="클릭하여 API 키 설정 열기"
              >
                {aiEngineStatus.label}
              </button>
            </>
          )}

          {currentActiveFile && (
            <>
              <span className="text-[var(--text-tertiary)]/50">|</span>
              <span className="text-[var(--text-secondary)]">
                줄 {(editorContent || '').split('\n').length} · 글자 {(editorContent || '').length}
              </span>
            </>
          )}
        </div>
      </footer>

      {/* Centralized App Modal Orchestrator */}
      <React.Suspense fallback={null}>
      <AppModalOrchestrator
        // Confirmation Dialogs
        pendingAction={pendingAction}
        onCancelPendingAction={() => setPendingAction(null)}
        onProceedPendingAction={() => {
          const action = pendingAction;
          setPendingAction(null);
          if (action) action();
        }}
        // 파일 삭제 확인
        deleteConfirmFile={deleteConfirmFile}
        onCancelDeleteFile={() => setDeleteConfirmFile(null)}
        onExecuteDeleteFile={executeDeleteFile}
        // 폴더 삭제 확인
        deleteConfirmFolder={deleteConfirmFolder}
        onCancelDeleteFolder={() => setDeleteConfirmFolder(null)}
        onExecuteDeleteFolder={executeDeleteFolder}
        deleteConfirmSession={deleteConfirmSession}
        onCancelDeleteSession={() => setDeleteConfirmSession(null)}
        onExecuteDeleteSession={executeDeleteSession}

        // Trash Modal
        isTrashOpen={isTrashOpen}
        onCloseTrash={() => setIsTrashOpen(false)}
        trashSessions={trashSessions}
        onRestoreSession={handleRestoreSession}
        onPermanentDeleteSession={handlePermanentDeleteSession}
        onEmptyTrash={handleEmptyTrash}

        // Shortcuts & About Modals
        isShortcutsModalOpen={isShortcutsModalOpen}
        onCloseShortcuts={() => setIsShortcutsModalOpen(false)}
        isAboutModalOpen={isAboutModalOpen}
        onCloseAbout={() => setIsAboutModalOpen(false)}

        // Event Manager Modal
        isEventManagerOpen={isEventManagerOpen}
        onCloseEventManager={() => setIsEventManagerOpen(false)}
        activeSessionTitle={activeSession?.title}
        projectEvents={projectEvents}
        eventFilter={eventFilter}
        onFilterChange={setEventFilter}
        isExtractingEvents={isExtractingEvents}
        onExtractEvents={() => handleExtractEventsWithAi(activeSession?.title)}
        onExportEventsToEditor={handleExportEventsToEditor}
        onExportEventsIcs={handleExportEventsIcs}
        newEventTitle={newEventTitle}
        onNewEventTitleChange={setNewEventTitle}
        newEventDate={newEventDate}
        onNewEventDateChange={setNewEventDate}
        newEventType={newEventType}
        onNewEventTypeChange={setNewEventType}
        newEventPriority={newEventPriority}
        onNewEventPriorityChange={setNewEventPriority}
        newEventNotes={newEventNotes}
        onNewEventNotesChange={setNewEventNotes}
        onAddEvent={handleAddProjectEvent}
        onToggleEventCompleted={handleToggleEventCompleted}
        onDeleteEvent={handleDeleteProjectEvent}

        // New File Modal
        isNewFileModalOpen={isNewFileModalOpen}
        onCloseNewFile={() => setIsNewFileModalOpen(false)}
        newFileNameInput={newFileNameInput}
        onNewFileNameChange={setNewFileNameInput}
        newFileFolderTarget={newFileFolderTarget}
        onNewFileFolderChange={setNewFileFolderTarget}
        sessions={sessions}
        onConfirmCreateNewFile={handleConfirmCreateNewFile}
        newFileInputRef={newFileInputRef}

        // Google Drive SSOT Picker
        isGdrivePickerOpen={isGdrivePickerOpen}
        onCloseGdrivePicker={() => setIsGdrivePickerOpen(false)}
        gdriveSsotFolder={gdriveSsotFolder}
        onSelectGdriveFolder={(folder) => {
          setGdriveSsotFolder(folder);
          setWorkspaceRootType('gdrive');
          localStorage.setItem('aipodium_workspace_root_type', 'gdrive');
        }}
        onOpenFileGdrive={(openedName, content) => {
          setFiles((prev) => ({ ...prev, [openedName]: content }));
          setCurrentActiveFile(openedName);
          setFileName(openedName);
          setEditorContent(content);
          if (!openTabs.includes(openedName)) {
            setOpenTabs((prev) => [...prev, openedName]);
          }
        }}
        gdrivePickerTab={gdrivePickerTab}
        currentEditorContent={editorContent}
        currentEditorFileName={fileName || currentActiveFile}
        googleUser={googleUser}
        onGoogleSignIn={async () => {
          await handleGoogleSignIn();
        }}
        onGoogleSignOut={handleGoogleSignOut}

        // Google Account Modal
        isGoogleAccountModalOpen={isGoogleAccountModalOpen}
        onCloseGoogleAccount={() => setIsGoogleAccountModalOpen(false)}

        // GitHub Integration Modal
        isGithubModalOpen={isGithubModalOpen}
        onCloseGithubModal={() => setIsGithubModalOpen(false)}
        githubConfig={githubConfig}
        currentUser={currentUser}
        currentActiveFile={currentActiveFile}
        editorContent={editorContent}
        onOpenGoogleAccountFromGithub={() => {
          setIsGithubModalOpen(false);
          setIsGoogleAccountModalOpen(true);
        }}
        onDisconnectGithub={() => {
          setGithubConfig(null);
          try {
            sessionStorage.removeItem('aipodium_github_config');
            localStorage.removeItem('aipodium_github_config');
            localStorage.removeItem('aipodium_github_meta');
            removeEncryptedGithubPat();
          } catch {}
          setWorkspaceRootType('local');
          localStorage.setItem('aipodium_workspace_root_type', 'local');
          setIsGithubModalOpen(false);
          showToast(translateMessage('m118'), 'info');
        }}
        onSaveGithub={async (config, pulledData) => {
          setGithubConfig(config);
          try {
            sessionStorage.setItem('aipodium_github_config', JSON.stringify(config));
            localStorage.removeItem('aipodium_github_config');
            const safeMeta = {
              repo: config.repo,
              branch: config.branch,
              owner: config.owner,
              useCustomCommitMessage: config.useCustomCommitMessage,
              customCommitMessage: config.customCommitMessage,
            };
            localStorage.setItem('aipodium_github_meta', JSON.stringify(safeMeta));
            await saveEncryptedGithubPat(config.token);
          } catch {}
          setWorkspaceRootType('github');
          localStorage.setItem('aipodium_workspace_root_type', 'github');

          setActiveWorkspace({
            id: `github-${config.repo}`,
            name: config.repo,
            type: 'github',
            status: 'connected',
            fileCount: pulledData?.count || Object.keys(files).length,
            lastSynced: new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' }),
            githubRepo: config.repo,
            githubOwner: config.owner,
            githubBranch: config.branch,
          });

          if (pulledData && pulledData.count > 0) {
            setFiles((prev) => ({ ...prev, ...pulledData.files }));
            setFileFolders((prev) => ({ ...prev, ...pulledData.fileFolders }));
            const firstFile = Object.keys(pulledData.files)[0];
            if (firstFile) {
              setCurrentActiveFile(firstFile);
              setFileName(firstFile);
              setEditorContent(pulledData.files[firstFile]);
            }
            showToast(translateMessage('m119', config.repo, pulledData.count), 'success');
          } else {
            showToast(translateMessage('m120', config.repo));
          }
          setIsGithubModalOpen(false);
        }}

        // Prompt Library Modal
        isPromptLibraryModalOpen={isPromptLibraryModalOpen}
        onClosePromptLibrary={() => setIsPromptLibraryModalOpen(false)}
        effectivePrompts={effectivePrompts}
        onSavePrompts={(updatedPrompts) => {
          const updated = { ...preferences, customPrompts: updatedPrompts };
          setPreferences(updated);
          saveSafePreferences(updated);
          try {
            localStorage.setItem('aipodium_custom_prompts', JSON.stringify(updatedPrompts));
          } catch {}
        }}
        onApplyPromptFromLibrary={(promptBody) => {
          const matched: PromptTemplate = effectivePrompts.find((p) => p.body === promptBody) || {
            id: 'temp',
            title: '프롬프트',
            description: '',
            body: promptBody
          };
          handleInstantInjectPrompt(matched);
          setIsPromptLibraryModalOpen(false);
        }}

        // Preferences Modal
        isPreferencesModalOpen={isPreferencesModalOpen}
        onClosePreferences={() => setIsPreferencesModalOpen(false)}
        preferencesInitialTab={preferencesInitialTab}
        preferences={preferences}
        apiKeys={apiKeys}
        onSavePreferences={(prefs) => {
          setPreferences(prefs);
          setSelectedModel(prefs.defaultModel);
          if (auth?.setDefaultModel) {
            auth.setDefaultModel(prefs.defaultModel);
          }
          if (prefs.roleModels) {
            setRoleModels(prefs.roleModels);
            try {
              localStorage.setItem('aipodium_ai_role_models', JSON.stringify(prefs.roleModels));
            } catch {}
          }
          if (prefs.apiKeys) {
            setApiKeys((prev) => ({ ...prev, ...prefs.apiKeys }));
            auth.setApiKeys(prefs.apiKeys);
          }
          if (prefs.ghostWriterLevel) {
            setGhostWriterLevel(prefs.ghostWriterLevel);
          }
          if (prefs.ghostWriterModel) {
            setGhostWriterModel(prefs.ghostWriterModel);
          }
          saveSafePreferences(prefs);
        }}
        onOpenRoleAssignmentFromPrefs={() => setIsAiRoleModalOpen(true)}
        onApplyPromptFromPrefs={(promptBody) => {
          setChatInput(promptBody);
          setIsPreferencesModalOpen(false);
          setTimeout(() => {
            chatInputRef.current?.focus();
          }, 100);
        }}
        ghostWriterModelOptions={ghostWriterModelOptions}
        dynamicProviderModels={dynamicProviderModels}
        onUpdateDynamicModels={(vendor, models) => {
          setDynamicProviderModels((prev) => ({
            ...prev,
            [vendor]: models
          }));
        }}
        provider={provider}
        onSelectProvider={handleProviderSelect}
        selectedModel={selectedModel}
        onSelectModel={handleSelectModel}
        cloudApiKey={cloudApiKey}
        onUpdateApiKey={setCloudApiKey}
        localEndpointAddress={localEndpointAddress}
        onUpdateEndpoint={setLocalEndpointAddress}
        isVerified={isVerified}
        onVerify={handleVerify}
        isVerifying={isVerifying}
        aiParameters={aiParameters}
        onSaveAiParameters={setAiParameters}
        onUpdateDiscoveredModels={setDiscoveredLocalModels}
        discoveredLocalModels={discoveredLocalModels}
        onWipeAllData={handleWipeAllData}
        workspaceRootType={workspaceRootType}
        onOpenGoogleDriveFromPrefs={() => handleOpenGoogleDrive('open')}
        onOpenGithubFromPrefs={() => handleOpenGithubModal()}

        // SSOT Generator Modal
        isSSOTGeneratorModalOpen={isSSOTGeneratorModalOpen}
        onCloseSSOTGenerator={() => setIsSSOTGeneratorModalOpen(false)}
        ssotGeneratorInitialFolder={ssotGeneratorInitialFolder}
        availableChatModels={availableChatModels}
        files={files}
        fileFolders={fileFolders}
        activeSessionId={activeSessionId}
        onGenerateSSOT={(config) => handleGenerateSSOTDocument(config)}
        onQuickDefaultModel={handleQuickDefaultModel}
        getModelDisplayName={getModelDisplayName}

        // Workspace Connection Modal
        isWorkspaceModalOpen={isWorkspaceModalOpen}
        onCloseWorkspaceModal={() => setIsWorkspaceModalOpen(false)}
        activeWorkspace={activeWorkspace}
        onSelectActiveWorkspace={handleSelectActiveWorkspace}
        onAddNewNoteTab={handleAddNewNoteTab}
        onImportDocumentFiles={handleImportDocumentFiles}
        onOpenFileFromWorkspace={(name, content) => {
          setFiles((prev) => ({ ...prev, [name]: content }));
          setFileFolders((prev) => ({ ...prev, [name]: 'Opened Files' }));
          setCurrentActiveFile(name);
          setFileName(name);
          setEditorContent(content);
          if (!openTabs.includes(name)) {
            setOpenTabs((prev) => [...prev, name]);
          }
        }}
        onOpenSSOTGeneratorFromWorkspace={() => setIsSSOTGeneratorModalOpen(true)}
        onOpenSettingsFromWorkspace={(tab) => {
          setIsWorkspaceModalOpen(false);
          setPreferencesInitialTab(tab || 'integrations');
          setIsPreferencesModalOpen(true);
        }}

        // Document Converter Modal
        isDocConverterModalOpen={isDocConverterModalOpen}
        onCloseDocConverterModal={() => setIsDocConverterModalOpen(false)}
        docConversionResult={docConversionResult}
        onConfirmDocumentConversion={handleConfirmDocumentConversion}
        renderMarkdownToHtml={renderMarkdownToHtml}

        // Save Untitled Modal
        isSaveUntitledModalOpen={isSaveUntitledModalOpen}
        onCloseSaveUntitledModal={() => setIsSaveUntitledModalOpen(false)}
        onConfirmSaveUntitled={handleConfirmSaveUntitled}

        // Council of Critics Modal
        isCouncilModalOpen={isCouncilModalOpen}
        onCloseCouncilModal={() => setIsCouncilModalOpen(false)}
        roleModels={roleModels}
        onApplyCriticRevisions={(revised) => {
          handleEditorChange(revised);
          showToast(translateMessage('m121'));
        }}
        onJumpToLine={handleJumpToLine}

        // AI Role Assignment Modal
        isAiRoleModalOpen={isAiRoleModalOpen}
        onCloseAiRoleModal={() => setIsAiRoleModalOpen(false)}
        onSaveRoleModels={handleSaveRoleModels}
        onOpenAiEngineSettingsFromRoles={() => {
          setIsAiRoleModalOpen(false);
          setPreferencesInitialTab('ai-engine');
          setIsPreferencesModalOpen(true);
        }}

        // Ghost Diff Modal
        diffModalData={diffModalData}
        onCloseDiffModal={() => setDiffModalData(null)}
        onApplyDiffRevisions={(newContent) => {
          handleEditorChange(newContent);
          showToast(translateMessage('m122'));
          setDiffModalData(null);
        }}
        onAppendDiffRevisions={(contentToAppend) => {
          handleSendToEditor(contentToAppend);
          setDiffModalData(null);
        }}

        // AI Engine Onboarding Modal
        isEngineOnboardingOpen={isEngineOnboardingOpen}
        onCloseEngineOnboarding={() => setIsEngineOnboardingOpen(false)}
        webllmProgress={webllmProgress}
        onStartWebLlmDownload={handleStartWebLlmDownload}
        onCompleteEngineOnboarding={(engine, key) => {
          if (engine === 'cloud') {
            setProvider('cloud');
            if (key) {
              setCloudApiKey(key);
              authService.saveEncryptedApiKey(key).catch(() => {});
            }
            setSelectedModel('gemini-2.5-flash');
            setRoleModels((prev) => ({ ...prev, chat: 'gemini-2.5-flash' }));
            showToast(translateMessage('m123'));
          } else if (engine === 'ollama') {
            setProvider('local-pc');
            setIsVerified(true);
            triggerFetchOllamaTags();
            showToast(translateMessage('m124'));
          } else if (engine === 'webllm') {
            setProvider('local-pc');
            setSelectedModel(WEB_LLM_MODEL_ID);
            setRoleModels((prev) => ({ ...prev, chat: WEB_LLM_MODEL_ID }));
            if (!webllmProgress.isReady && !webllmProgress.isLoading) {
              handleStartWebLlmDownload();
            }
            showToast(translateMessage('m125'));
          }
        }}

        // Toast
        onToast={showToast}
      />
      </React.Suspense>

      {/* File Tree Context Menu (Right Click) */}
      <FileTreeContextMenu
        isOpen={fileTreeContextMenu.isOpen}
        x={fileTreeContextMenu.x}
        y={fileTreeContextMenu.y}
        target={fileTreeContextMenu.target}
        onClose={handleCloseFileTreeContextMenu}
        onNewFile={handleContextMenuNewFile}
        onNewFolder={handleContextMenuNewFolder}
        onRename={handleContextMenuRename}
        onDelete={handleContextMenuDelete}
        onCopyPath={handleContextMenuCopyPath}
        onOpenSSOTGenerator={handleContextMenuSSOT}
        onSendReferenceToOmnibar={handleContextMenuSendReference}
      />

      {/* Visual Toast Notification Popup */}
      <Toast toast={toast} onClose={closeToast} />

      {/* Offline Status Toast Indicator */}
      <OfflineIndicator />

    </div>
  );
}
