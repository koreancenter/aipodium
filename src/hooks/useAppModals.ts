import { useCallback, useState } from 'react';
import type { PreferencesTab } from '../types/preferences';

interface DiffModalData {
  isOpen: boolean;
  proposedContent: string;
  title?: string;
  sourceLabel?: string;
}

export function useAppModals() {
  const [isAiRoleModalOpen, setIsAiRoleModalOpen] = useState(false);
  const [isPreferencesModalOpen, setIsPreferencesModalOpen] = useState(false);
  const [preferencesInitialTab, setPreferencesInitialTab] = useState<PreferencesTab>('ai');
  const [isPromptLibraryModalOpen, setIsPromptLibraryModalOpen] = useState(false);
  const [isShortcutsModalOpen, setIsShortcutsModalOpen] = useState(false);
  const [isAboutModalOpen, setIsAboutModalOpen] = useState(false);
  const [isNewFileModalOpen, setIsNewFileModalOpen] = useState(false);
  const [newFileNameInput, setNewFileNameInput] = useState('');
  const [newFileFolderTarget, setNewFileFolderTarget] = useState('');
  const [isWorkspaceModalOpen, setIsWorkspaceModalOpen] = useState(false);
  const [isDocConverterModalOpen, setIsDocConverterModalOpen] = useState(false);
  const [isGdrivePickerOpen, setIsGdrivePickerOpen] = useState(false);
  const [gdrivePickerTab, setGdrivePickerTab] = useState<'open' | 'save' | 'folders'>('open');
  const [isGoogleAccountModalOpen, setIsGoogleAccountModalOpen] = useState(false);
  const [isGithubModalOpen, setIsGithubModalOpen] = useState(false);
  const [isSSOTGeneratorModalOpen, setIsSSOTGeneratorModalOpen] = useState(false);
  const [ssotGeneratorInitialFolder, setSsotGeneratorInitialFolder] = useState('');
  const [isCouncilModalOpen, setIsCouncilModalOpen] = useState(false);
  const [diffModalData, setDiffModalData] = useState<DiffModalData | null>(null);
  const [isSaveUntitledModalOpen, setIsSaveUntitledModalOpen] = useState(false);
  const [isTrashOpen, setIsTrashOpen] = useState(false);

  const handleOpenGithubModal = useCallback(() => {
    setIsGithubModalOpen(true);
  }, []);
  const handleOpenGoogleAccount = useCallback(() => {
    setIsGoogleAccountModalOpen(true);
  }, []);
  const handleOpenGoogleDrive = useCallback((tab: 'open' | 'save' | 'folders' = 'open') => {
    setGdrivePickerTab(tab);
    setIsGdrivePickerOpen(true);
  }, []);
  const handleOpenSSOTGeneratorModal = (folder = '') => {
    setSsotGeneratorInitialFolder(folder);
    setIsSSOTGeneratorModalOpen(true);
  };

  return {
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
  };
}
