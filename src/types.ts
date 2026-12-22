export interface FileNode {
  name: string;
  content: string;
}

export interface FileTreeFolder {
  name: string;
  files: FileNode[];
  isOpen: boolean;
}

export interface ChatAttachment {
  id: string;
  name: string;
  type: 'image' | 'file' | 'link';
  size: string;
  url?: string;
  content?: string;
  parsedMarkdown?: string;
  isParsing?: boolean;
}

export interface ChatActionButton {
  label: string;
  actionType: 'open-settings-ai' | 'insert-editor';
  payload?: string;
}

export type EditorSelectionBlockType = 'table' | 'heading' | 'codeBlock' | 'paragraph';

export interface EditorSelectionContext {
  text: string;
  fileName?: string;
  mode?: 'wysiwyg' | 'vibe-canvas' | 'edit' | 'split' | 'preview';
  from?: number;
  to?: number;
  startOffset?: number;
  endOffset?: number;
  blockType?: EditorSelectionBlockType;
  autoExpand?: boolean;
  updatedAt: number;
}

export interface RewriteVersionSnapshot {
  id: string;
  label?: string;
  text: string;
  createdAt: number;
  isOriginal?: boolean;
}

export interface RewriteHistoryMetadata {
  originalText: string;
  rewrittenText?: string;
  fileName?: string;
  startOffset?: number;
  endOffset?: number;
  appliedCount?: number;
  lastAppliedText?: string;
  revertedAt?: number;
  versions?: RewriteVersionSnapshot[];
}

export interface SessionRewriteHistoryItem {
  id: string;
  sessionId?: string;
  msgId?: string;
  source: 'chat' | 'inline';
  prompt?: string;
  originalText: string;
  rewrittenText: string;
  lastAppliedText?: string;
  fileName?: string;
  startOffset?: number;
  endOffset?: number;
  appliedCount?: number;
  revertedAt?: number;
  createdAt: number;
  timestamp: string;
  model?: string;
  isStreaming?: boolean;
  versions?: RewriteVersionSnapshot[];
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'ai';
  text: string;
  timestamp: string;
  model?: string;
  attachments?: ChatAttachment[];
  selectionContext?: {
    text: string;
    fileName?: string;
  };
  rewriteHistory?: RewriteHistoryMetadata;
  translatedText?: string;
  originalText?: string;
  rewrittenText?: string;
  isApplied?: boolean;
  ghostWriterLevel?: string;
  isStreaming?: boolean;
  isThinking?: boolean;
  thinking?: string;
  thinkingDuration?: number;
  showOnboardingChips?: boolean;

  actionButtons?: ChatActionButton[];
  tokens?: {
    prompt: number;
    completion: number;
    total: number;
    costEstimate?: string;
  };
  groundingSources?: {
    title: string;
    url: string;
  }[];
}

export type EditorViewMode = 'wysiwyg' | 'vibe-canvas' | 'markdown';

export interface ChatSession {
  id: string;
  title: string;
  createdAt: string;
  deletedAt?: string;
  messages: ChatMessage[];
  rewriteHistory?: SessionRewriteHistoryItem[];
  fileName?: string;
  editorContent?: string;
  editorTab?: 'wysiwyg' | 'vibe-canvas' | 'markdown' | 'edit' | 'split' | 'preview';
}

export interface ProjectEvent {
  id: string;
  title: string;
  date: string;
  type: 'milestone' | 'meeting' | 'deadline' | 'task';
  priority: 'high' | 'medium' | 'low';
  completed: boolean;
  notes?: string;
}

export interface MentionItem {
  id: string;
  type: 'folder' | 'file';
  name: string;
  detail: string;
  folder?: string;
  path?: string;
}

export type GhostWriterLevel = 'off' | '100' | '70' | '50' | '30';

export interface ToastInfo {
  message: string;
  type?: 'success' | 'warn' | 'info' | 'error';
}

export type MenuType = 'file' | 'edit' | 'view' | 'ssot' | 'pdf' | 'settings' | 'ai' | 'window' | 'help' | null;

export interface RecentAiChange {
  file: string;
  source: string;
  timestamp: string;
  preview: string;
}

export const FOLLOW_CHAT_MODEL_ID = '__follow_chat__';

export interface AiRoleModels {
  chat: string;        // 대화 및 질의
  ghostWriter: string; // 인라인 보조
  architect: string;   // 기획 및 종합
  ssot: string;        // SSOT 생성
  critic: string;      // 품질 검수 및 감사
}

export const DEFAULT_AI_ROLE_MODELS: AiRoleModels = {
  chat: 'gemini-2.5-flash',
  ghostWriter: FOLLOW_CHAT_MODEL_ID,
  architect: 'gemini-2.5-pro',
  ssot: 'gemini-2.5-pro',
  critic: 'gemini-2.5-pro'
};

export function resolveInlineAssistModel(
  roleModels: Partial<AiRoleModels> | undefined,
  chatModel: string
): string {
  const configured = (roleModels?.ghostWriter || '').trim();
  if (!configured || configured === FOLLOW_CHAT_MODEL_ID) {
    return (chatModel || '').trim() || 'gemini-2.5-flash';
  }
  return configured;
}

// ==========================================
// Decoupled Storage, Security & Auth Types
// ==========================================

export interface EncryptedApiKeyPayload {
  ciphertext: string;
  iv: string;
  salt: string;
  hasUserSecret?: boolean;
  version?: number;
  createdAt?: string;
}

export type WorkspaceStorageType = 'local' | 'remote' | 'indexeddb' | 'gdrive' | 'github';

export interface ActiveWorkspace {
  id: string;
  name: string;
  type: WorkspaceStorageType;
  path?: string;
  status: 'connected' | 'offline' | 'syncing';
  lastSynced?: string;
  fileCount: number;
  remoteUrl?: string;
  remoteToken?: string;
  vaultId?: string;
  isReadOnly?: boolean;
  gdriveFolderId?: string;
  gdriveFolderName?: string;
  githubRepo?: string;
  githubOwner?: string;
  githubBranch?: string;
}

export interface StoredVaultItem {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  fileCount: number;
}

export interface PurgeGuestSessionOptions {
  resetToSampleWorkspace?: boolean;
  onClearKeys?: () => void;
  onClearStorage?: () => Promise<void> | void;
}

export interface SyncDocumentToGithubOptions {
  owner: string;
  repo: string;
  branch?: string;
  token: string;
  filePath: string;
  content: string;
  commitMessage?: string;
  onToast?: (message: string, type?: 'success' | 'info' | 'warn' | 'error') => void;
}

export interface SyncDocumentToGithubResult {
  success: boolean;
  sha?: string;
  conflict?: boolean;
  conflictFileName?: string;
  remoteContent?: string;
  error?: string;
}

export interface PullDocumentsFromGithubOptions {
  owner: string;
  repo: string;
  branch?: string;
  token: string;
  onToast?: (message: string, type?: 'success' | 'info' | 'warn' | 'error') => void;
}

export interface PullDocumentsResult {
  files: Record<string, string>;
  fileFolders: Record<string, string>;
  count: number;
}

export interface ExecuteAiOptions {
  vendor?: string;
  userSecret?: string;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  avatar?: string;
  provider: 'google' | 'github' | 'apikey' | 'local' | 'guest';
  role?: string;
  apiKeyMasked?: string;
  githubRepo?: string;
  createdAt: string;
  isGuest?: boolean;
}

export interface GithubConfig {
  token: string;
  repo: string; // e.g. "owner/repo"
  owner?: string;
  branch: string;
  pullOnConnect?: boolean;
  autoCommit?: boolean;
  useCustomCommitMessage?: boolean;
  customCommitMessage?: string;
}
