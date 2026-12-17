import React, { useState } from 'react';
import {
  Eye,
  EyeOff,
  AlertTriangle,
  Trash2,
  CheckCircle2,
  RefreshCw,
  Fingerprint,
  X,
  Lock,
  Unlock,
  KeyRound,
  Check
} from 'lucide-react';
import {
  encryptDataWithPasscode,
  decryptDataWithPasscode,
  hashPasscode,
  verifyPasscodeHash,
  encryptApiKey,
  decryptApiKey
} from '../utils/securityCrypto';
import { authService } from '../services/authService';
import { HelpTooltip } from './HelpTooltip';
import { BaseModal } from './ui/BaseModal';
import { useTranslation } from '../context/LanguageContext';

export interface SecurityConfig {
  isEncryptionEnabled: boolean;
  hasMasterPasscode: boolean;
  passcodeHash?: string;
  encryptedApiKey?: string;
  encryptedEndpoint?: string;
  autoLockMinutes?: number;
  lockOnStartup?: boolean;
  clearSessionOnClose?: boolean;
  lastWipedAt?: string;
}

export const DEFAULT_SECURITY_CONFIG: SecurityConfig = {
  isEncryptionEnabled: false,
  hasMasterPasscode: false,
  autoLockMinutes: 5,
  lockOnStartup: true,
  clearSessionOnClose: false
};

interface SecuritySettingsProps {
  securityConfig: SecurityConfig;
  onUpdateSecurityConfig: (newConfig: SecurityConfig) => void;
  currentApiKey: string;
  onUpdateApiKey: (apiKey: string) => void;
  currentEndpoint: string;
  onUpdateEndpoint: (endpoint: string) => void;
  onToast: (msg: string, type?: 'info' | 'success' | 'warn' | 'error') => void;
  onWipeAllData: () => void;
}

export const SecuritySettings: React.FC<SecuritySettingsProps> = ({
  securityConfig,
  onUpdateSecurityConfig,
  currentApiKey,
  onUpdateApiKey,
  currentEndpoint,
  onUpdateEndpoint,
  onToast,
  onWipeAllData
}) => {
  const { t: { driveSecurity: { security: t } } } = useTranslation();
  const [isUnlocked, setIsUnlocked] = useState<boolean>(!securityConfig.isEncryptionEnabled);
  const [passcode, setPasscode] = useState<string>('');
  const [confirmPasscode, setConfirmPasscode] = useState<string>('');
  const [unlockInput, setUnlockInput] = useState<string>('');
  const [showPasscode, setShowPasscode] = useState<boolean>(false);
  const [isSettingPasscode, setIsSettingPasscode] = useState<boolean>(false);

  // Danger Zone Modal state
  const [isPurgeModalOpen, setIsPurgeModalOpen] = useState<boolean>(false);
  const [purgeConfirmationText, setPurgeConfirmationText] = useState<string>('');
  const [isPurging, setIsPurging] = useState<boolean>(false);

  // Handle Passcode Unlock
  const handleUnlockVault = async () => {
    if (!unlockInput.trim()) {
      onToast(t.enterPin, 'warn');
      return;
    }

    try {
      if (securityConfig.passcodeHash) {
        const isValid = await verifyPasscodeHash(unlockInput.trim(), securityConfig.passcodeHash);
        if (!isValid) {
          onToast(t.pinMismatch, 'error');
          return;
        }
      }

      // Decrypt credentials if available
      if (securityConfig.encryptedApiKey) {
        try {
          const decryptedKey = await decryptApiKey(
            securityConfig.encryptedApiKey,
            unlockInput.trim()
          );
          onUpdateApiKey(decryptedKey);
        } catch {
          try {
            const decryptedKey = await decryptDataWithPasscode(
              securityConfig.encryptedApiKey,
              unlockInput.trim()
            );
            onUpdateApiKey(decryptedKey);
          } catch (e) {
            console.warn('API Key decryption warning:', e);
          }
        }
      }

      if (securityConfig.encryptedEndpoint) {
        try {
          const decryptedEp = await decryptDataWithPasscode(
            securityConfig.encryptedEndpoint,
            unlockInput.trim()
          );
          onUpdateEndpoint(decryptedEp);
        } catch (e) {
          console.warn('Endpoint decryption warning:', e);
        }
      }

      setIsUnlocked(true);
      setUnlockInput('');
      onToast(t.unlocked, 'success');
    } catch (err: any) {
      onToast(t.unlockError(err.message || t.authFallback), 'error');
    }
  };

  // Lock Vault
  const handleLockVault = () => {
    setIsUnlocked(false);
    onToast(t.locked, 'info');
  };

  // Toggle Encryption Setting
  const handleToggleEncryption = async (enabled: boolean) => {
    if (enabled && !securityConfig.hasMasterPasscode) {
      setIsSettingPasscode(true);
      return;
    }

    if (!enabled) {
      const newConfig: SecurityConfig = {
        ...securityConfig,
        isEncryptionEnabled: false,
        encryptedApiKey: undefined,
        encryptedEndpoint: undefined
      };
      onUpdateSecurityConfig(newConfig);
      setIsUnlocked(true);
      onToast(t.encryptionOff, 'info');
      return;
    }

    const newConfig: SecurityConfig = {
      ...securityConfig,
      isEncryptionEnabled: true
    };
    onUpdateSecurityConfig(newConfig);
    onToast(t.encryptionOn, 'success');
  };

  // Set or Change Master Passcode
  const handleSaveMasterPasscode = async () => {
    if (!passcode || passcode.length < 4) {
      onToast(t.pinTooShort, 'warn');
      return;
    }

    if (passcode !== confirmPasscode) {
      onToast(t.pinConfirmMismatch, 'warn');
      return;
    }

    try {
      const pHash = await hashPasscode(passcode);
      let encKey = securityConfig.encryptedApiKey;
      let encEp = securityConfig.encryptedEndpoint;

      if (currentApiKey) {
        const payload = await encryptApiKey(currentApiKey, passcode);
        encKey = JSON.stringify(payload);
        await authService.saveEncryptedApiKey(currentApiKey, passcode);
      }
      if (currentEndpoint) {
        encEp = await encryptDataWithPasscode(currentEndpoint, passcode);
      }

      const updatedConfig: SecurityConfig = {
        ...securityConfig,
        isEncryptionEnabled: true,
        hasMasterPasscode: true,
        passcodeHash: pHash,
        encryptedApiKey: encKey,
        encryptedEndpoint: encEp
      };

      onUpdateSecurityConfig(updatedConfig);
      setIsUnlocked(true);
      setIsSettingPasscode(false);
      setPasscode('');
      setConfirmPasscode('');
      onToast(t.pinSet, 'success');
    } catch (err: any) {
      onToast(t.pinSetFailed(err.message), 'error');
    }
  };

  // Danger Zone - Execute Emergency Purge
  const handleExecutePurge = () => {
    if (purgeConfirmationText.trim() !== t.purgeKeyword) {
      onToast(t.purgeConfirm, 'warn');
      return;
    }

    setIsPurging(true);
    setTimeout(() => {
      onWipeAllData();
      setIsPurgeModalOpen(false);
      setIsPurging(false);
    }, 400);
  };

  return (
    <div className="space-y-0 divide-y divide-white/[0.07] text-xs animate-in fade-in duration-150">
      {/* Row 1: AES-256 Storage Encryption */}
      <div className="py-4 space-y-3 first:pt-0">
        <div className="flex items-center justify-between gap-4">
          <div className="text-xs font-medium text-[var(--text-main)] flex items-center gap-2">
            <span>{t.storageEncryption}</span>
            {securityConfig.isEncryptionEnabled ? (
              <span className="inline-flex items-center gap-1.5 text-[11px] font-normal text-[var(--text-muted)]">
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    isUnlocked
                      ? 'bg-[var(--secondary-accent)]'
                      : 'bg-amber-400'
                  }`}
                />
                <span>{isUnlocked ? t.encryptionActive : t.lockedBadge}</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-[11px] font-normal text-[var(--text-tertiary)]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#475569]" />
                <span>{t.inactive}</span>
              </span>
            )}
            <HelpTooltip
              title={t.encryptionHelpTitle}
              content={t.encryptionHelp}
            />
          </div>

          <button
            type="button"
            onClick={() => handleToggleEncryption(!securityConfig.isEncryptionEnabled)}
            title={securityConfig.isEncryptionEnabled ? t.disableEncryption : t.enableEncryption}
            aria-label={securityConfig.isEncryptionEnabled ? t.disableEncryption : t.enableEncryption}
            className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
              securityConfig.isEncryptionEnabled ? 'bg-[var(--accent-primary)]' : 'bg-white/10'
            }`}
          >
            <span
              className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition duration-200 ease-in-out ${
                securityConfig.isEncryptionEnabled ? 'translate-x-4' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        {/* Unlock prompt if locked */}
        {securityConfig.isEncryptionEnabled && !isUnlocked && (
          <div className="pt-2.5 border-t border-white/[0.07] flex items-center gap-2">
            <input
              type="password"
              value={unlockInput}
              onChange={(e) => setUnlockInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleUnlockVault()}
              placeholder={t.pinInputPlaceholder}
              autoComplete="off"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              data-lpignore="true"
              data-form-type="other"
              className="flex-1 bg-[var(--bg-surface)] border border-white/[0.07] rounded-md px-2.5 py-1.5 text-xs font-mono text-[var(--text-main)] placeholder:text-[var(--text-tertiary)] outline-none focus:border-[rgba(var(--accent-rgb),0.45)] transition-colors"
            />
            <button
              type="button"
              onClick={handleUnlockVault}
              title={t.unlockVaultTitle}
              className="px-3 py-1.5 rounded-md text-xs text-amber-300 hover:text-amber-200 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 transition-colors cursor-pointer inline-flex items-center justify-center"
            >
              <span>{t.unlock}</span>
            </button>
          </div>
        )}

        {/* Actions if unlocked */}
        {securityConfig.isEncryptionEnabled && isUnlocked && (
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)] pt-1">
            <span className="flex items-center gap-1.5 text-[var(--text-muted)] text-xs font-normal">
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--secondary-accent)]" />
              <span>{t.decrypted}</span>
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setIsSettingPasscode(true)}
                title={t.changePinTitle}
                className="px-2.5 py-1 rounded-md text-xs text-[var(--text-muted)] hover:text-[var(--text-main)] bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.07] hover:border-white/[0.14] transition-colors inline-flex items-center justify-center cursor-pointer"
              >
                <span>{t.changePin}</span>
              </button>
              <button
                type="button"
                onClick={handleLockVault}
                title={t.lockNowTitle}
                className="px-2.5 py-1 rounded-md text-xs text-[var(--text-muted)] hover:text-[var(--text-main)] bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.07] hover:border-white/[0.14] transition-colors inline-flex items-center justify-center cursor-pointer"
              >
                <span>{t.lockNow}</span>
              </button>
            </div>
          </div>
        )}

        {/* Passcode inline setup (flat hairline-divided) */}
        {isSettingPasscode && (
          <div className="pt-3 mt-2 border-t border-white/[0.07] bg-[var(--bg-surface)]/60 p-3 rounded-md space-y-2.5 animate-in fade-in">
            <div className="flex items-center justify-between text-xs font-medium text-[var(--text-main)]">
              <span className="flex items-center gap-1.5">
                <Fingerprint className="w-3.5 h-3.5 text-[var(--accent-primary)]" /> {t.setPinHeading}
              </span>
              <button
                type="button"
                onClick={() => setIsSettingPasscode(false)}
                title={t.close}
                aria-label={t.close}
                className="text-[var(--text-muted)] hover:text-[var(--text-main)] p-0.5 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="relative">
                <input
                  type={showPasscode ? 'text' : 'password'}
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  placeholder={t.newPinPlaceholder}
                  autoComplete="off"
                  autoCapitalize="off"
                  autoCorrect="off"
                  spellCheck={false}
                  data-lpignore="true"
                  data-form-type="other"
                  className="w-full bg-[var(--bg-editor)] border border-white/[0.07] rounded-md px-2.5 py-1.5 text-xs text-[var(--text-main)] placeholder:text-[var(--text-tertiary)] pr-7 focus:border-[rgba(var(--accent-rgb),0.45)] outline-none font-mono transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPasscode(!showPasscode)}
                  title={showPasscode ? t.hidePin : t.showPin}
                  aria-label={showPasscode ? t.hidePin : t.showPin}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer"
                >
                  {showPasscode ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
              <input
                type={showPasscode ? 'text' : 'password'}
                value={confirmPasscode}
                onChange={(e) => setConfirmPasscode(e.target.value)}
                placeholder={t.confirmPinPlaceholder}
                autoComplete="off"
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
                data-lpignore="true"
                data-form-type="other"
                className="w-full bg-[var(--bg-editor)] border border-white/[0.07] rounded-md px-2.5 py-1.5 text-xs text-[var(--text-main)] placeholder:text-[var(--text-tertiary)] focus:border-[rgba(var(--accent-rgb),0.45)] outline-none font-mono transition-colors"
              />
            </div>
            <div className="flex justify-end gap-1.5">
              <button
                type="button"
                onClick={() => setIsSettingPasscode(false)}
                className="px-2.5 py-1 rounded-md text-xs text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.06] transition-colors cursor-pointer"
              >
                {t.cancel}
              </button>
              <button
                type="button"
                onClick={handleSaveMasterPasscode}
                className="px-2.5 py-1 rounded-md text-xs font-medium bg-[#F1F5F9] hover:bg-white text-[#0F172A] transition-colors inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>{t.setDone}</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Row 2: Lock on Startup (Zero-Trust Startup Gate) */}
      <div className="py-4 flex items-center justify-between gap-4">
        <div className="text-xs font-medium text-[var(--text-main)] flex items-center gap-1.5">
          <span>{t.lockOnLoad}</span>
          <HelpTooltip
            title={t.lockOnLoadHelpTitle}
            content={t.lockOnLoadHelp}
          />
        </div>

        <button
          type="button"
          onClick={() => {
            const updated: SecurityConfig = {
              ...securityConfig,
              lockOnStartup: securityConfig.lockOnStartup === false ? true : false
            };
            onUpdateSecurityConfig(updated);
            onToast(
              updated.lockOnStartup
                ? t.lockOnLoadOn
                : t.lockOnLoadOff,
              'info'
            );
          }}
          title={t.lockOnLoadToggle}
          aria-label={t.lockOnLoadToggle}
          className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
            securityConfig.lockOnStartup !== false ? 'bg-[var(--accent-primary)]' : 'bg-white/10'
          }`}
        >
          <span
            className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition duration-200 ease-in-out ${
              securityConfig.lockOnStartup !== false ? 'translate-x-4' : 'translate-x-0'
            }`}
          />
        </button>
      </div>

      {/* Row 3: Auto-Lock Inactivity Timeout */}
      <div className="py-4 flex items-center justify-between gap-4">
        <div className="text-xs font-medium text-[var(--text-main)] flex items-center gap-1.5">
          <span>{t.autoLockWait}</span>
          <HelpTooltip
            title={t.autoLockHelpTitle}
            content={t.autoLockHelp}
          />
        </div>

        <select
          value={securityConfig.autoLockMinutes ?? 5}
          onChange={(e) => {
            const val = Number(e.target.value);
            const updated: SecurityConfig = {
              ...securityConfig,
              autoLockMinutes: val
            };
            onUpdateSecurityConfig(updated);
            onToast(val > 0 ? t.autoLockSet(val) : t.autoLockOff, 'info');
          }}
          className="bg-[var(--bg-surface)] border border-white/[0.07] hover:border-white/[0.14] rounded-md px-2.5 py-1 text-xs text-[var(--text-main)] focus:outline-none focus:border-[rgba(var(--accent-rgb),0.45)] cursor-pointer transition-colors"
        >
          <option value={1}>{t.lockAfter(1)}</option>
          <option value={3}>{t.lockAfter(3)}</option>
          <option value={5}>{t.lockAfterDefault(5)}</option>
          <option value={10}>{t.lockAfter(10)}</option>
          <option value={30}>{t.lockAfter(30)}</option>
          <option value={0}>{t.disabled}</option>
        </select>
      </div>

      {/* Row 4: Clear Session on Browser Close */}
      <div className="py-4 flex items-center justify-between gap-4">
        <div className="text-xs font-medium text-[var(--text-main)] flex items-center gap-1.5">
          <span>{t.purgeSession}</span>
          <HelpTooltip
            title={t.purgeSessionHelpTitle}
            content={t.purgeSessionHelp}
          />
        </div>

        <button
          type="button"
          onClick={() => {
            const updated: SecurityConfig = {
              ...securityConfig,
              clearSessionOnClose: !securityConfig.clearSessionOnClose
            };
            onUpdateSecurityConfig(updated);
            onToast(
              updated.clearSessionOnClose
                ? t.purgeSessionOn
                : t.purgeSessionOff,
              'info'
            );
          }}
          title={t.purgeSessionToggle}
          aria-label={t.purgeSessionToggle}
          className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
            securityConfig.clearSessionOnClose ? 'bg-[var(--accent-primary)]' : 'bg-white/10'
          }`}
        >
          <span
            className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition duration-200 ease-in-out ${
              securityConfig.clearSessionOnClose ? 'translate-x-4' : 'translate-x-0'
            }`}
          />
        </button>
      </div>

      {/* Row 5: Streamlined Danger Zone */}
      <div className="py-4 flex items-center justify-between gap-4">
        <div className="text-xs font-medium text-rose-400 flex items-center gap-1.5">
          <span>{t.resetData}</span>
          <HelpTooltip
            title={t.resetHelpTitle}
            content={t.resetHelp}
          />
        </div>
        <button
          type="button"
          onClick={() => {
            setPurgeConfirmationText('');
            setIsPurgeModalOpen(true);
          }}
          title={t.resetPermanentTitle}
          className="px-3 py-1.5 rounded-md text-xs text-rose-400 hover:bg-rose-500/10 border border-rose-500/20 transition-colors inline-flex items-center gap-1.5 cursor-pointer shrink-0"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>{t.resetButton}</span>
        </button>
      </div>

      {/* Emergency Purge Confirmation Modal */}
      {isPurgeModalOpen && (
        <BaseModal titleId="purge-confirmation-title" onClose={() => { if (!isPurging) setIsPurgeModalOpen(false); }} nested overlayClassName="p-3" className="w-full max-w-sm border-rose-500/40 p-4 space-y-3 text-xs">
            <div className="flex items-start gap-2.5">
              <div className="w-8 h-8 rounded-full bg-rose-500/20 border border-rose-500/40 flex items-center justify-center text-rose-400 shrink-0">
                <AlertTriangle className="w-4 h-4" />
              </div>
              <div>
                <h3 id="purge-confirmation-title" className="text-xs font-bold text-rose-400">{t.purgeHeading}</h3>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  {t.purgeDesc}
                </p>
              </div>
            </div>

            <div className="p-2.5 bg-rose-950/30 border border-rose-500/30 rounded-md space-y-1.5">
              <label className="text-xs text-[var(--text-main)] font-medium block">
                {t.purgePromptBefore}<span className="text-rose-400 font-mono font-bold">{t.purgeKeyword}</span>{t.purgePromptAfter}
              </label>
              <input
                type="text"
                value={purgeConfirmationText}
                onChange={(e) => setPurgeConfirmationText(e.target.value)}
                placeholder={t.purgeKeyword}
                autoFocus
                className="w-full bg-[var(--bg-surface)] border border-rose-500/50 rounded-md px-2.5 py-1.5 text-xs text-rose-200 font-mono outline-none focus:border-rose-400"
              />
            </div>

            <div className="flex justify-end gap-1.5 pt-1">
              <button
                type="button"
                onClick={() => setIsPurgeModalOpen(false)}
                disabled={isPurging}
                className="px-3 py-1.5 rounded-md text-xs text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.06] transition-colors cursor-pointer"
              >
                {t.cancel}
              </button>
              <button
                type="button"
                onClick={handleExecutePurge}
                disabled={isPurging || purgeConfirmationText.trim() !== t.purgeKeyword}
                className="px-3 py-1.5 rounded-md text-xs font-medium text-rose-200 hover:text-white bg-rose-500/20 hover:bg-rose-600 border border-rose-500/40 transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
              >
                {isPurging ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{t.purgeExecute}</span>
                  </>
                )}
              </button>
            </div>
        </BaseModal>
      )}
    </div>
  );
};
