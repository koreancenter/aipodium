import { useEffect, type RefObject } from 'react';
import type { ChatSession } from '../types';
import { saveHybridStorage, STORAGE_KEYS } from '../services/indexedDbService';
import { encryptObjectWithVaultKey, encryptWithVaultKey } from '../utils/securityCrypto';

interface WorkspaceDocumentsOptions {
  sessions: ChatSession[];
  activeSessionId: string;
  trashSessions: ChatSession[];
  editorContent: string;
  currentActiveFile: string;
  files: Record<string, string>;
  fileFolders: Record<string, string>;
  openTabs: string[];
  isLocked: boolean;
  isGuest?: boolean;
  autoSaveTimerRef: RefObject<NodeJS.Timeout | null>;
  isStorageWriteBlockedRef: RefObject<boolean>;
  activeVaultKeyRef: RefObject<string | null>;
}

export function useWorkspaceDocuments({
  sessions,
  activeSessionId,
  trashSessions,
  editorContent,
  currentActiveFile,
  files,
  fileFolders,
  openTabs,
  isLocked,
  isGuest = false,
  autoSaveTimerRef,
  isStorageWriteBlockedRef,
  activeVaultKeyRef,
}: WorkspaceDocumentsOptions) {
  useEffect(() => {
    if (isLocked || isGuest || isStorageWriteBlockedRef.current) {
      return;
    }

    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
    }

    autoSaveTimerRef.current = setTimeout(async () => {
      if (isLocked || isGuest || isStorageWriteBlockedRef.current) {
        return;
      }

      try {
        const vaultKey = activeVaultKeyRef.current;
        if (vaultKey) {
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
            encryptObjectWithVaultKey(sessions, vaultKey),
            encryptWithVaultKey(activeSessionId || '', vaultKey),
            encryptObjectWithVaultKey(trashSessions, vaultKey),
            encryptWithVaultKey(editorContent || '', vaultKey),
            encryptWithVaultKey(currentActiveFile || '', vaultKey),
            encryptObjectWithVaultKey(files, vaultKey),
            encryptObjectWithVaultKey(fileFolders, vaultKey),
            encryptObjectWithVaultKey(openTabs, vaultKey)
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
        } else {
          await Promise.all([
            saveHybridStorage(STORAGE_KEYS.SESSIONS, sessions),
            saveHybridStorage(STORAGE_KEYS.ACTIVE_SESSION_ID, activeSessionId),
            saveHybridStorage(STORAGE_KEYS.TRASH_SESSIONS, trashSessions),
            saveHybridStorage(STORAGE_KEYS.EDITOR_CONTENT, editorContent),
            saveHybridStorage(STORAGE_KEYS.ACTIVE_FILE, currentActiveFile),
            saveHybridStorage(STORAGE_KEYS.FILES, files),
            saveHybridStorage(STORAGE_KEYS.FILE_FOLDERS, fileFolders),
            saveHybridStorage(STORAGE_KEYS.OPEN_TABS, openTabs)
          ]);
        }
      } catch (err) {
        console.warn('Auto-save storage engine warning:', err);
      }
    }, 400);

    return () => {
      if (autoSaveTimerRef.current) {
        clearTimeout(autoSaveTimerRef.current);
        autoSaveTimerRef.current = null;
      }
    };
  }, [sessions, activeSessionId, trashSessions, editorContent, files, currentActiveFile, fileFolders, openTabs, isLocked, isGuest]);
}
