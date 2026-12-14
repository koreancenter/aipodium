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
  PenTool,
  Sparkles,
  BookOpen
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

  // 1. Direct Workspace Entry (Scenario A - No PIN set)
  const handleOpenWorkspaceDirectly = () => {
    if (!isAllAgreed) return;
    try {
      localStorage.setItem('aipodium_disclaimer_accepted', 'true');
    } catch {}
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const user = authService.loginAsGuest('Workspace User');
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

      setStoredPinHash(pendingPinHash);
      setStoredRecoveryHash(recHash);
      setGeneratedRecoveryKey(null);
      setSuccessMsg(t.pinConfiguredSuccess);

      setTimeout(() => {
        const user = authService.getCurrentUser() || authService.loginAsGuest('Workspace User');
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
      handleOpenWorkspaceDirectly();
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

        setSuccessMsg(t.unlockedSuccess);
        setTimeout(() => {
          const user = authService.getCurrentUser() || authService.loginAsGuest('Workspace User');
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
      {/* Subtle ambient lighting adhering strictly to Season-Aware Minimalism */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background: 'radial-gradient(ellipse 70% 50% at 50% 0%, rgba(var(--accent-rgb, 56, 189, 248), 0.045), transparent 65%)'
        }}
      />
      <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-[320px] h-[180px] bg-[var(--accent-primary)]/10 blur-[100px] pointer-events-none rounded-full" />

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
          <div className="w-full lg:col-span-7 flex flex-col justify-between h-full space-y-4 sm:space-y-6 lg:space-y-0">
            {/* Workspace introduction */}
            <div className="space-y-2.5 sm:space-y-4 lg:space-y-5 text-center lg:text-left flex flex-col items-center lg:items-start">
              <span className="text-[11px] sm:text-xs font-medium tracking-tight text-[var(--accent-primary)] uppercase select-none">
                {lang === 'KR' ? '프라이버시 우선 AI 워크스페이스' : 'Privacy-First AI Workspace'}
              </span>
              <h1 className="text-2xl sm:text-3xl lg:text-4xl xl:text-5xl font-bold tracking-tight bg-gradient-to-r from-[var(--text-main)] via-[var(--text-secondary)] to-[var(--text-muted)] bg-clip-text text-transparent break-keep leading-tight">
                {t.heroTitle}
              </h1>
              <p className="text-xs sm:text-sm lg:text-base text-[var(--text-muted)] leading-relaxed max-w-xl mx-auto lg:mx-0 break-keep tracking-tight">
                {t.heroDesc}
              </p>
            </div>

            {/* Mobile Only: Sleek Unboxed Typographic Feature Strip (< lg viewport) */}
            <div className="flex lg:hidden items-center justify-center gap-3 text-xs text-[var(--text-muted)] my-1 sm:my-2 select-none font-normal tracking-tight">
              <span>{lang === 'KR' ? '데이터 주권' : 'Data Sovereignty'}</span>
              <span className="text-[var(--text-tertiary)] select-none">·</span>
              <span>{lang === 'KR' ? '자유로운 AI' : 'Flexible AI'}</span>
              <span className="text-[var(--text-tertiary)] select-none">·</span>
              <span>{lang === 'KR' ? '원클릭 가공' : '1-Click Workflow'}</span>
            </div>

            {/* Desktop Only: 3 Rich Minimalist Feature Cards (>= lg viewport) with Cool-Slate palette */}
            <div className="hidden lg:flex flex-col gap-3.5 pt-6 lg:pt-8">
              <div className="bg-[var(--bg-surface)] border border-[var(--border-structural)] rounded-xl p-4 sm:p-4.5 hover:border-[var(--border-luminous)] hover:bg-[var(--bg-editor)] transition-colors flex items-center gap-4">
                <div className="w-10 h-10 rounded-lg bg-[var(--accent-primary)]/10 border border-[var(--accent-primary)]/20 flex items-center justify-center text-[var(--accent-primary)] shrink-0">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm font-medium text-[var(--text-main)] tracking-tight">
                    {t.card1Title}
                  </h2>
                  <p className="text-xs text-[var(--text-muted)] leading-relaxed mt-0.5 tracking-tight">
                    {t.card1Desc}
                  </p>
                </div>
              </div>

              <div className="bg-[var(--bg-surface)] border border-[var(--border-structural)] rounded-xl p-4 sm:p-4.5 hover:border-[var(--border-luminous)] hover:bg-[var(--bg-editor)] transition-colors flex items-center gap-4">
                <div className="w-10 h-10 rounded-lg bg-[var(--accent-primary)]/10 border border-[var(--accent-primary)]/20 flex items-center justify-center text-[var(--accent-primary)] shrink-0">
                  <Cpu className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm font-medium text-[var(--text-main)] tracking-tight">
                    {t.card2Title}
                  </h2>
                  <p className="text-xs text-[var(--text-muted)] leading-relaxed mt-0.5 tracking-tight">
                    {t.card2Desc}
                  </p>
                </div>
              </div>

              <div className="bg-[var(--bg-surface)] border border-[var(--border-structural)] rounded-xl p-4 sm:p-4.5 hover:border-[var(--border-luminous)] hover:bg-[var(--bg-editor)] transition-colors flex items-center gap-4">
                <div className="w-10 h-10 rounded-lg bg-[var(--accent-primary)]/10 border border-[var(--accent-primary)]/20 flex items-center justify-center text-[var(--accent-primary)] shrink-0">
                  <Layers className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm font-medium text-[var(--text-main)] tracking-tight">
                    {t.card3Title}
                  </h2>
                  <p className="text-xs text-[var(--text-muted)] leading-relaxed mt-0.5 tracking-tight">
                    {t.card3Desc}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* [Structural Change 3] Right Column (5 cols): Cool-Slate Elevated Card */}
          <div className="w-full max-w-[330px] sm:max-w-[360px] mx-auto lg:max-w-none lg:col-span-5 flex flex-col h-full">
            <div className="w-full h-full bg-transparent border-0 rounded-none p-0 shadow-none lg:bg-[var(--bg-editor)] lg:border lg:border-white/[0.08] lg:rounded-3xl lg:p-7 xl:p-9 lg:shadow-[0_24px_48px_-12px_rgba(0,0,0,0.85)] flex flex-col justify-between relative overflow-visible lg:overflow-hidden">
              {/* Status Feedback Banners */}
              {errorMsg && (
                <div className="mb-3 sm:mb-4 rounded-lg border border-rose-500/40 bg-rose-950/40 p-2.5 sm:p-3 text-xs text-rose-300 flex items-start gap-2.5">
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
                  <div className="pt-3 sm:pt-4 border-t border-[var(--border-structural)] flex items-center justify-between text-xs gap-2">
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

                        {/* Primary Call-to-Action button */}
                        <button
                          type="button"
                          onClick={handleOpenWorkspaceDirectly}
                          disabled={isLoading || !isAllAgreed}
                          title={t.openWorkspace}
                          className="w-full bg-[#F1F5F9] hover:bg-white active:scale-[0.99] text-[#0F172A] font-semibold py-3 sm:py-3.5 lg:py-4 rounded-xl sm:rounded-2xl transition-transform text-sm sm:text-base flex items-center justify-center gap-2 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shadow-sm tracking-tight"
                        >
                          <span>{t.openWorkspace}</span>
                        </button>
                      </div>

                      {/* Bottom Section: Centered PIN Lock Button (Offline indicator removed per request) */}
                      <div className="pt-3 sm:pt-4 border-t border-[var(--border-structural)] flex items-center justify-center text-xs">
                        <button
                          type="button"
                          onClick={handleOpenPinSetup}
                          disabled={isLoading || !isAllAgreed}
                          title={t.enablePinLock}
                          className="inline-flex items-center gap-1.5 text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed tracking-tight whitespace-nowrap break-keep text-xs"
                        >
                          <Lock className="w-3.5 h-3.5 text-[var(--text-tertiary)] shrink-0" />
                          <span>{t.enablePinLock}</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <form onSubmit={handleStageMasterPin} className="h-full flex flex-col justify-between">
                      {/* Top Section */}
                      <div className="flex items-center justify-between pb-2 sm:pb-3 border-b border-[var(--border-structural)]">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-[var(--accent-primary)]/10 border border-[var(--accent-primary)]/20 flex items-center justify-center text-[var(--accent-primary)]">
                            <Lock className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                          </div>
                          <div>
                            <h2 className="text-xs sm:text-base font-semibold text-[var(--text-main)] tracking-tight">{t.configurePinTitle}</h2>
                            <p className="text-[10px] sm:text-xs text-[var(--text-muted)] tracking-tight hidden sm:block">{t.welcomeDesc}</p>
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
                      <div className="py-3 sm:py-5 space-y-2.5 sm:space-y-4">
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

          {/* Public SEO Landing Section: Product Overview, Core Capabilities, and FAQ */}
          <div className="mt-8 sm:mt-12 pt-10 sm:pt-14 border-t border-[var(--border-structural)] space-y-12 sm:space-y-16">
            {/* Product Overview */}
            <section aria-labelledby="landing-overview-heading" className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div className="space-y-2 max-w-2xl">
                  <p className="text-xs font-medium text-[var(--accent-primary)]">
                    {lang === 'KR' ? '제품 개요' : 'Product Overview'}
                  </p>
                  <h2
                    id="landing-overview-heading"
                    className="text-xl sm:text-2xl font-semibold tracking-tight text-[var(--text-main)] break-keep"
                  >
                    {lang === 'KR'
                      ? '클라우드 종속 없이 완성하는 로컬 우선 AI 지식 워크스페이스'
                      : 'A Local-First AI Knowledge Workspace Without Cloud Lock-In'}
                  </h2>
                  <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed break-keep">
                    {lang === 'KR'
                      ? 'AI Podium은 기밀 보고서, 학술 논문, 기획 문서를 외부 서버에 업로드하지 않고 브라우저 내부에서 안전하게 작성·검증·관리하도록 설계되었습니다. 개인 API 키와 로컬 오프라인 AI 모델을 자유롭게 조합해 하나의 일관된 기준 문서를 완성하세요.'
                      : 'AI Podium lets you draft, audit, and organize confidential reports, academic manuscripts, and specifications directly inside your browser without uploading files to external servers.'}
                  </p>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <a
                    href="/features"
                    onClick={(e) => handlePublicAnchorClick(e, '/features')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--bg-surface)] hover:bg-[var(--bg-editor)] border border-[var(--border-structural)] text-xs font-medium text-[var(--text-main)] transition-colors"
                  >
                    <span>{lang === 'KR' ? '전체 기능 보기' : 'Explore Features'}</span>
                    <ArrowRight className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                  </a>
                  <a
                    href="/guide"
                    onClick={(e) => handlePublicAnchorClick(e, '/guide')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--bg-surface)] hover:bg-[var(--bg-editor)] border border-[var(--border-structural)] text-xs font-medium text-[var(--text-main)] transition-colors"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                    <span>{lang === 'KR' ? '사용 가이드' : 'User Guide'}</span>
                  </a>
                </div>
              </div>
            </section>

            {/* Core Capabilities */}
            <section aria-labelledby="landing-capabilities-heading" className="space-y-5">
              <div className="space-y-1">
                <h2
                  id="landing-capabilities-heading"
                  className="text-lg sm:text-xl font-semibold tracking-tight text-[var(--text-main)]"
                >
                  {lang === 'KR' ? '핵심 기능' : 'Core Capabilities'}
                </h2>
                <p className="text-xs sm:text-sm text-[var(--text-muted)] break-keep">
                  {lang === 'KR'
                    ? '초안 작성부터 정합성 검증, 시각화, 로컬 암호화까지 하나의 흐름으로 연결됩니다.'
                    : 'Drafting, consistency auditing, diagramming, and local vault encryption in one unified workspace.'}
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                <article className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-structural)] p-5 space-y-2.5">
                  <div className="w-8 h-8 rounded-lg bg-[var(--accent-primary)]/10 border border-[var(--accent-primary)]/20 flex items-center justify-center text-[var(--accent-primary)]">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <h3 className="text-sm font-semibold text-[var(--text-main)] tracking-tight">
                    {lang === 'KR' ? 'Vibe Canvas AI 워드프로세서' : 'Vibe Canvas AI Word Processor'}
                  </h3>
                  <p className="text-xs text-[var(--text-muted)] leading-relaxed break-keep">
                    {lang === 'KR'
                      ? '리치 편집기와 마크다운 원문을 실시간 동기화하고, 슬래시 명령어와 인라인 버블 메뉴로 문단을 즉시 교정·확장합니다.'
                      : 'Real-time sync between rich WYSIWYG editing and Markdown source with slash commands and inline AI rewrites.'}
                  </p>
                </article>

                <article className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-structural)] p-5 space-y-2.5">
                  <div className="w-8 h-8 rounded-lg bg-[var(--accent-primary)]/10 border border-[var(--accent-primary)]/20 flex items-center justify-center text-[var(--accent-primary)]">
                    <Cpu className="w-4 h-4" />
                  </div>
                  <h3 className="text-sm font-semibold text-[var(--text-main)] tracking-tight">
                    {lang === 'KR' ? '로컬 Ollama 및 WebLLM 오프라인 AI' : 'Local Ollama & WebLLM Offline AI'}
                  </h3>
                  <p className="text-xs text-[var(--text-muted)] leading-relaxed break-keep">
                    {lang === 'KR'
                      ? '외부 클라우드 전송 없이 로컬 Ollama 서버와 브라우저 WebGPU 모델로 기밀 문서를 안전하게 분석하고 요약합니다.'
                      : 'Run private inference locally through Ollama or in-browser WebGPU WebLLM without sending drafts to the cloud.'}
                  </p>
                </article>

                <article className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-structural)] p-5 space-y-2.5">
                  <div className="w-8 h-8 rounded-lg bg-[var(--accent-primary)]/10 border border-[var(--accent-primary)]/20 flex items-center justify-center text-[var(--accent-primary)]">
                    <FileCheck2 className="w-4 h-4" />
                  </div>
                  <h3 className="text-sm font-semibold text-[var(--text-main)] tracking-tight">
                    {lang === 'KR' ? 'SSOT 문서 적합성 검사' : 'SSOT Drift Auditor'}
                  </h3>
                  <p className="text-xs text-[var(--text-muted)] leading-relaxed break-keep">
                    {lang === 'KR'
                      ? '기준 문서와 작업 원고 사이의 용어 불일치, 수치 충돌, 규칙 이탈을 자동 탐지해 문서 신뢰도를 유지합니다.'
                      : 'Detect terminology mismatches, numeric conflicts, and policy drift against your single source of truth.'}
                  </p>
                </article>

                <article className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-structural)] p-5 space-y-2.5">
                  <div className="w-8 h-8 rounded-lg bg-[var(--accent-primary)]/10 border border-[var(--accent-primary)]/20 flex items-center justify-center text-[var(--accent-primary)]">
                    <PenTool className="w-4 h-4" />
                  </div>
                  <h3 className="text-sm font-semibold text-[var(--text-main)] tracking-tight">
                    {lang === 'KR' ? '인터랙티브 벡터 다이어그램 캔버스' : 'Interactive Vector Diagram Canvas'}
                  </h3>
                  <p className="text-xs text-[var(--text-muted)] leading-relaxed break-keep">
                    {lang === 'KR'
                      ? '문서 위에 직접 아키텍처 도식과 자유 주석을 벡터 레이어로 그려 텍스트와 시각 자료를 함께 관리합니다.'
                      : 'Sketch architecture diagrams and vector annotations directly alongside your manuscript.'}
                  </p>
                </article>

                <article className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-structural)] p-5 space-y-2.5">
                  <div className="w-8 h-8 rounded-lg bg-[var(--accent-primary)]/10 border border-[var(--accent-primary)]/20 flex items-center justify-center text-[var(--accent-primary)]">
                    <Lock className="w-4 h-4" />
                  </div>
                  <h3 className="text-sm font-semibold text-[var(--text-main)] tracking-tight">
                    {lang === 'KR' ? '제로 지식 볼트 암호화' : 'Zero-Knowledge Vault Encryption'}
                  </h3>
                  <p className="text-xs text-[var(--text-muted)] leading-relaxed break-keep">
                    {lang === 'KR'
                      ? '마스터 PIN과 비상 복구 키로 로컬 저장소를 암호화하며, 운영자 서버에는 어떤 문서나 키도 보관하지 않습니다.'
                      : 'Protect local IndexedDB data and API keys with Master PIN vault encryption and zero server storage.'}
                  </p>
                </article>

                <article className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-structural)] p-5 space-y-2.5">
                  <div className="w-8 h-8 rounded-lg bg-[var(--accent-primary)]/10 border border-[var(--accent-primary)]/20 flex items-center justify-center text-[var(--accent-primary)]">
                    <Layers className="w-4 h-4" />
                  </div>
                  <h3 className="text-sm font-semibold text-[var(--text-main)] tracking-tight">
                    {lang === 'KR' ? '다중 형식 내보내기 및 로컬 폴더 연동' : 'Multi-Format Export & Local Sync'}
                  </h3>
                  <p className="text-xs text-[var(--text-muted)] leading-relaxed break-keep">
                    {lang === 'KR'
                      ? '완성된 문서를 마크다운, PDF, DOCX로 손실 없이 내보내고 로컬 디렉터리나 GitHub 저장소와 유연하게 연동합니다.'
                      : 'Export clean Markdown, PDF, and DOCX files or sync seamlessly with local directories and GitHub.'}
                  </p>
                </article>
              </div>
            </section>

            {/* Frequently Asked Questions */}
            <section aria-labelledby="landing-faq-heading" className="space-y-5">
              <div className="flex items-center justify-between gap-4">
                <h2
                  id="landing-faq-heading"
                  className="text-lg sm:text-xl font-semibold tracking-tight text-[var(--text-main)]"
                >
                  {lang === 'KR' ? '자주 묻는 질문' : 'Frequently Asked Questions'}
                </h2>
                <a
                  href="/guide"
                  onClick={(e) => handlePublicAnchorClick(e, '/guide')}
                  className="text-xs text-[var(--accent-primary)] hover:underline shrink-0"
                >
                  {lang === 'KR' ? '가이드 전체 보기' : 'Full Guide'}
                </a>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <article className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-structural)] p-5 space-y-1.5">
                  <h3 className="text-sm font-semibold text-[var(--text-main)] break-keep">
                    {lang === 'KR'
                      ? '회원가입 없이 바로 사용할 수 있나요?'
                      : 'Can I start without creating an account?'}
                  </h3>
                  <p className="text-xs text-[var(--text-muted)] leading-relaxed break-keep">
                    {lang === 'KR'
                      ? '네. 상단에서 약관에 동의한 뒤 즉시 워크스페이스를 열 수 있으며, 원할 때만 기기 내 마스터 PIN 잠금을 활성화할 수 있습니다.'
                      : 'Yes. Agree to the local-first terms above to open the workspace immediately, or enable an optional Master PIN vault lock.'}
                  </p>
                </article>

                <article className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-structural)] p-5 space-y-1.5">
                  <h3 className="text-sm font-semibold text-[var(--text-main)] break-keep">
                    {lang === 'KR'
                      ? '내 문서와 API 키는 어디에 저장되나요?'
                      : 'Where are my documents and API keys stored?'}
                  </h3>
                  <p className="text-xs text-[var(--text-muted)] leading-relaxed break-keep">
                    {lang === 'KR'
                      ? '모든 문서와 개인 API 키는 사용자 기기의 브라우저 저장소에만 보관되며 운영자 서버로 전송되거나 수집되지 않습니다.'
                      : 'All documents and BYOK API keys stay strictly in your device browser storage and are never collected by our servers.'}
                  </p>
                </article>

                <article className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-structural)] p-5 space-y-1.5">
                  <h3 className="text-sm font-semibold text-[var(--text-main)] break-keep">
                    {lang === 'KR'
                      ? 'Gemini와 로컬 Ollama를 함께 쓸 수 있나요?'
                      : 'Can I use both Gemini and local Ollama?'}
                  </h3>
                  <p className="text-xs text-[var(--text-muted)] leading-relaxed break-keep">
                    {lang === 'KR'
                      ? '네. 환경설정에서 Gemini 개인 API 키와 로컬 Ollama 엔드포인트를 모두 등록해 두고 문서 보안 수준에 따라 모델을 즉시 전환할 수 있습니다.'
                      : 'Yes. Configure both your Gemini BYOK key and a local Ollama endpoint in preferences and switch models anytime.'}
                  </p>
                </article>

                <article className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-structural)] p-5 space-y-1.5">
                  <h3 className="text-sm font-semibold text-[var(--text-main)] break-keep">
                    {lang === 'KR'
                      ? '작성한 문서를 PDF나 DOCX로 내보낼 수 있나요?'
                      : 'Can I export documents to PDF or DOCX?'}
                  </h3>
                  <p className="text-xs text-[var(--text-muted)] leading-relaxed break-keep">
                    {lang === 'KR'
                      ? '네. 마크다운 원문 저장은 물론 인쇄용 PDF와 워드 호환 DOCX 내보내기를 기본 지원합니다.'
                      : 'Yes. Native export to Markdown, print-ready PDF, and Word-compatible DOCX is built in.'}
                  </p>
                </article>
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
