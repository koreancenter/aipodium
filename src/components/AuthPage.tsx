import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  Cpu,
  Layers,
  Lock,
  Unlock,
  KeyRound,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  Copy,
  Check,
  LifeBuoy,
  X,
  AlertTriangle,
  RotateCcw,
  ChevronDown,
  ChevronUp,
  ArrowRight,
  FileCheck2,
  Sparkles,
  BookOpen,
  FileText,
  MessageSquare,
  GitCompare,
  WifiOff,
  FolderOpen,
  User,
  UserPlus
} from 'lucide-react';
import { authService, AuthUser } from '../services/authService';
import { PolicyType } from './PolicyModal';
import { AcademicDisclaimerModal } from './AcademicDisclaimerModal';
import { PrivacyPolicyModal } from './PrivacyPolicyModal';
import { TermsOfServiceModal } from './TermsOfServiceModal';
import { AboutModal } from './modals/AboutModal';
import { BaseModal } from './ui/BaseModal';
import {
  hashMasterPin,
  verifyMasterPin,
  generateMasterRecoveryKey,
  hashRecoveryKey,
  verifyRecoveryKey,
  getLockoutStatus,
  recordFailedAttempt,
  resetFailedAttempts,
  initMasterVault,
  unlockVaultWithPin,
  unlockVaultWithRecoveryKey,
  rekeyVaultWithNewPin,
  purgeVaultKey,
  purgeGuestWorkspaceData,
  generateVaultKey,
  encryptDataWithPasscode,
  copySensitiveWithAutoClear,
  clearSensitiveClipboard,
  LOCAL_PIN_HASH_KEY,
  LOCAL_LOCK_ENABLED_KEY,
  LOCAL_RECOVERY_KEY_HASH,
  LOCAL_VAULT_KEY_PIN_ENC
} from '../utils/securityCrypto';
import { AuthLang } from '../locales/authLocale';
import { useTranslation } from '../context/LanguageContext';

export interface AuthPageProps {
  onAuthenticated: (user: AuthUser, vaultKey?: string) => void;
  onNavigatePublic?: (path: string) => void;
}

export const AuthPage: React.FC<AuthPageProps> = ({ onAuthenticated, onNavigatePublic }) => {
  const { t: dict, language, preference, setPreference } = useTranslation();
  const lang: AuthLang = language === 'ko' ? 'KR' : 'ENG';

  const handleSetLang = (newLang: AuthLang) => {
    setPreference(newLang === 'KR' ? 'ko' : 'en');
  };

  const t = dict.auth;

  // Check if user has an existing Master PIN configured
  const [storedPinHash, setStoredPinHash] = useState<string | null>(() => {
    try {
      return localStorage.getItem(LOCAL_PIN_HASH_KEY);
    } catch {
      return null;
    }
  });

  const [storedRecoveryHash, setStoredRecoveryHash] = useState<string | null>(() => {
    try {
      return localStorage.getItem(LOCAL_RECOVERY_KEY_HASH);
    } catch {
      return null;
    }
  });

  const hasPinConfigured = Boolean(storedPinHash);

  // Mandatory Pre-flight Terms & Conditions Agreement
  const isDisclaimerInitiallyAccepted = () => {
    try {
      return localStorage.getItem('aipodium_disclaimer_accepted') === 'true';
    } catch {
      return false;
    }
  };

  const [agreeApiKey, setAgreeApiKey] = useState(isDisclaimerInitiallyAccepted);
  const [agreeLocalStorage, setAgreeLocalStorage] = useState(isDisclaimerInitiallyAccepted);
  const [agreeAiOutput, setAgreeAiOutput] = useState(isDisclaimerInitiallyAccepted);
  const [isDetailsExpanded, setIsDetailsExpanded] = useState(false);

  const isAllAgreed = agreeApiKey && agreeLocalStorage && agreeAiOutput;

  const handleToggleAllAgreements = () => {
    const nextVal = !isAllAgreed;
    setAgreeApiKey(nextVal);
    setAgreeLocalStorage(nextVal);
    setAgreeAiOutput(nextVal);
  };

  // Scenario A: First-time / No PIN set state
  const [showSetPinForm, setShowSetPinForm] = useState(false);
  const [localAccountName, setLocalAccountName] = useState(() => {
    try {
      return localStorage.getItem('aipodium_local_account_name') || '';
    } catch {
      return '';
    }
  });
  const [newPin, setNewPin] = useState('');
  const [confirmNewPin, setConfirmNewPin] = useState('');
  const [showNewPinPassword, setShowNewPinPassword] = useState(false);

  // Recovery Key Generation Modal (First-time PIN setup)
  const [generatedRecoveryKey, setGeneratedRecoveryKey] = useState<string | null>(null);
  const [hasCopiedRecoveryKey, setHasCopiedRecoveryKey] = useState(false);
  const [confirmedSavedRecoveryKey, setConfirmedSavedRecoveryKey] = useState(false);
  const [pendingPinHash, setPendingPinHash] = useState<string | null>(null);

  // Scenario B: Returning User / Unlock state
  const [enteredPin, setEnteredPin] = useState('');
  const [showUnlockPassword, setShowUnlockPassword] = useState(false);

  // Rate Limiting state
  const [lockoutState, setLockoutState] = useState(() => getLockoutStatus());

  // Recovery Flow state ("Forgot PIN? Use Emergency Master Access Key")
  const [showRecoveryForm, setShowRecoveryForm] = useState(false);
  const [enteredRecoveryKey, setEnteredRecoveryKey] = useState('');
  const [isRecoveryKeyVerified, setIsRecoveryKeyVerified] = useState(false);

  // Emergency Purge confirmation modal (When PIN is forgotten and no recovery key exists)
  const [showPurgeModal, setShowPurgeModal] = useState(false);
  const [purgeInputText, setPurgeInputText] = useState('');
  const [activeShowcaseTab, setActiveShowcaseTab] = useState<'canvas' | 'ssot' | 'local'>('canvas');

  // General feedback state
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Policy Modal state
  const [academicDisclaimerOpen, setAcademicDisclaimerOpen] = useState(false);
  const [privacyPolicyOpen, setPrivacyPolicyOpen] = useState(false);
  const [termsOfServiceOpen, setTermsOfServiceOpen] = useState(false);
  const [openSourceLicensesOpen, setOpenSourceLicensesOpen] = useState(false);

  const openPolicy = (tab: PolicyType) => {
    if (tab === 'disclaimer') {
      setAcademicDisclaimerOpen(true);
    } else if (tab === 'privacy') {
      setPrivacyPolicyOpen(true);
    } else if (tab === 'terms') {
      setTermsOfServiceOpen(true);
    }
  };

  // Timer ticker for rate-limiting lockout window
  useEffect(() => {
    if (!lockoutState.isLockedOut) return;

    const interval = setInterval(() => {
      const updated = getLockoutStatus();
      setLockoutState(updated);
    }, 1000);

    return () => clearInterval(interval);
  }, [lockoutState.isLockedOut]);

  // When AuthPage is loaded without a configured PIN (Scenario A: Guest / First-time user),
  // purge any lingering unencrypted guest workspace data to prevent data leakage between sessions.
  useEffect(() => {
    if (!hasPinConfigured) {
      purgeGuestWorkspaceData().catch((err) => {
        console.warn('Guest workspace cleanup notice:', err);
      });
    }
  }, [hasPinConfigured]);

  // 1. Ephemeral Guest Mode Entry (No data persisted)
  const handleEnterGuestMode = (skipAgreementCheck = false) => {
    if (!skipAgreementCheck && !isAllAgreed) return;
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const user = authService.loginAsGuest(lang === 'KR' ? '게스트' : 'Guest');
      onAuthenticated(user);
    } catch (err: any) {
      setErrorMsg(err?.message || t.openWorkspaceError);
      setIsLoading(false);
    }
  };

  const handleOpenPinSetup = () => {
    if (!isAllAgreed) return;
    try {
      localStorage.setItem('aipodium_disclaimer_accepted', 'true');
    } catch {}
    setShowSetPinForm(true);
    setErrorMsg(null);
  };

  // 2. Stage Master PIN and prompt Emergency Master Access Key
  const handleStageMasterPin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanPin = newPin.trim();
    if (cleanPin.length < 4) {
      setErrorMsg(t.pinLengthError);
      return;
    }

    if (cleanPin !== confirmNewPin.trim()) {
      setErrorMsg(t.pinMismatchError);
      return;
    }

    setIsLoading(true);
    try {
      const pinHash = await hashMasterPin(cleanPin);
      const recoveryKey = generateMasterRecoveryKey();

      setPendingPinHash(pinHash);
      setGeneratedRecoveryKey(recoveryKey);
      setHasCopiedRecoveryKey(false);
      setConfirmedSavedRecoveryKey(false);
      setIsLoading(false);
    } catch (err: any) {
      setErrorMsg(err?.message || t.generateKeyError);
      setIsLoading(false);
    }
  };

  // 3. Confirm and Save Master PIN & Recovery Key Hash
  const handleConfirmRecoveryKeyAndEnter = async () => {
    if (!generatedRecoveryKey || !pendingPinHash) return;

    if (!confirmedSavedRecoveryKey) {
      setErrorMsg(t.confirmRecoverySavedError);
      return;
    }

    setIsLoading(true);
    try {
      const recHash = await hashRecoveryKey(generatedRecoveryKey);

      // Initialize Master Vault Key dual-encrypted by PIN and Recovery Key for Data-at-Rest Encryption
      const vaultKey = await initMasterVault(newPin.trim(), generatedRecoveryKey);

      localStorage.setItem(LOCAL_PIN_HASH_KEY, pendingPinHash);
      localStorage.setItem(LOCAL_RECOVERY_KEY_HASH, recHash);
      localStorage.setItem(LOCAL_LOCK_ENABLED_KEY, 'true');
      localStorage.setItem('aipodium_disclaimer_accepted', 'true');
      const resolvedAccountName = localAccountName.trim() || (lang === 'KR' ? '로컬 계정' : 'Local Account');
      localStorage.setItem('aipodium_local_account_name', resolvedAccountName);

      setStoredPinHash(pendingPinHash);
      setStoredRecoveryHash(recHash);
      setGeneratedRecoveryKey(null);
      setSuccessMsg(t.pinConfiguredSuccess);

      setTimeout(() => {
        const user = authService.loginAsLocalAccount(resolvedAccountName);
        onAuthenticated(user, vaultKey);
      }, 400);
    } catch (err: any) {
      setErrorMsg(err?.message || t.saveSettingsError);
      setIsLoading(false);
    }
  };

  // 4. Copy Recovery Key to Clipboard with 60s Auto-Clear Protection
  const handleCopyRecoveryKey = async () => {
    if (!generatedRecoveryKey) return;
    try {
      const ok = await copySensitiveWithAutoClear(generatedRecoveryKey, 60);
      if (ok) {
        setHasCopiedRecoveryKey(true);
        setTimeout(() => setHasCopiedRecoveryKey(false), 3000);
      }
    } catch {
      // Fallback manual selection
    }
  };

  // 5. Unlock Workspace with PIN (Scenario B)
  const handleUnlockWorkspace = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const currentLockout = getLockoutStatus();
    if (currentLockout.isLockedOut) {
      setLockoutState(currentLockout);
      setErrorMsg(t.lockoutWaitNotice(currentLockout.remainingSeconds));
      return;
    }

    const cleanPin = enteredPin.trim();
    if (!cleanPin) {
      setErrorMsg(t.enterPinError);
      return;
    }

    if (!storedPinHash) {
      handleEnterGuestMode();
      return;
    }

    setIsLoading(true);
    try {
      const isValid = await verifyMasterPin(cleanPin, storedPinHash);
      if (isValid) {
        resetFailedAttempts();

        // Unlock or transparently migrate/initialize Master Vault Key
        let vaultKey = await unlockVaultWithPin(cleanPin);
        if (!vaultKey) {
          vaultKey = generateVaultKey();
          const encByPin = await encryptDataWithPasscode(vaultKey, cleanPin);
          localStorage.setItem(LOCAL_VAULT_KEY_PIN_ENC, encByPin);
        }

        const savedAccountName = (() => {
          try {
            return localStorage.getItem('aipodium_local_account_name') || '';
          } catch {
            return '';
          }
        })();

        setSuccessMsg(t.unlockedSuccess);
        setTimeout(() => {
          const existing = authService.getCurrentUser();
          const user =
            existing && existing.provider !== 'guest'
              ? existing
              : authService.loginAsLocalAccount(savedAccountName || (lang === 'KR' ? '로컬 계정' : 'Local Account'));
          onAuthenticated(user, vaultKey || undefined);
        }, 250);
      } else {
        const updatedLockout = recordFailedAttempt();
        setLockoutState(updatedLockout);
        setIsLoading(false);

        if (updatedLockout.isLockedOut) {
          setErrorMsg(t.lockoutMaxAttemptsNotice(updatedLockout.remainingSeconds));
        } else {
          setErrorMsg(t.incorrectPinNotice(updatedLockout.attempts));
        }
      }
    } catch (err: any) {
      setErrorMsg(err?.message || t.authError);
      setIsLoading(false);
    }
  };

  // 6. Verify Emergency Master Access Key for reset
  const handleVerifyRecoveryKey = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanInput = enteredRecoveryKey.trim();
    if (!cleanInput) {
      setErrorMsg(t.enterRecoveryKeyError);
      return;
    }

    if (!storedRecoveryHash) {
      setErrorMsg(t.noRegisteredAccessKeyError);
      return;
    }

    setIsLoading(true);
    try {
      const isValid = await verifyRecoveryKey(cleanInput, storedRecoveryHash);
      if (isValid) {
        setIsRecoveryKeyVerified(true);
        resetFailedAttempts();
        setSuccessMsg(t.recoveryVerifiedSuccessNotice);
        setIsLoading(false);
      } else {
        setErrorMsg(t.invalidRecoveryKeyError);
        setIsLoading(false);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || t.verificationFailedError);
      setIsLoading(false);
    }
  };

  // 7. Complete PIN Reset with verified Recovery Key
  const handleCompletePinResetWithRecovery = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanPin = newPin.trim();
    if (cleanPin.length < 4) {
      setErrorMsg(t.pinLengthError);
      return;
    }

    if (cleanPin !== confirmNewPin.trim()) {
      setErrorMsg(t.pinMismatchError);
      return;
    }

    setIsLoading(true);
    try {
      const newPinHash = await hashMasterPin(cleanPin);
      const newRecoveryKey = generateMasterRecoveryKey();
      const newRecHash = await hashRecoveryKey(newRecoveryKey);

      let vaultKey = await unlockVaultWithRecoveryKey(enteredRecoveryKey.trim());
      if (!vaultKey) {
        vaultKey = generateVaultKey();
      }
      await rekeyVaultWithNewPin(vaultKey, cleanPin, newRecoveryKey);

      localStorage.setItem(LOCAL_PIN_HASH_KEY, newPinHash);
      localStorage.setItem(LOCAL_RECOVERY_KEY_HASH, newRecHash);
      setStoredPinHash(newPinHash);
      setStoredRecoveryHash(newRecHash);

      // Present the new access key for safe backup
      setGeneratedRecoveryKey(newRecoveryKey);
      setPendingPinHash(newPinHash);
      setShowRecoveryForm(false);
      setIsRecoveryKeyVerified(false);
      setEnteredRecoveryKey('');
      setNewPin('');
      setConfirmNewPin('');
      setIsLoading(false);
    } catch (err: any) {
      setErrorMsg(err?.message || t.pinUpdateError);
      setIsLoading(false);
    }
  };

  // 8. Emergency Purge (Destroys local lock to restore workspace access)
  const handleExecuteEmergencyPurge = () => {
    if (purgeInputText.trim().toUpperCase() !== t.resetKeyword) {
      setErrorMsg(t.resetConfirmError);
      return;
    }

    try {
      localStorage.removeItem(LOCAL_PIN_HASH_KEY);
      localStorage.removeItem(LOCAL_RECOVERY_KEY_HASH);
      localStorage.removeItem(LOCAL_LOCK_ENABLED_KEY);
      purgeVaultKey();
      clearSensitiveClipboard();
      resetFailedAttempts();
      sessionStorage.removeItem('aipodium_api_keys');
      sessionStorage.removeItem('aipodium_cloud_api_key');

      setStoredPinHash(null);
      setStoredRecoveryHash(null);
      setShowPurgeModal(false);
      setShowRecoveryForm(false);
      setEnteredPin('');
      setPurgeInputText('');
      setSuccessMsg(t.purgeSuccess);
    } catch {
      setErrorMsg(t.purgeFailed);
    }
  };

  const handlePublicAnchorClick = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    if (!onNavigatePublic) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigatePublic(path);
  };

  return (
    <div className="w-full h-[100dvh] bg-[var(--bg-main)] text-[var(--text-main)] font-sans antialiased selection:bg-[var(--selection-bg)] selection:text-[var(--selection-text)] flex flex-col relative overflow-x-hidden overflow-y-auto select-text season-shell">
      {/* Subtle ambient lighting & architectural hairline grid adhering to Season-Aware Minimalism */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background: 'radial-gradient(ellipse 72% 48% at 50% 0%, rgba(var(--accent-rgb, 56, 189, 248), 0.065), transparent 68%)'
        }}
      />
      <div
        className="absolute inset-x-0 top-0 h-[560px] pointer-events-none opacity-[0.22]"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(255,255,255,0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.05) 1px, transparent 1px)',
          backgroundSize: '48px 48px',
          maskImage: 'radial-gradient(ellipse 80% 70% at 50% 15%, black 25%, transparent 80%)',
          WebkitMaskImage: 'radial-gradient(ellipse 80% 70% at 50% 15%, black 25%, transparent 80%)'
        }}
      />
      <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-[360px] h-[190px] bg-[var(--accent-primary)]/10 blur-[110px] pointer-events-none rounded-full" />

      {/* Main Container: Original pristine max-w-5xl layout */}
      <div className="relative z-10 w-full max-w-5xl mx-auto flex flex-col px-4 sm:px-6 lg:px-8 py-4 sm:py-6">
        {/* Top Header: Brand Identity, Public Links & Language Toggle */}
        <header className="w-full flex items-center justify-between gap-3 pb-3 sm:pb-5 border-b border-[var(--border-structural)]">
          <div className="flex items-center gap-4 min-w-0">
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-base font-semibold tracking-tight text-[var(--text-main)]">
                {t.brandName}
              </span>
              <span className="text-[11px] font-mono text-[var(--text-tertiary)] tracking-wider">
                {t.betaTag}
              </span>
            </div>

            <nav aria-label="제품 안내 탐색" className="hidden sm:flex items-center gap-4 text-xs">
              <a
                href="/features"
                onClick={(e) => handlePublicAnchorClick(e, '/features')}
                className="text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors"
              >
                {lang === 'KR' ? '주요 기능' : 'Features'}
              </a>
              <a
                href="/guide"
                onClick={(e) => handlePublicAnchorClick(e, '/guide')}
                className="text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors"
              >
                {lang === 'KR' ? '사용 가이드' : 'Guide'}
              </a>
            </nav>
          </div>

          {/* Clean Segmented Language Selector restored to Top Right */}
          <div
            className="inline-flex items-center rounded-lg bg-[var(--bg-surface)] border border-[var(--border-structural)] p-0.5"
            role="group"
            aria-label={t.languageSelectorAria}
          >
            <button
              type="button"
              onClick={() => setPreference('auto')}
              className={`px-2 sm:px-2.5 py-1 text-[11px] sm:text-xs rounded-md transition-colors cursor-pointer ${
                preference === 'auto' || preference === 'system'
                  ? 'bg-[#F1F5F9] text-[#0F172A] font-semibold'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-main)] font-normal'
              }`}
              aria-pressed={preference === 'auto' || preference === 'system'}
              title={t.systemLanguageTitle}
            >
              AUTO
            </button>
            <button
              type="button"
              onClick={() => handleSetLang('KR')}
              className={`px-2 sm:px-2.5 py-1 text-[11px] sm:text-xs rounded-md transition-colors cursor-pointer ${
                preference === 'ko'
                  ? 'bg-[#F1F5F9] text-[#0F172A] font-semibold'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-main)] font-normal'
              }`}
              aria-pressed={preference === 'ko'}
              title={t.koreanLanguageTitle}
            >
              KR
            </button>
            <button
              type="button"
              onClick={() => handleSetLang('ENG')}
              className={`px-2 sm:px-2.5 py-1 text-[11px] sm:text-xs rounded-md transition-colors cursor-pointer ${
                preference === 'en'
                  ? 'bg-[#F1F5F9] text-[#0F172A] font-semibold'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-main)] font-normal'
              }`}
              aria-pressed={preference === 'en'}
              title={t.englishLanguageTitle}
            >
              ENG
            </button>
          </div>
        </header>

        {/* Responsive layout */}
        <main className="w-full flex flex-col">
          {/* Top Section: Compact Hero + Vault Unlock / Guest Start Card */}
          <section
            aria-label={lang === 'KR' ? '워크스페이스 시작 및 잠금 해제' : 'Workspace Access and Vault Unlock'}
            className="py-5 sm:py-8 lg:py-12 w-full grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 lg:gap-10 items-stretch"
          >
          {/* Introduction panel */}
          <div className="w-full lg:col-span-7 flex flex-col justify-between h-full space-y-6 lg:space-y-0">
            {/* Workspace introduction */}
            <div className="space-y-3.5 sm:space-y-4 text-center lg:text-left flex flex-col items-center lg:items-start">
              <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-white/[0.03] border border-white/[0.08] text-[11px] font-medium tracking-tight text-[var(--accent-primary)] select-none">
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--secondary-accent)]" />
                <span>{lang === 'KR' ? '로컬 우선 AI 문서 워크스페이스' : 'Local-First AI Document Workspace'}</span>
              </div>
              <h1 className="text-3xl sm:text-4xl lg:text-[2.75rem] font-bold tracking-tight bg-gradient-to-br from-[var(--text-main)] via-[var(--text-secondary)] to-[var(--text-muted)] bg-clip-text text-transparent break-keep leading-[1.16]">
                {t.heroTitle}
              </h1>
              <p className="text-sm sm:text-[15px] text-[var(--text-muted)] leading-relaxed max-w-lg mx-auto lg:mx-0 break-keep tracking-tight">
                {t.heroDesc}
              </p>
            </div>

            {/* Mobile Only: Compact Single-Row Trust Strip (< lg viewport) */}
            <div className="flex lg:hidden items-center justify-center gap-3 text-xs text-[var(--text-muted)] select-none tracking-tight whitespace-nowrap">
              <span>{lang === 'KR' ? '서버 저장 0%' : 'Zero Server Storage'}</span>
              <span className="text-[var(--text-tertiary)]">·</span>
              <span>{lang === 'KR' ? '클라우드 · 로컬 AI' : 'Hybrid AI'}</span>
              <span className="text-[var(--text-tertiary)]">·</span>
              <span>{lang === 'KR' ? 'PDF · DOCX 내보내기' : 'PDF · DOCX Export'}</span>
            </div>

            {/* Desktop Only: Single Unified 3-Pillar Value Strip (>= lg viewport) */}
            <ul className="hidden lg:grid grid-cols-3 gap-6 border-t border-white/[0.08] pt-6">
              <li className="space-y-1.5 min-w-0">
                <div className="flex items-center gap-2 text-[var(--accent-primary)]">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span className="text-xs font-semibold text-[var(--text-main)] tracking-tight whitespace-nowrap">
                    {lang === 'KR' ? '서버 저장 0%' : 'Zero Server Storage'}
                  </span>
                </div>
                <p className="text-xs text-[var(--text-muted)] leading-relaxed break-keep">
                  {lang === 'KR'
                    ? '모든 문서와 API 키는 사용자 기기 브라우저에만 암호화 보관됩니다.'
                    : 'Documents and API keys stay encrypted strictly inside your browser.'}
                </p>
              </li>

              <li className="space-y-1.5 min-w-0 border-l border-white/[0.07] pl-6">
                <div className="flex items-center gap-2 text-[var(--accent-primary)]">
                  <Cpu className="w-4 h-4 shrink-0" />
                  <span className="text-xs font-semibold text-[var(--text-main)] tracking-tight whitespace-nowrap">
                    {lang === 'KR' ? '클라우드 · 로컬 AI' : 'Hybrid AI Engine'}
                  </span>
                </div>
                <p className="text-xs text-[var(--text-muted)] leading-relaxed break-keep">
                  {lang === 'KR'
                    ? 'Gemini API부터 오프라인 Ollama·WebLLM까지 자유롭게 전환합니다.'
                    : 'Switch freely between Gemini BYOK and offline Ollama or WebLLM.'}
                </p>
              </li>

              <li className="space-y-1.5 min-w-0 border-l border-white/[0.07] pl-6">
                <div className="flex items-center gap-2 text-[var(--accent-primary)]">
                  <Layers className="w-4 h-4 shrink-0" />
                  <span className="text-xs font-semibold text-[var(--text-main)] tracking-tight whitespace-nowrap">
                    {lang === 'KR' ? '바이브 캔버스' : 'Vibe Canvas'}
                  </span>
                </div>
                <p className="text-xs text-[var(--text-muted)] leading-relaxed break-keep">
                  {lang === 'KR'
                    ? '용지 보기, 표·차트·수식 편집부터 PDF·DOCX 내보내기까지 지원합니다.'
                    : 'Page view, tables, charts, equations, and clean PDF or DOCX export.'}
                </p>
              </li>
            </ul>
          </div>

          {/* [Structural Change 3] Right Column (5 cols): Cool-Slate Elevated Card */}
          <div className="w-full max-w-[330px] sm:max-w-[360px] mx-auto lg:max-w-none lg:col-span-5 flex flex-col h-full">
            <div className="w-full h-full bg-transparent border-0 rounded-none p-0 shadow-none lg:bg-[var(--bg-editor)] lg:border lg:border-white/[0.08] lg:rounded-3xl lg:p-7 xl:p-9 lg:shadow-[0_24px_48px_-12px_rgba(0,0,0,0.85)] flex flex-col justify-between relative overflow-visible lg:overflow-hidden">
              {/* Status Feedback Banners */}
              {errorMsg && (
                <div
                  key={errorMsg}
                  role="alert"
                  className="mb-3 sm:mb-4 rounded-lg border border-rose-500/40 bg-rose-950/40 p-2.5 sm:p-3 text-xs text-rose-300 flex items-start gap-2.5 vault-shake"
                >
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <span className="leading-relaxed">{errorMsg}</span>
                </div>
              )}

              {successMsg && (
                <div className="mb-3 sm:mb-4 rounded-lg border border-emerald-500/40 bg-emerald-950/40 p-2.5 sm:p-3 text-xs text-emerald-300 flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span className="leading-relaxed">{successMsg}</span>
                </div>
              )}

              {/* Rate Limit Lockout Banner */}
              {lockoutState.isLockedOut && (
                <div className="mb-3 sm:mb-4 rounded-lg border border-amber-500/40 bg-amber-950/40 p-2.5 sm:p-3 text-xs text-amber-300 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                    <span>{t.cooldownActive}</span>
                  </div>
                  <span className="font-semibold text-amber-200 font-mono">
                    {lockoutState.remainingSeconds}s
                  </span>
                </div>
              )}

              {/* Emergency Master Access Key View (First-time PIN setup dialogue) */}
              {generatedRecoveryKey && (
                <div className="h-full flex flex-col justify-between">
                  {/* Top Section */}
                  <div className="flex items-center gap-3 pb-3 border-b border-[var(--border-structural)]">
                    <div className="w-9 h-9 rounded-lg bg-[var(--accent-primary)]/10 border border-[var(--accent-primary)]/20 flex items-center justify-center text-[var(--accent-primary)] shrink-0">
                      <LifeBuoy className="w-4.5 h-4.5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-[var(--text-main)]">{t.recoveryKeyTitle}</h3>
                      <p className="text-xs text-[var(--text-muted)]">{t.recoveryKeySubtitle}</p>
                    </div>
                  </div>

                  {/* Center Section */}
                  <div className="py-3 sm:py-4 space-y-3 sm:space-y-3.5">
                    <div className="p-3 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-structural)] text-xs text-[var(--text-muted)] leading-relaxed">
                      <strong className="block font-medium text-[var(--accent-primary)] mb-1">{t.recoveryKeyNoticeHeader}</strong>
                      {t.recoveryKeyNoticeBody}
                    </div>

                    <div className="flex items-center justify-between rounded-lg bg-[var(--bg-surface)] border border-[var(--border-structural)] p-3 font-mono text-sm tracking-widest text-[var(--accent-primary)] select-all font-medium">
                      <span>{generatedRecoveryKey}</span>
                      <button
                        type="button"
                        onClick={handleCopyRecoveryKey}
                        title={t.copyRecoveryKeyTitle}
                        aria-label={t.copyRecoveryKeyTitle}
                        className="p-1.5 rounded-md bg-white/[0.05] hover:bg-white/[0.1] text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors cursor-pointer border border-[var(--border-structural)]"
                      >
                        {hasCopiedRecoveryKey ? (
                          <Check className="w-4 h-4 text-[var(--secondary-accent)]" />
                        ) : (
                          <Copy className="w-4 h-4" />
                        )}
                      </button>
                    </div>

                    <label className="flex items-start gap-2.5 text-xs text-[var(--text-muted)] cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={confirmedSavedRecoveryKey}
                        onChange={(e) => setConfirmedSavedRecoveryKey(e.target.checked)}
                        className="mt-0.5 rounded-sm border-white/20 bg-[var(--bg-surface)] text-[var(--accent-primary)] accent-[var(--accent-primary)] focus:ring-0"
                      />
                      <span className="leading-relaxed">
                        {t.recoveryKeySavedCheckbox}
                      </span>
                    </label>

                    <button
                      type="button"
                      onClick={handleConfirmRecoveryKeyAndEnter}
                      disabled={!confirmedSavedRecoveryKey || isLoading}
                      title={t.openWorkspaceAfterRecovery}
                      className="w-full bg-[#F1F5F9] hover:bg-white active:scale-[0.99] text-[#0F172A] font-semibold py-3.5 sm:py-4 rounded-xl sm:rounded-2xl flex items-center justify-center gap-2 text-sm sm:text-base transition-transform cursor-pointer disabled:opacity-40 tracking-tight"
                    >
                      <span>{t.openWorkspaceAfterRecovery}</span>
                    </button>
                  </div>

                  {/* Bottom Section */}
                  <div className="pt-3 sm:pt-4 border-t border-[var(--border-structural)] flex items-center justify-between text-xs text-[var(--text-tertiary)]">
                    <span className="whitespace-nowrap">{t.encryptedStorage}</span>
                    <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)] whitespace-nowrap">
                      <span className="w-1.5 h-1.5 rounded-full bg-[var(--secondary-accent)] shrink-0" />
                      <span>{t.offlineReady}</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Returning User Locked State (Scenario B) */}
              {!generatedRecoveryKey && hasPinConfigured && !showRecoveryForm && (
                <div className="h-full flex flex-col justify-between">
                  {/* Top Section */}
                  <div className="text-center space-y-1 sm:space-y-1.5">
                    <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-lg sm:rounded-xl bg-[var(--accent-primary)]/10 border border-[var(--accent-primary)]/20 flex items-center justify-center text-[var(--accent-primary)] mx-auto mb-2 sm:mb-2.5">
                      <Lock className="w-5 h-5 sm:w-5.5 sm:h-5.5" />
                    </div>
                    <h2 className="text-lg sm:text-xl font-semibold text-[var(--text-main)] tracking-tight">
                      {t.unlockTitle}
                    </h2>
                    <p className="text-xs sm:text-sm text-[var(--text-muted)] leading-relaxed tracking-tight break-keep">
                      {t.unlockDesc}
                    </p>
                  </div>

                  {/* Center Section */}
                  <form onSubmit={handleUnlockWorkspace} className="py-3 sm:py-4 space-y-3.5 sm:space-y-4">
                    <div className="space-y-1.5 sm:space-y-2">
                      <label htmlFor="unlock-pin" className="block text-xs sm:text-sm font-medium text-[var(--text-muted)] tracking-tight">
                        {t.pinLabel}
                      </label>
                      <div className="relative flex items-center rounded-lg sm:rounded-xl border border-[var(--border-structural)] bg-[var(--bg-surface)] px-3 sm:px-3.5 py-2 sm:py-2.5 transition-colors focus-within:border-[var(--border-luminous)]">
                        <KeyRound className="h-4 w-4 sm:h-4.5 sm:w-4.5 text-[var(--text-tertiary)] shrink-0 mr-2.5" />
                        <input
                          id="unlock-pin"
                          name="aipodium-secure-lock-input"
                          type={showUnlockPassword ? 'text' : 'password'}
                          value={enteredPin}
                          onChange={(e) => setEnteredPin(e.target.value)}
                          placeholder={t.pinPlaceholder}
                          autoFocus
                          disabled={isLoading || lockoutState.isLockedOut}
                          autoComplete="off"
                          autoCapitalize="off"
                          autoCorrect="off"
                          spellCheck={false}
                          className="w-full bg-transparent text-xs sm:text-sm text-[var(--text-main)] placeholder:text-[var(--text-tertiary)] focus:outline-none tracking-tight"
                        />
                        <button
                          type="button"
                          onClick={() => setShowUnlockPassword(!showUnlockPassword)}
                          tabIndex={-1}
                          title={showUnlockPassword ? t.hidePassword : t.showPassword}
                          aria-label={showUnlockPassword ? t.hidePassword : t.showPassword}
                          className="text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors ml-2 cursor-pointer"
                        >
                          {showUnlockPassword ? <EyeOff className="w-4 h-4 sm:w-4.5 sm:h-4.5" /> : <Eye className="w-4 h-4 sm:w-4.5 sm:h-4.5" />}
                        </button>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={isLoading || lockoutState.isLockedOut}
                      title={t.unlockWorkspace}
                      className="w-full bg-[#F1F5F9] hover:bg-white active:scale-[0.99] text-[#0F172A] font-semibold py-3.5 sm:py-4 rounded-xl sm:rounded-2xl flex items-center justify-center gap-2 text-sm sm:text-base transition-transform cursor-pointer disabled:opacity-40 tracking-tight"
                    >
                      <Unlock className="h-4 w-4 shrink-0" />
                      <span>{t.unlockWorkspace}</span>
                    </button>
                  </form>

                  {/* Bottom Section */}
                  <div className="pt-3 sm:pt-4 border-t border-[var(--border-structural)] space-y-2.5 text-xs">
                    <button
                      type="button"
                      onClick={() => handleEnterGuestMode(true)}
                      disabled={isLoading}
                      className="w-full py-2 px-3 rounded-lg bg-white/[0.03] hover:bg-white/[0.06] border border-[var(--border-structural)] text-[var(--text-secondary)] hover:text-[var(--text-main)] text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <User className="w-3.5 h-3.5 text-[var(--text-tertiary)] shrink-0" />
                      <span>{lang === 'KR' ? '게스트 모드' : 'Guest Mode'}</span>
                      <span className="text-[10px] text-[var(--text-tertiary)] font-normal">
                        · {lang === 'KR' ? '데이터 미저장' : 'Unsaved'}
                      </span>
                    </button>

                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setShowRecoveryForm(true);
                          setErrorMsg(null);
                        }}
                        className="text-[var(--accent-primary)] hover:text-sky-300 transition-colors cursor-pointer whitespace-nowrap break-keep text-[11px] sm:text-xs"
                      >
                        {t.forgotPinPrompt}
                      </button>

                      <button
                        type="button"
                        onClick={() => setShowPurgeModal(true)}
                        className="text-rose-400 hover:text-rose-300 transition-colors cursor-pointer whitespace-nowrap break-keep text-[11px] sm:text-xs"
                      >
                        {t.resetLockPrompt}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Recovery Key Verification Form */}
              {!generatedRecoveryKey && hasPinConfigured && showRecoveryForm && (
                <div className="h-full flex flex-col justify-between">
                  {/* Top Section */}
                  <div className="flex items-center justify-between pb-3 border-b border-[var(--border-structural)]">
                    <span className="text-xs font-semibold text-[var(--text-main)] flex items-center gap-2">
                      <LifeBuoy className="w-4 h-4 text-[var(--accent-primary)]" />
                      <span>{t.recoveryVerificationTitle}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setShowRecoveryForm(false);
                        setIsRecoveryKeyVerified(false);
                        setErrorMsg(null);
                      }}
                      title={t.cancel}
                      aria-label={t.cancel}
                      className="text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer p-1 rounded-lg hover:bg-white/[0.06]"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Center Section */}
                  <div className="py-3 sm:py-4">
                    {!isRecoveryKeyVerified ? (
                      <form onSubmit={handleVerifyRecoveryKey} className="space-y-4">
                        <p className="text-xs text-[var(--text-muted)] leading-relaxed break-keep">
                          {t.recoveryVerificationDesc}
                        </p>
                        <input
                          type="text"
                          value={enteredRecoveryKey}
                          onChange={(e) => setEnteredRecoveryKey(e.target.value)}
                          placeholder={t.recoveryKeyPlaceholder}
                          autoComplete="off"
                          autoCapitalize="characters"
                          autoCorrect="off"
                          spellCheck={false}
                          disabled={isLoading}
                          className="w-full font-mono text-center tracking-widest text-xs rounded-lg border border-[var(--border-structural)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-[var(--accent-primary)] focus:outline-none focus:border-[var(--border-luminous)]"
                        />
                        <button
                          type="submit"
                          disabled={isLoading}
                          title={t.verifyRecoveryKeyButton}
                          className="w-full bg-[#F1F5F9] hover:bg-white active:scale-[0.99] text-[#0F172A] font-semibold py-3.5 rounded-xl flex items-center justify-center gap-2 text-sm transition-transform cursor-pointer disabled:opacity-40 tracking-tight"
                        >
                          <Check className="w-4 h-4" />
                          <span>{t.verifyRecoveryKeyButton}</span>
                        </button>
                      </form>
                    ) : (
                      <form onSubmit={handleCompletePinResetWithRecovery} className="space-y-3.5">
                        <p className="text-xs text-[var(--secondary-accent)] font-medium tracking-tight">
                          {t.recoveryVerifiedSuccessPrompt}
                        </p>
                        <input
                          type="password"
                          value={newPin}
                          onChange={(e) => setNewPin(e.target.value)}
                          placeholder={t.newPinAfterRecoveryPlaceholder}
                          autoComplete="off"
                          className="w-full text-xs rounded-lg border border-[var(--border-structural)] bg-[var(--bg-surface)] px-3 py-2 text-[var(--text-main)] focus:outline-none focus:border-[var(--border-luminous)] tracking-tight"
                        />
                        <input
                          type="password"
                          value={confirmNewPin}
                          onChange={(e) => setConfirmNewPin(e.target.value)}
                          placeholder={t.confirmNewPinAfterRecoveryPlaceholder}
                          autoComplete="off"
                          className="w-full text-xs rounded-lg border border-[var(--border-structural)] bg-[var(--bg-surface)] px-3 py-2 text-[var(--text-main)] focus:outline-none focus:border-[var(--border-luminous)] tracking-tight"
                        />
                        <button
                          type="submit"
                          disabled={isLoading}
                          title={t.saveNewPinButton}
                          className="w-full bg-[#F1F5F9] hover:bg-white active:scale-[0.99] text-[#0F172A] font-semibold py-3.5 rounded-xl flex items-center justify-center gap-2 text-sm transition-transform cursor-pointer tracking-tight"
                        >
                          <Check className="w-4 h-4" />
                          <span>{t.saveNewPinButton}</span>
                        </button>
                      </form>
                    )}
                  </div>

                  {/* Bottom Section */}
                  <div className="pt-3 sm:pt-4 border-t border-[var(--border-structural)] flex items-center justify-between text-xs text-[var(--text-tertiary)]">
                    <span className="whitespace-nowrap">{t.deviceEncryptionActive}</span>
                    <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)] whitespace-nowrap">
                      <span className="w-1.5 h-1.5 rounded-full bg-[var(--secondary-accent)] shrink-0" />
                      <span>{t.encryptedStorage}</span>
                    </div>
                  </div>
                </div>
              )}

              {/* First-time User / No PIN Set (Responsive Pristine Layout) */}
              {!generatedRecoveryKey && !hasPinConfigured && (
                <>
                  {!showSetPinForm ? (
                    <div className="h-full flex flex-col justify-between">
                      {/* Top Section: Card Header & Subtitle (Hidden on mobile only per user request) */}
                      <div className="space-y-1 sm:space-y-1.5 hidden lg:block">
                        <h2 className="text-xl lg:text-2xl font-semibold text-[var(--text-main)] tracking-tight">
                          {t.welcomeTitle}
                        </h2>
                        <p className="text-xs sm:text-sm text-[var(--text-muted)] leading-relaxed tracking-tight break-keep">
                          {t.welcomeDesc}
                        </p>
                      </div>

                      {/* Center Section: Compact borderless flat row & Primary CTA */}
                      <div className="py-3 sm:py-4 lg:py-6 flex flex-col gap-3 sm:gap-4 lg:gap-5">
                        {/* Borderless flat row with subtle dividers (no nested card borders) */}
                        <div className="border-y border-[var(--border-structural)] py-3 sm:py-3.5 lg:py-4">
                          <div className="flex items-start justify-between gap-2.5 sm:gap-3">
                            <label className="flex items-start gap-2.5 sm:gap-3 text-xs sm:text-sm text-[var(--text-muted)] cursor-pointer select-none flex-1">
                              <input
                                type="checkbox"
                                checked={isAllAgreed}
                                onChange={handleToggleAllAgreements}
                                className="mt-0.5 h-4 w-4 rounded-sm border-white/20 bg-[var(--bg-surface)] text-[var(--accent-primary)] focus:ring-0 focus:ring-offset-0 cursor-pointer accent-[var(--accent-primary)] shrink-0"
                              />
                              <span className="text-xs sm:text-sm text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors leading-snug sm:leading-relaxed font-normal tracking-tight break-keep">
                                {t.termsAllAgree}
                              </span>
                            </label>
                            <button
                              type="button"
                              onClick={() => setIsDetailsExpanded(!isDetailsExpanded)}
                              className="text-xs text-[var(--text-muted)] hover:text-[var(--text-main)] flex items-center gap-1 shrink-0 py-0.5 px-1 transition-colors cursor-pointer tracking-tight whitespace-nowrap"
                              aria-expanded={isDetailsExpanded}
                              title={isDetailsExpanded ? t.termsHideDetails : t.termsViewDetails}
                            >
                              <span>{isDetailsExpanded ? t.termsHideDetails : t.termsViewDetails}</span>
                              {isDetailsExpanded ? (
                                <ChevronUp className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                              )}
                            </button>
                          </div>

                          {/* Expandable Individual Checklist with max-height scroll to prevent pushing CTA offscreen */}
                          {isDetailsExpanded && (
                            <div className="mt-2.5 pt-2.5 sm:mt-3.5 sm:pt-3.5 pl-6 sm:pl-7 space-y-2 sm:space-y-2.5 border-t border-[var(--border-structural)] max-h-40 overflow-y-auto">
                              <label className="flex items-start gap-2.5 cursor-pointer select-none text-[11px] sm:text-xs text-[var(--text-muted)] hover:text-[var(--text-main)] tracking-tight break-keep">
                                <input
                                  type="checkbox"
                                  checked={agreeApiKey}
                                  onChange={(e) => setAgreeApiKey(e.target.checked)}
                                  className="mt-0.5 h-3.5 w-3.5 rounded-sm border-white/20 bg-[var(--bg-surface)] text-[var(--accent-primary)] focus:ring-0 focus:ring-offset-0 cursor-pointer accent-[var(--accent-primary)] shrink-0"
                                />
                                <span className="leading-snug sm:leading-relaxed">{t.termsApiKeyAgree}</span>
                              </label>

                              <label className="flex items-start gap-2.5 cursor-pointer select-none text-[11px] sm:text-xs text-[var(--text-muted)] hover:text-[var(--text-main)] tracking-tight break-keep">
                                <input
                                  type="checkbox"
                                  checked={agreeLocalStorage}
                                  onChange={(e) => setAgreeLocalStorage(e.target.checked)}
                                  className="mt-0.5 h-3.5 w-3.5 rounded-sm border-white/20 bg-[var(--bg-surface)] text-[var(--accent-primary)] focus:ring-0 focus:ring-offset-0 cursor-pointer accent-[var(--accent-primary)] shrink-0"
                                />
                                <span className="leading-snug sm:leading-relaxed">{t.termsLocalStorageAgree}</span>
                              </label>

                              <label className="flex items-start gap-2.5 cursor-pointer select-none text-[11px] sm:text-xs text-[var(--text-muted)] hover:text-[var(--text-main)] tracking-tight break-keep">
                                <input
                                  type="checkbox"
                                  checked={agreeAiOutput}
                                  onChange={(e) => setAgreeAiOutput(e.target.checked)}
                                  className="mt-0.5 h-3.5 w-3.5 rounded-sm border-white/20 bg-[var(--bg-surface)] text-[var(--accent-primary)] focus:ring-0 focus:ring-offset-0 cursor-pointer accent-[var(--accent-primary)] shrink-0"
                                />
                                <span className="leading-snug sm:leading-relaxed">{t.termsAiOutputAgree}</span>
                              </label>
                            </div>
                          )}
                        </div>

                        {/* Dual Explicit Entry CTAs: Local Account Registration vs Ephemeral Guest Mode */}
                        <div className="space-y-2.5">
                          <button
                            type="button"
                            onClick={handleOpenPinSetup}
                            disabled={isLoading || !isAllAgreed}
                            title={lang === 'KR' ? '로컬 계정 등록하기' : 'Register Local Account'}
                            className="w-full bg-[#F1F5F9] hover:bg-white active:scale-[0.99] text-[#0F172A] font-semibold py-3 sm:py-3.5 rounded-xl transition-transform text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed tracking-tight"
                          >
                            <UserPlus className="w-4 h-4 shrink-0" />
                            <span>{lang === 'KR' ? '로컬 계정 등록하기' : 'Register Local Account'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleEnterGuestMode(false)}
                            disabled={isLoading || !isAllAgreed}
                            title={lang === 'KR' ? '게스트 모드' : 'Guest Mode'}
                            className="w-full bg-white/[0.03] hover:bg-white/[0.07] active:scale-[0.99] text-[var(--text-main)] border border-[var(--border-structural)] hover:border-[var(--border-luminous)] font-medium py-2.5 sm:py-3 rounded-xl transition-colors text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed tracking-tight"
                          >
                            <User className="w-4 h-4 text-[var(--text-tertiary)] shrink-0" />
                            <span>{lang === 'KR' ? '게스트 모드' : 'Guest Mode'}</span>
                          </button>
                        </div>
                      </div>

                      {/* Bottom Section: Clear Storage Policy Contrast */}
                      <div className="pt-3 sm:pt-4 border-t border-[var(--border-structural)] space-y-1.5 text-[11px] text-[var(--text-muted)]">
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex items-center gap-1.5 text-[var(--text-secondary)]">
                            <span className="w-1.5 h-1.5 rounded-full bg-[var(--secondary-accent)] shrink-0" />
                            <span>{lang === 'KR' ? '로컬 계정' : 'Local Account'}</span>
                          </span>
                          <span className="text-[var(--text-tertiary)] text-right">
                            {lang === 'KR' ? '암호화 볼트에 자동 저장' : 'Auto-saved in encrypted vault'}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex items-center gap-1.5 text-[var(--text-secondary)]">
                            <span className="w-1.5 h-1.5 rounded-full bg-[var(--text-tertiary)] shrink-0" />
                            <span>{lang === 'KR' ? '게스트 모드' : 'Guest Mode'}</span>
                          </span>
                          <span className="text-[var(--text-tertiary)] text-right">
                            {lang === 'KR' ? '임시 체험 · 데이터 미저장' : 'Temporary · No data saved'}
                          </span>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <form onSubmit={handleStageMasterPin} className="h-full flex flex-col justify-between">
                      {/* Top Section */}
                      <div className="flex items-center justify-between pb-2 sm:pb-3 border-b border-[var(--border-structural)]">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-[var(--accent-primary)]/10 border border-[var(--accent-primary)]/20 flex items-center justify-center text-[var(--accent-primary)]">
                            <UserPlus className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                          </div>
                          <div>
                            <h2 className="text-xs sm:text-base font-semibold text-[var(--text-main)] tracking-tight">
                              {lang === 'KR' ? '로컬 계정 등록' : 'Register Local Account'}
                            </h2>
                            <p className="text-[10px] sm:text-xs text-[var(--text-muted)] tracking-tight hidden sm:block">
                              {lang === 'KR' ? '기기 내 암호화 볼트에 문서가 안전하게 저장됩니다' : 'Documents are safely encrypted and stored on this device'}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowSetPinForm(false)}
                          title={t.cancel}
                          aria-label={t.cancel}
                          className="p-1 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.06] transition-colors cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                        </button>
                      </div>

                      {/* Center Section */}
                      <div className="py-3 sm:py-4 space-y-2.5 sm:space-y-3.5">
                        <div className="space-y-1">
                          <label htmlFor="local-account-name" className="block text-[11px] sm:text-xs font-medium text-[var(--text-muted)]">
                            {lang === 'KR' ? '계정 이름' : 'Account Name'}
                          </label>
                          <div className="relative flex items-center rounded-lg border border-[var(--border-structural)] bg-[var(--bg-surface)] px-2.5 sm:px-3 py-1.5 sm:py-2 transition-colors focus-within:border-[var(--border-luminous)]">
                            <input
                              id="local-account-name"
                              name="aipodium-local-account-name"
                              type="text"
                              value={localAccountName}
                              onChange={(e) => setLocalAccountName(e.target.value)}
                              placeholder={lang === 'KR' ? '예: 연구 노트 또는 사용자 이름' : 'e.g. Research Vault or Your Name'}
                              disabled={isLoading}
                              autoComplete="off"
                              className="w-full bg-transparent text-[11px] sm:text-xs text-[var(--text-main)] placeholder:text-[var(--text-tertiary)] focus:outline-none"
                            />
                          </div>
                        </div>

                        <div className="space-y-1">
                          <label htmlFor="new-pin" className="block text-[11px] sm:text-xs font-medium text-[var(--text-muted)]">
                            {t.newPinLabel}
                          </label>
                          <div className="relative flex items-center rounded-lg border border-[var(--border-structural)] bg-[var(--bg-surface)] px-2.5 sm:px-3 py-1.5 sm:py-2 transition-colors focus-within:border-[var(--border-luminous)]">
                            <input
                              id="new-pin"
                              name="aipodium-new-pin-input"
                              type={showNewPinPassword ? 'text' : 'password'}
                              value={newPin}
                              onChange={(e) => setNewPin(e.target.value)}
                              placeholder={t.newPinPlaceholder}
                              autoFocus
                              disabled={isLoading}
                              autoComplete="off"
                              autoCapitalize="off"
                              autoCorrect="off"
                              spellCheck={false}
                              className="w-full bg-transparent text-[11px] sm:text-xs text-[var(--text-main)] placeholder:text-[var(--text-tertiary)] focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => setShowNewPinPassword(!showNewPinPassword)}
                              tabIndex={-1}
                              title={showNewPinPassword ? t.hidePassword : t.showPassword}
                              aria-label={showNewPinPassword ? t.hidePassword : t.showPassword}
                              className="text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors ml-2 cursor-pointer"
                            >
                              {showNewPinPassword ? <EyeOff className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> : <Eye className="w-3.5 h-3.5 sm:w-4 sm:h-4" />}
                            </button>
                          </div>
                        </div>

                        <div className="space-y-1">
                          <label htmlFor="confirm-new-pin" className="block text-[11px] sm:text-xs font-medium text-[var(--text-muted)]">
                            {t.confirmPinLabel}
                          </label>
                          <div className="relative flex items-center rounded-lg border border-[var(--border-structural)] bg-[var(--bg-surface)] px-2.5 sm:px-3 py-1.5 sm:py-2 transition-colors focus-within:border-[var(--border-luminous)]">
                            <input
                              id="confirm-new-pin"
                              name="aipodium-confirm-pin-input"
                              type={showNewPinPassword ? 'text' : 'password'}
                              value={confirmNewPin}
                              onChange={(e) => setConfirmNewPin(e.target.value)}
                              placeholder={t.confirmPinPlaceholder}
                              disabled={isLoading}
                              autoComplete="off"
                              autoCapitalize="off"
                              autoCorrect="off"
                              spellCheck={false}
                              className="w-full bg-transparent text-[11px] sm:text-xs text-[var(--text-main)] placeholder:text-[var(--text-tertiary)] focus:outline-none"
                            />
                          </div>
                        </div>

                        <button
                          type="submit"
                          disabled={isLoading}
                          title={t.savePinAndGenKey}
                          className="w-full bg-[#F1F5F9] hover:bg-white active:scale-[0.99] text-[#0F172A] font-semibold py-2.5 sm:py-3.5 rounded-xl sm:rounded-2xl flex items-center justify-center gap-2 text-xs sm:text-sm sm:text-base transition-transform cursor-pointer disabled:opacity-50 tracking-tight"
                        >
                          <ShieldCheck className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                          <span>{t.savePinAndGenKey}</span>
                        </button>
                      </div>

                      {/* Bottom Section */}
                      <div className="pt-2 sm:pt-4 border-t border-[var(--border-structural)] flex items-center justify-between text-xs">
                        <button
                          type="button"
                          onClick={() => setShowSetPinForm(false)}
                          className="text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors cursor-pointer whitespace-nowrap text-[10px] sm:text-xs"
                        >
                          {t.cancel}
                        </button>
                        <div className="flex items-center gap-1.5 text-[10px] sm:text-[11px] text-[var(--text-muted)] whitespace-nowrap">
                          <span className="w-1.5 h-1.5 rounded-full bg-[var(--secondary-accent)] shrink-0" />
                          <span>{t.encryptedStorage}</span>
                        </div>
                      </div>
                    </form>
                  )}
                </>
              )}
            </div>
          </div>
          </section>

          {/* Public SEO Landing Section: Streamlined 3-Section Architecture (Preview · Core Capabilities · FAQ) */}
          <div className="mt-8 sm:mt-14 pt-10 sm:pt-14 border-t border-[var(--border-structural)] space-y-14 sm:space-y-20">
            {/* 1. Interactive Workspace Preview */}
            <section aria-labelledby="landing-overview-heading" className="space-y-5 sm:space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div className="space-y-1.5 max-w-2xl">
                  <p className="text-[11px] font-medium tracking-wide text-[var(--accent-primary)]">
                    {lang === 'KR' ? '워크스페이스 미리보기' : 'Workspace Preview'}
                  </p>
                  <h2
                    id="landing-overview-heading"
                    className="text-xl sm:text-2xl font-semibold tracking-tight text-[var(--text-main)] break-keep leading-snug"
                  >
                    {lang === 'KR'
                      ? '하나의 화면에서 집필·검증·보관까지'
                      : 'Draft, Audit, and Store in One Private Workspace'}
                  </h2>
                  <p className="text-xs sm:text-sm text-[var(--text-muted)] leading-relaxed break-keep">
                    {lang === 'KR'
                      ? '탐색기, 바이브 캔버스, AI 지휘 패널이 유기적으로 연동되는 3단 로컬 워크스페이스입니다.'
                      : 'A 3-pane local-first workbench connecting your files, Vibe Canvas editor, and hybrid AI panel.'}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <a
                    href="/features"
                    onClick={(e) => handlePublicAnchorClick(e, '/features')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--bg-surface)] hover:bg-[var(--bg-editor)] border border-[var(--border-structural)] text-xs font-medium text-[var(--text-main)] transition-colors whitespace-nowrap"
                  >
                    <span>{lang === 'KR' ? '전체 기능' : 'Features'}</span>
                    <ArrowRight className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                  </a>
                  <a
                    href="/guide"
                    onClick={(e) => handlePublicAnchorClick(e, '/guide')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--bg-surface)] hover:bg-[var(--bg-editor)] border border-[var(--border-structural)] text-xs font-medium text-[var(--text-main)] transition-colors whitespace-nowrap"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                    <span>{lang === 'KR' ? '사용 가이드' : 'Guide'}</span>
                  </a>
                </div>
              </div>

              {/* Interactive Miniature Workbench Frame */}
              <div className="rounded-2xl border border-white/[0.08] bg-[var(--bg-editor)] overflow-hidden">
                {/* IDE Window Chrome + Flat Underline Mode Tabs */}
                <div className="flex flex-wrap items-center justify-between gap-3 px-4 border-b border-white/[0.07] bg-[var(--bg-surface)]">
                  <div className="flex items-center gap-4 min-w-0">
                    <div className="hidden sm:flex items-center gap-1.5 py-3" aria-hidden="true">
                      <span className="w-2.5 h-2.5 rounded-full bg-white/10" />
                      <span className="w-2.5 h-2.5 rounded-full bg-white/10" />
                      <span className="w-2.5 h-2.5 rounded-full bg-white/10" />
                    </div>
                    <div className="flex items-center gap-1" role="tablist" aria-label={lang === 'KR' ? '워크스페이스 시연 모드' : 'Workspace showcase modes'}>
                      {([
                        {
                          id: 'canvas' as const,
                          icon: Sparkles,
                          label: lang === 'KR' ? 'AI 공동 집필' : 'AI Co-Authoring',
                        },
                        {
                          id: 'ssot' as const,
                          icon: GitCompare,
                          label: lang === 'KR' ? '정합성 검사' : 'Consistency Audit',
                        },
                        {
                          id: 'local' as const,
                          icon: WifiOff,
                          label: lang === 'KR' ? '로컬 오프라인' : 'Offline Local AI',
                        },
                      ]).map((tab) => {
                        const Icon = tab.icon;
                        const active = activeShowcaseTab === tab.id;
                        return (
                          <button
                            key={tab.id}
                            type="button"
                            role="tab"
                            aria-selected={active}
                            onClick={() => setActiveShowcaseTab(tab.id)}
                            className={`relative px-3 py-3 text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer border-b-2 -mb-px whitespace-nowrap ${
                              active
                                ? 'border-[var(--accent-primary)] text-[var(--text-main)]'
                                : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
                            }`}
                          >
                            <Icon className={`w-3.5 h-3.5 ${active ? 'text-[var(--accent-primary)]' : 'text-[var(--text-tertiary)]'}`} />
                            <span>{tab.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div className="hidden md:flex items-center gap-2 text-[11px] font-mono text-[var(--text-tertiary)] select-none">
                    <span className="w-1.5 h-1.5 rounded-full bg-[var(--secondary-accent)]" />
                    <span>{lang === 'KR' ? '로컬 볼트 암호화 활성' : 'Local Vault Active'}</span>
                  </div>
                </div>

                {/* Interactive Showcase Stage */}
                <div className="min-h-[250px] sm:min-h-[270px] bg-[var(--bg-main)]/60">
                  {activeShowcaseTab === 'canvas' && (
                    <div className="grid grid-cols-1 md:grid-cols-12 divide-y md:divide-y-0 md:divide-x divide-white/[0.06] h-full">
                      {/* Left Mini Explorer */}
                      <div className="hidden md:flex md:col-span-3 flex-col p-4 bg-[var(--bg-surface)]/50 space-y-2.5 text-xs select-none">
                        <div className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-tertiary)]">
                          {lang === 'KR' ? '프로젝트 탐색기' : 'Explorer'}
                        </div>
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 px-2 py-1.5 rounded-md bg-white/[0.06] text-[var(--text-main)] font-medium">
                            <FileText className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" />
                            <span className="truncate">{lang === 'KR' ? '2026_전략_기획서.md' : '2026_strategy.md'}</span>
                          </div>
                          <div className="flex items-center gap-2 px-2 py-1.5 rounded-md text-[var(--text-muted)]">
                            <FileText className="w-3.5 h-3.5 text-[var(--text-tertiary)] shrink-0" />
                            <span className="truncate">{lang === 'KR' ? '기준_용어_정의서.md' : 'ssot_glossary.md'}</span>
                          </div>
                          <div className="flex items-center gap-2 px-2 py-1.5 rounded-md text-[var(--text-muted)]">
                            <FolderOpen className="w-3.5 h-3.5 text-[var(--text-tertiary)] shrink-0" />
                            <span className="truncate">{lang === 'KR' ? '참고_리서치' : 'research_notes'}</span>
                          </div>
                        </div>
                      </div>

                      {/* Center Mini Vibe Canvas Editor */}
                      <div className="md:col-span-5 p-5 sm:p-6 space-y-3.5 relative">
                        <div className="flex items-center justify-between text-[11px] font-mono text-[var(--text-tertiary)]">
                          <span>{lang === 'KR' ? '바이브 캔버스' : 'Vibe Canvas'}</span>
                          <span>{lang === 'KR' ? '용지 보기 · 인라인 AI' : 'Page View · Inline AI'}</span>
                        </div>
                        <div className="space-y-2.5">
                          <div className="text-sm sm:text-base font-semibold text-[var(--text-main)] tracking-tight">
                            {lang === 'KR' ? '3. 로컬 우선 AI 도입 전략' : '3. Local-First AI Rollout Strategy'}
                          </div>
                          <p className="text-xs text-[var(--text-muted)] leading-relaxed break-keep">
                            {lang === 'KR'
                              ? '기밀 문서는 외부 클라우드로 전송하지 않고 사내 로컬 모델로 1차 요약한 뒤, '
                              : 'Confidential briefs are summarized locally first, and '}
                            <span className="bg-[var(--accent-primary)]/20 text-[var(--text-main)] px-1 py-0.5 rounded">
                              {lang === 'KR'
                                ? '핵심 수치와 정책 기준의 정합성을 자동 검증합니다.'
                                : 'key metrics and policy definitions are audited automatically.'}
                            </span>
                          </p>
                          {/* Floating Inline Bubble Menu Preview */}
                          <div className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[var(--bg-elevated)] border border-white/[0.1] text-[11px] text-[var(--text-secondary)] select-none">
                            <span className="px-1.5 py-0.5 rounded bg-[var(--accent-primary)]/15 text-[var(--accent-primary)] font-medium">
                              {lang === 'KR' ? '다듬기' : 'Refine'}
                            </span>
                            <span className="px-1.5 py-0.5">{lang === 'KR' ? '요약' : 'Summarize'}</span>
                            <span className="px-1.5 py-0.5">{lang === 'KR' ? '번역' : 'Translate'}</span>
                          </div>
                        </div>
                      </div>

                      {/* Right Mini AI Orchestrator */}
                      <div className="md:col-span-4 p-5 bg-[var(--bg-surface)]/30 flex flex-col justify-between gap-4">
                        <div className="space-y-3">
                          <div className="flex items-center justify-between text-[11px] text-[var(--text-tertiary)]">
                            <span className="flex items-center gap-1.5 font-medium text-[var(--text-secondary)]">
                              <MessageSquare className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                              {lang === 'KR' ? 'AI 지휘 패널' : 'AI Conductor'}
                            </span>
                            <span className="font-mono text-[10px]">Gemini · Ollama</span>
                          </div>
                          <div className="space-y-2 text-xs">
                            <div className="rounded-lg bg-white/[0.04] border border-white/[0.06] p-2.5 text-[var(--text-secondary)] leading-relaxed break-keep">
                              {lang === 'KR'
                                ? '선택한 문단의 어조를 보고서 형식으로 정제하고, 수치 차트를 추가했습니다.'
                                : 'Refined the selected paragraph into an executive tone and appended a summary chart.'}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-[var(--text-tertiary)] border-t border-white/[0.06] pt-2.5">
                          <span className="font-mono">{lang === 'KR' ? '원클릭 에디터 반영' : '1-Click Apply'}</span>
                          <span className="text-[var(--secondary-accent)] font-medium">{lang === 'KR' ? '적용 준비됨' : 'Ready'}</span>
                        </div>
                      </div>
                    </div>
                  )}

                  {activeShowcaseTab === 'ssot' && (
                    <div className="grid grid-cols-1 md:grid-cols-12 divide-y md:divide-y-0 md:divide-x divide-white/[0.06] h-full">
                      <div className="md:col-span-6 p-5 sm:p-6 space-y-3">
                        <div className="flex items-center justify-between text-[11px] font-mono text-[var(--text-tertiary)]">
                          <span>{lang === 'KR' ? '기준 문서' : 'Reference Spec'}</span>
                          <span className="text-[var(--secondary-accent)]">v2.4</span>
                        </div>
                        <div className="space-y-2 text-xs font-mono leading-relaxed">
                          <div className="p-2.5 rounded-lg bg-white/[0.03] border border-white/[0.06] text-[var(--text-secondary)]">
                            {lang === 'KR'
                              ? '목표 응답 지연: 250ms 이하'
                              : 'Target latency budget: <= 250ms'}
                          </div>
                          <div className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-emerald-300">
                            {lang === 'KR'
                              ? '2026년 4분기 절감 목표: 28.4%'
                              : 'Q4 2026 cost reduction target: 28.4%'}
                          </div>
                        </div>
                      </div>
                      <div className="md:col-span-6 p-5 sm:p-6 space-y-3 bg-[var(--bg-surface)]/30">
                        <div className="flex items-center justify-between text-[11px] font-mono text-[var(--text-tertiary)]">
                          <span>{lang === 'KR' ? '작업 원고 감사 결과' : 'Draft Drift Detection'}</span>
                          <span className="text-amber-300">{lang === 'KR' ? '불일치 1건 탐지' : '1 Conflict Found'}</span>
                        </div>
                        <div className="space-y-2 text-xs font-mono leading-relaxed">
                          <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/25 text-rose-200 flex items-center justify-between gap-2">
                            <span className="line-through opacity-75">
                              {lang === 'KR' ? '절감 목표: 24.0%' : 'Cost reduction: 24.0%'}
                            </span>
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-200 shrink-0">
                              {lang === 'KR' ? '수치 충돌' : 'Mismatch'}
                            </span>
                          </div>
                          <div className="p-2.5 rounded-lg bg-white/[0.03] border border-white/[0.06] text-[var(--text-secondary)] flex items-center justify-between gap-2">
                            <span>
                              {lang === 'KR' ? '기준값 28.4%로 즉시 동기화' : 'Sync to baseline 28.4%'}
                            </span>
                            <CheckCircle2 className="w-3.5 h-3.5 text-[var(--secondary-accent)] shrink-0" />
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {activeShowcaseTab === 'local' && (
                    <div className="p-6 sm:p-8 flex flex-col justify-center gap-5">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center">
                        <div className="rounded-xl border border-white/[0.08] bg-[var(--bg-surface)] p-4 space-y-1.5">
                          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-main)]">
                            <FileText className="w-4 h-4 text-[var(--accent-primary)]" />
                            <span>{lang === 'KR' ? '기밀 원고 및 자료' : 'Confidential Drafts'}</span>
                          </div>
                          <p className="text-[11px] text-[var(--text-muted)] leading-relaxed break-keep">
                            {lang === 'KR' ? '브라우저 내부 저장소에만 보관되며 외부 전송 없음' : 'Stored strictly in browser storage with zero uploads'}
                          </p>
                        </div>

                        <div className="rounded-xl border border-[var(--accent-primary)]/30 bg-[var(--accent-primary)]/[0.06] p-4 space-y-1.5">
                          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-main)]">
                            <Lock className="w-4 h-4 text-[var(--accent-primary)]" />
                            <span>{lang === 'KR' ? '마스터 PIN 볼트' : 'Master PIN Vault'}</span>
                          </div>
                          <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed break-keep">
                            {lang === 'KR' ? 'AES-GCM 로컬 암호화 및 비상 복구 키 보호' : 'Local AES-GCM encryption with recovery key'}
                          </p>
                        </div>

                        <div className="rounded-xl border border-white/[0.08] bg-[var(--bg-surface)] p-4 space-y-1.5">
                          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-main)]">
                            <Cpu className="w-4 h-4 text-[var(--secondary-accent)]" />
                            <span>{lang === 'KR' ? 'Ollama · WebGPU 추론' : 'Ollama · WebGPU Inference'}</span>
                          </div>
                          <p className="text-[11px] text-[var(--text-muted)] leading-relaxed break-keep">
                            {lang === 'KR' ? '인터넷 연결 없이도 로컬 모델로 즉시 분석·요약' : 'Analyze and summarize locally even when offline'}
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-4 text-[11px] font-mono text-[var(--text-tertiary)]">
                        <span>{lang === 'KR' ? '네트워크 격리 검증 완료 · 서버 저장 0%' : 'Zero Server Storage · Air-Gapped Ready'}</span>
                        <span className="text-[var(--accent-primary)]">{lang === 'KR' ? '필요 시 클라우드 모델과 즉시 전환' : 'Switch to Cloud BYOK Anytime'}</span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </section>

            {/* 2. Core Capabilities: Single Unboxed 2x2 Hairline Matrix (Zero Redundancy) */}
            <section aria-labelledby="landing-capabilities-heading" className="space-y-6">
              <div className="space-y-1.5">
                <p className="text-[11px] font-medium tracking-wide text-[var(--accent-primary)]">
                  {lang === 'KR' ? '핵심 기능' : 'Core Capabilities'}
                </p>
                <h2
                  id="landing-capabilities-heading"
                  className="text-xl sm:text-2xl font-semibold tracking-tight text-[var(--text-main)] break-keep"
                >
                  {lang === 'KR' ? '로컬 문서 작업을 위한 4가지 핵심 역량' : 'Four Pillars of Local-First AI Authoring'}
                </h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 border-t border-white/[0.08]">
                <article className="py-6 border-b border-white/[0.07] flex items-start gap-4">
                  <div className="w-8 h-8 rounded-lg bg-white/[0.04] border border-white/[0.08] flex items-center justify-center text-[var(--accent-primary)] shrink-0 mt-0.5">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <div className="space-y-1.5 min-w-0">
                    <h3 className="text-sm font-semibold text-[var(--text-main)] tracking-tight break-keep">
                      {lang === 'KR' ? '바이브 캔버스 및 용지 편집기' : 'Vibe Canvas & Print Page Editor'}
                    </h3>
                    <p className="text-xs sm:text-[13px] text-[var(--text-muted)] leading-relaxed break-keep">
                      {lang === 'KR'
                        ? '대화 에디터와 A4·Letter 인쇄 용지 보기를 오가며 표, 차트, 수식, 벡터 도식, 문서 목차와 미니맵으로 문서를 정교하게 편집합니다.'
                        : 'Switch between chat editor and print-ready page view with tables, charts, equations, vector diagrams, outline navigation, and minimap.'}
                    </p>
                  </div>
                </article>

                <article className="py-6 border-b border-white/[0.07] flex items-start gap-4">
                  <div className="w-8 h-8 rounded-lg bg-white/[0.04] border border-white/[0.08] flex items-center justify-center text-[var(--accent-primary)] shrink-0 mt-0.5">
                    <Cpu className="w-4 h-4" />
                  </div>
                  <div className="space-y-1.5 min-w-0">
                    <h3 className="text-sm font-semibold text-[var(--text-main)] tracking-tight break-keep">
                      {lang === 'KR' ? '하이브리드 AI 오케스트라' : 'Hybrid Cloud & Offline AI'}
                    </h3>
                    <p className="text-xs sm:text-[13px] text-[var(--text-muted)] leading-relaxed break-keep">
                      {lang === 'KR'
                        ? 'Gemini 개인 API 키와 오프라인 Ollama·브라우저 WebLLM을 자유롭게 전환하고, 인라인 버블 메뉴로 문단 번역·요약·교정을 실행합니다.'
                        : 'Switch seamlessly between Gemini BYOK and offline Ollama or browser WebLLM, with inline AI rewrite, summary, and translation.'}
                    </p>
                  </div>
                </article>

                <article className="py-6 border-b md:border-b-0 border-white/[0.07] flex items-start gap-4">
                  <div className="w-8 h-8 rounded-lg bg-white/[0.04] border border-white/[0.08] flex items-center justify-center text-[var(--accent-primary)] shrink-0 mt-0.5">
                    <FileCheck2 className="w-4 h-4" />
                  </div>
                  <div className="space-y-1.5 min-w-0">
                    <h3 className="text-sm font-semibold text-[var(--text-main)] tracking-tight break-keep">
                      {lang === 'KR' ? '기준 문서 정합성 검사' : 'SSOT Consistency Auditor'}
                    </h3>
                    <p className="text-xs sm:text-[13px] text-[var(--text-muted)] leading-relaxed break-keep">
                      {lang === 'KR'
                        ? '기준 문서와 작업 원고 사이의 용어 불일치, 수치 충돌, 정책 이탈을 자동 탐지해 장문 보고서와 논문의 신뢰도를 유지합니다.'
                        : 'Automatically detect terminology mismatches, numeric conflicts, and policy drift against your single source of truth.'}
                    </p>
                  </div>
                </article>

                <article className="py-6 flex items-start gap-4">
                  <div className="w-8 h-8 rounded-lg bg-white/[0.04] border border-white/[0.08] flex items-center justify-center text-[var(--accent-primary)] shrink-0 mt-0.5">
                    <Lock className="w-4 h-4" />
                  </div>
                  <div className="space-y-1.5 min-w-0">
                    <h3 className="text-sm font-semibold text-[var(--text-main)] tracking-tight break-keep">
                      {lang === 'KR' ? '제로 지식 로컬 볼트 및 내보내기' : 'Zero-Knowledge Vault & Export'}
                    </h3>
                    <p className="text-xs sm:text-[13px] text-[var(--text-muted)] leading-relaxed break-keep">
                      {lang === 'KR'
                        ? '마스터 PIN과 비상 복구 키로 로컬 저장소를 암호화하며, 로컬 폴더 연동과 PDF·DOCX·마크다운 손실 없는 내보내기를 제공합니다.'
                        : 'Encrypt local storage with Master PIN and recovery key, connect local folders, and export cleanly to PDF, DOCX, and Markdown.'}
                    </p>
                  </div>
                </article>
              </div>
            </section>

            {/* 3. Editorial Split FAQ (Synced 1:1 with index.html FAQPage JSON-LD) */}
            <section aria-labelledby="landing-faq-heading" className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
              <div className="lg:col-span-4 space-y-2.5">
                <p className="text-[11px] font-medium tracking-wide text-[var(--accent-primary)]">
                  {lang === 'KR' ? '도움말' : 'FAQ'}
                </p>
                <h2
                  id="landing-faq-heading"
                  className="text-xl sm:text-2xl font-semibold tracking-tight text-[var(--text-main)] break-keep"
                >
                  {lang === 'KR' ? '자주 묻는 질문' : 'Frequently Asked Questions'}
                </h2>
                <p className="text-xs sm:text-[13px] text-[var(--text-muted)] leading-relaxed break-keep">
                  {lang === 'KR'
                    ? '로컬 보안, 오프라인 AI, 내보내기 지원에 대한 핵심 안내입니다.'
                    : 'Key answers on local privacy, offline AI, and document exports.'}
                </p>
                <div className="pt-1">
                  <a
                    href="/guide"
                    onClick={(e) => handlePublicAnchorClick(e, '/guide')}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent-primary)] hover:underline"
                  >
                    <span>{lang === 'KR' ? '사용 가이드 전체 보기' : 'Read Full Guide'}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>

              <div className="lg:col-span-8 divide-y divide-white/[0.08] border-y border-white/[0.08]">
                {([
                  {
                    q: lang === 'KR' ? '회원가입 없이 바로 사용할 수 있나요?' : 'Can I start without creating an account?',
                    a:
                      lang === 'KR'
                        ? '네. 별도 서버 회원가입 없이 상단에서 게스트 모드로 즉시 체험하거나, 기기 내 마스터 PIN을 설정해 로컬 계정을 만들어 안전하게 문서를 보관할 수 있습니다.'
                        : 'Yes. Try instantly in Guest Mode with zero sign-up, or create an on-device local account protected by a Master PIN.',
                  },
                  {
                    q: lang === 'KR' ? '내 문서와 API 키는 어디에 저장되나요?' : 'Where are my documents and API keys stored?',
                    a:
                      lang === 'KR'
                        ? '모든 문서와 개인 API 키는 사용자 기기의 브라우저 로컬 저장소에만 암호화되어 보관되며, 운영자 서버로 전송되거나 수집되지 않습니다.'
                        : 'All documents and personal API keys are encrypted strictly in your device browser storage and are never sent to our servers.',
                  },
                  {
                    q: lang === 'KR' ? 'Gemini와 로컬 Ollama를 함께 쓸 수 있나요?' : 'Can I use both Gemini and local Ollama?',
                    a:
                      lang === 'KR'
                        ? '네. 환경설정에서 Gemini 개인 API 키와 로컬 Ollama 서버 또는 브라우저 WebLLM을 함께 등록해 두고, 문서 보안 수준에 따라 모델을 즉시 전환할 수 있습니다.'
                        : 'Yes. Configure Gemini BYOK alongside local Ollama or in-browser WebLLM in settings and switch models anytime.',
                  },
                  {
                    q: lang === 'KR' ? '작성한 문서를 PDF나 DOCX로 내보낼 수 있나요?' : 'Can I export documents to PDF or DOCX?',
                    a:
                      lang === 'KR'
                        ? '네. 바이브 캔버스에서 편집한 문서를 인쇄용 PDF, 워드 호환 DOCX, 표준 마크다운 형식으로 손실 없이 내보내고 로컬 폴더와 직접 연동할 수 있습니다.'
                        : 'Yes. Export Vibe Canvas documents cleanly to print-ready PDF, Word-compatible DOCX, and Markdown, or sync with local folders.',
                  },
                ]).map((faq, idx) => (
                  <details key={faq.q} open={idx === 0} className="group py-4">
                    <summary className="list-none flex items-center justify-between gap-4 cursor-pointer select-none text-sm font-medium text-[var(--text-main)] hover:text-[var(--accent-primary)] transition-colors">
                      <h3 className="text-sm font-medium tracking-tight break-keep">{faq.q}</h3>
                      <ChevronDown className="w-4 h-4 text-[var(--text-tertiary)] shrink-0 transition-transform duration-200 motion-reduce:transition-none group-open:rotate-180" />
                    </summary>
                    <p className="mt-2.5 pr-8 text-xs sm:text-[13px] text-[var(--text-muted)] leading-relaxed break-keep">
                      {faq.a}
                    </p>
                  </details>
                ))}
              </div>
            </section>
          </div>
        </main>

        {/* Global Footer: Integrated Minimalist Footer with Crawlable Public Links */}
        <footer className="w-full mt-10 sm:mt-14 pt-4 sm:pt-5 pb-4 border-t border-[var(--border-structural)] flex flex-col sm:flex-row items-center justify-between gap-2.5 text-xs text-[var(--text-tertiary)] select-none">
          <div className="text-[11px] text-[var(--text-tertiary)] order-2 sm:order-1 text-center sm:text-left">
            <span>{t.copyright}</span>
          </div>

          <nav
            id="auth-footer-legal"
            aria-label={lang === 'KR' ? '하단 안내 및 정책 링크' : 'Footer navigation and legal links'}
            className="text-[11px] text-[var(--text-tertiary)] flex flex-wrap justify-center items-center gap-x-3 gap-y-1 text-center order-1 sm:order-2"
          >
            <a
              href="/features"
              onClick={(e) => handlePublicAnchorClick(e, '/features')}
              className="text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors"
            >
              {lang === 'KR' ? '주요 기능' : 'Features'}
            </a>
            <span className="text-[var(--text-tertiary)]">·</span>
            <a
              href="/guide"
              onClick={(e) => handlePublicAnchorClick(e, '/guide')}
              className="text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors"
            >
              {lang === 'KR' ? '사용 가이드' : 'Guide'}
            </a>
            <span className="text-[var(--text-tertiary)]">·</span>
            <a
              href="/privacy"
              onClick={(e) => handlePublicAnchorClick(e, '/privacy')}
              className="text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors"
            >
              {t.privacyPolicy}
            </a>
            <span className="text-[var(--text-tertiary)]">·</span>
            <a
              href="/terms"
              onClick={(e) => handlePublicAnchorClick(e, '/terms')}
              className="text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors"
            >
              {t.termsOfUse}
            </a>
            <span className="text-[var(--text-tertiary)]">·</span>
            <button
              type="button"
              onClick={() => openPolicy('disclaimer')}
              className="text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors cursor-pointer"
            >
              {t.academicDisclaimer}
            </button>
            <span className="text-[var(--text-tertiary)]">·</span>
            <button
              type="button"
              onClick={() => setOpenSourceLicensesOpen(true)}
              className="text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors cursor-pointer"
            >
              오픈소스 라이선스
            </button>
          </nav>
        </footer>
      </div>

      {/* Emergency Security Reset Confirmation Modal */}
      {showPurgeModal && (
        <BaseModal titleId="auth-purge-title" onClose={() => { setShowPurgeModal(false); setPurgeInputText(''); }} className="w-full max-w-sm p-5 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-rose-500/15 text-rose-400 border border-rose-500/30 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 id="auth-purge-title" className="text-sm font-semibold text-[var(--text-main)]">{t.purgeModalTitle}</h3>
                <p className="text-xs text-[var(--text-muted)]">{t.purgeModalSubtitle}</p>
              </div>
            </div>

            <p className="text-xs text-[var(--text-muted)] leading-relaxed">
              {t.purgeModalDesc}
            </p>

            <div className="space-y-1.5">
              <label className="text-xs text-[var(--text-muted)]">
                {t.purgeConfirmPrompt}{' '}
                <span className="font-semibold text-rose-400 font-mono">{t.resetKeyword}</span>
              </label>
              <input
                type="text"
                value={purgeInputText}
                onChange={(e) => setPurgeInputText(e.target.value)}
                placeholder={t.resetKeyword}
                className="w-full rounded-lg border border-[var(--border-structural)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-center font-medium text-rose-200 focus:outline-none focus:border-rose-500 font-mono"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--border-structural)]">
              <button
                type="button"
                onClick={() => {
                  setShowPurgeModal(false);
                  setPurgeInputText('');
                }}
                className="px-3 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] text-[var(--text-muted)] hover:text-[var(--text-main)] border border-[var(--border-structural)] text-xs transition-colors cursor-pointer"
              >
                {t.cancel}
              </button>
              <button
                type="button"
                onClick={handleExecuteEmergencyPurge}
                disabled={purgeInputText.trim().toUpperCase() !== t.resetKeyword}
                className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-medium transition-colors cursor-pointer disabled:opacity-40 flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{t.purgeConfirmButton}</span>
              </button>
            </div>
        </BaseModal>
      )}

      {/* Privacy Policy Modal */}
      <PrivacyPolicyModal
        isOpen={privacyPolicyOpen}
        onClose={() => setPrivacyPolicyOpen(false)}
        lang={lang}
      />

      {/* Terms of Service Modal */}
      <TermsOfServiceModal
        isOpen={termsOfServiceOpen}
        onClose={() => setTermsOfServiceOpen(false)}
        lang={lang}
      />

      {/* Academic Disclaimer Modal */}
      <AcademicDisclaimerModal
        isOpen={academicDisclaimerOpen}
        onClose={() => setAcademicDisclaimerOpen(false)}
        lang={lang}
      />

      {/* Open Source Licenses Modal */}
      <AboutModal
        isOpen={openSourceLicensesOpen}
        onClose={() => setOpenSourceLicensesOpen(false)}
        initialTab="licenses"
      />
    </div>
  );
};
