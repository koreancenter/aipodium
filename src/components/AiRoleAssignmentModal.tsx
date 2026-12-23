import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  X,
  ChevronDown,
  Check
} from 'lucide-react';
import { HelpTooltip } from './HelpTooltip';
import { BaseModal } from './ui/BaseModal';
import type { AiRoleModels } from '../types';
import { DEFAULT_AI_ROLE_MODELS, FOLLOW_CHAT_MODEL_ID } from '../types';
import { getModelDisplayName as getConfigDisplayName } from '../config/models.config';
import { useTranslation } from '../context/LanguageContext';

export interface ModelOptionItem {
  id: string;
  name: string;
  desc?: string;
  group: 'cloud' | 'local';
}

export interface AiRoleAssignmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  roleModels: AiRoleModels;
  onSaveRoleModels: (newRoleModels: AiRoleModels) => void;
  availableModels: ModelOptionItem[];
  onToast: (message: string, type?: 'success' | 'warn' | 'info' | 'error') => void;
  onOpenAiEngineSettings?: () => void;
}

export const AiRoleAssignmentModal: React.FC<AiRoleAssignmentModalProps> = ({
  isOpen,
  onClose,
  roleModels,
  onSaveRoleModels,
  availableModels,
  onToast,
  onOpenAiEngineSettings
}) => {
  const { t: { driveSecurity: { roleAssignment: t } } } = useTranslation();
  const roleMetas: Array<{ key: keyof AiRoleModels; title: string; shortDesc: string }> = [
    { key: 'chat', ...t.roles.chat },
    { key: 'ghostWriter', ...t.roles.inline },
    { key: 'architect', ...t.roles.planning },
    { key: 'ssot', ...t.roles.ssot },
    { key: 'critic', ...t.roles.review },
  ];
  const [localRoles, setLocalRoles] = useState<AiRoleModels>(() => ({
    ...DEFAULT_AI_ROLE_MODELS,
    ...roleModels
  }));

  const [openDropdownKey, setOpenDropdownKey] = useState<keyof AiRoleModels | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Sync state whenever modal opens or external prop updates
  useEffect(() => {
    if (isOpen) {
      setLocalRoles({
        ...DEFAULT_AI_ROLE_MODELS,
        ...roleModels
      });
      setOpenDropdownKey(null);
    }
  }, [isOpen, roleModels]);

  // Close dropdown on outside click or Escape key
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setOpenDropdownKey(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenDropdownKey(null);
      }
    };
    if (openDropdownKey) {
      document.addEventListener('mousedown', handleOutsideClick);
      document.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [openDropdownKey]);

  // Clean model option list ensuring selected models always exist
  const completeModelList = useMemo(() => {
    const list = [...availableModels];
    const ensureModel = (id: string) => {
      if (id && id !== FOLLOW_CHAT_MODEL_ID && !list.some((m) => m.id === id)) {
        list.push({
          id,
          name: id,
          desc: '',
          group: 'cloud'
        });
      }
    };
    ensureModel(localRoles.chat);
    ensureModel(localRoles.ghostWriter);
    ensureModel(localRoles.architect);
    ensureModel(localRoles.ssot || DEFAULT_AI_ROLE_MODELS.ssot);
    ensureModel(localRoles.critic);
    return list;
  }, [availableModels, localRoles]);

  const getModelDisplayName = (id: string) => {
    if (id === FOLLOW_CHAT_MODEL_ID) return t.followChatModel;
    const found = completeModelList.find((m) => m.id === id);
    if (!found) return getConfigDisplayName(id);
    return found.name.replace(/\s*\([^)]*\)/g, '').trim();
  };

  if (!isOpen) return null;

  const handleApplyPreset = (type: 'balanced' | 'deep' | 'local') => {
    if (type === 'balanced') {
      setLocalRoles({
        chat: 'gemini-2.5-flash',
        ghostWriter: FOLLOW_CHAT_MODEL_ID,
        architect: 'gemini-2.5-pro',
        ssot: 'gemini-2.5-pro',
        critic: 'gemini-2.5-pro'
      });
      onToast(t.presetFast, 'info');
    } else if (type === 'deep') {
      setLocalRoles({
        chat: 'gemini-2.5-pro',
        ghostWriter: FOLLOW_CHAT_MODEL_ID,
        architect: 'gemini-2.5-pro',
        ssot: 'gemini-2.5-pro',
        critic: 'gemini-2.5-pro'
      });
      onToast(t.presetDeep, 'info');
    } else if (type === 'local') {
      const localModels = availableModels.filter((m) => m.group === 'local');
      if (localModels.length === 0) {
        onToast(t.noOllama, 'warn');
        return;
      }
      const primaryLocal = localModels[0]?.id || 'llama-3.3-70b';
      const coderLocal = localModels.find((m) => /coder|code|qwen/i.test(m.id))?.id || primaryLocal;
      const liteLocal = localModels.find((m) => /lite|mini|8b|7b|small/i.test(m.id))?.id || primaryLocal;
      setLocalRoles({
        chat: primaryLocal,
        ghostWriter: liteLocal,
        architect: coderLocal,
        ssot: coderLocal,
        critic: primaryLocal
      });
      onToast(t.presetLocal, 'info');
    }
  };

  const handleSave = () => {
    onSaveRoleModels(localRoles);
    onToast(t.saved, 'success');
    onClose();
  };

  const handleReset = () => {
    setLocalRoles(DEFAULT_AI_ROLE_MODELS);
    onToast(t.resetDone, 'info');
  };

  const cloudModels = completeModelList.filter((m) => m.group === 'cloud');
  const localModels = completeModelList.filter((m) => m.group === 'local');

  return (
    <BaseModal titleId="role-assignment-title" onClose={onClose} nested overlayClassName="p-3 sm:p-4" className="w-full max-w-2xl flex flex-col max-h-[90vh] overflow-hidden font-sans">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/[0.07] bg-[var(--bg-surface)]/90 shrink-0">
          <div className="flex items-center gap-1.5">
            <h2 id="role-assignment-title" className="text-xs font-medium text-[var(--text-main)]">{t.heading}</h2>
            <HelpTooltip
              side="bottom"
              align="left"
              content={t.helpContent}
            />
          </div>

          <div className="flex items-center gap-2">
            {onOpenAiEngineSettings && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAiEngineSettings();
                }}
                className="hidden sm:inline-flex items-center px-2.5 py-1 text-xs text-[var(--text-muted)] hover:text-[var(--text-main)] bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.07] hover:border-white/[0.14] rounded-md transition cursor-pointer font-normal"
                title={t.manageProvidersTitle}
              >
                {t.manageProviders}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1 text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.06] rounded-md transition cursor-pointer"
              title={t.close}
              aria-label={t.close}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Compact Preset Strip */}
        <div className="px-5 py-2.5 bg-[var(--bg-surface)]/60 border-b border-white/[0.07] flex items-center justify-between gap-2 shrink-0 flex-wrap text-xs">
          <div className="flex items-center gap-1 text-[var(--text-muted)]">
            <span className="text-[11px] font-normal text-[var(--text-muted)]">{t.recommendedPresets}</span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleApplyPreset('balanced')}
              className="px-2.5 py-1 rounded text-[11px] text-[var(--text-muted)] hover:text-[var(--text-main)] bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.07] hover:border-white/[0.14] transition cursor-pointer font-normal"
            >
              {t.presetFastLabel}
            </button>
            <button
              type="button"
              onClick={() => handleApplyPreset('deep')}
              className="px-2.5 py-1 rounded text-[11px] text-[var(--text-muted)] hover:text-[var(--text-main)] bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.07] hover:border-white/[0.14] transition cursor-pointer font-normal"
            >
              {t.presetDeepLabel}
            </button>
            <button
              type="button"
              onClick={() => handleApplyPreset('local')}
              className="px-2.5 py-1 rounded text-[11px] text-[var(--text-muted)] hover:text-[var(--text-main)] bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.07] hover:border-white/[0.14] transition cursor-pointer font-normal"
            >
              {t.presetLocalLabel}
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="px-2 py-1 text-[11px] text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.06] rounded transition cursor-pointer font-normal"
              title={t.resetTitle}
            >
              {t.reset}
            </button>
          </div>
        </div>

        {/* Main Content Area */}
        <div
          ref={dropdownRef}
          className="flex-1 overflow-y-auto px-5 py-4 bg-[var(--bg-editor)] min-h-0 divide-y divide-white/[0.07] pb-16"
        >
          {roleMetas.map((meta, index) => {
            const currentModelId = localRoles[meta.key] || DEFAULT_AI_ROLE_MODELS[meta.key];
            const isDropdownOpen = openDropdownKey === meta.key;
            const openUpward = index >= 3;

            return (
              <div
                key={meta.key}
                className="py-3 first:pt-1 flex flex-col sm:flex-row sm:items-center justify-between gap-2 transition"
              >
                {/* 좌측: 역할명 + 1줄 설명 */}
                <div className="flex items-baseline gap-3 min-w-0 flex-1">
                  <span className="text-xs font-medium text-[var(--text-main)] shrink-0 w-28 text-left">{meta.title}</span>
                  <span className="text-[11px] text-[var(--text-muted)] truncate font-normal">{meta.shortDesc}</span>
                </div>

                {/* 우측: 커스텀 드롭다운 */}
                <div className="w-full sm:w-60 shrink-0 relative">
                  <button
                    type="button"
                    onClick={() => {
                      setOpenDropdownKey(isDropdownOpen ? null : meta.key);
                    }}
                    className={`w-full bg-[var(--bg-surface)] border rounded-md px-3 py-1.5 text-xs text-[var(--text-main)] flex items-center justify-between transition-colors cursor-pointer text-left focus:outline-none ${
                      isDropdownOpen
                        ? 'border-white/[0.16]'
                        : 'border-white/[0.07] hover:border-white/[0.14]'
                    }`}
                  >
                    <span className="truncate font-sans leading-none">
                      {getModelDisplayName(currentModelId)}
                    </span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 text-[var(--text-muted)] shrink-0 ml-1.5 transition-transform duration-150 ${
                        isDropdownOpen ? 'rotate-180 text-[var(--accent-primary)]' : ''
                      }`}
                    />
                  </button>

                  {/* 드롭다운 옵션 레이어 */}
                  {isDropdownOpen && (
                    <div
                      className={`absolute right-0 ${
                        openUpward ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
                      } w-full bg-[var(--bg-elevated)]/95 backdrop-blur-xl border border-white/[0.08] rounded-xl shadow-[0_20px_40px_-15px_rgba(0,0,0,0.85)] p-1 z-[var(--z-dropdown)] max-h-56 overflow-y-auto`}
                    >
                      {/* 인라인 보조 전용: 채팅 모델과 동일 기본 옵션 */}
                      {meta.key === 'ghostWriter' && (
                        <div className="mb-1 pb-1 border-b border-white/[0.07]">
                          <div className="px-2.5 py-1 text-[10px] text-[var(--text-tertiary)] font-medium select-none">
                            {t.defaultSyncLabel}
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setLocalRoles((prev) => ({ ...prev, ghostWriter: FOLLOW_CHAT_MODEL_ID }));
                              setOpenDropdownKey(null);
                            }}
                            className={`w-full px-2.5 py-1.5 rounded-md text-xs flex items-center justify-between transition-colors text-left cursor-pointer ${
                              currentModelId === FOLLOW_CHAT_MODEL_ID
                                ? 'bg-white/[0.06] text-[var(--text-main)] font-medium'
                                : 'text-[var(--text-muted)] hover:bg-white/[0.06] hover:text-[var(--text-main)]'
                            }`}
                          >
                            <span className="truncate">{t.followChatModel}</span>
                            {currentModelId === FOLLOW_CHAT_MODEL_ID && (
                              <Check className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0 ml-1.5" />
                            )}
                          </button>
                        </div>
                      )}

                      {/* 클라우드 모델 섹션 */}
                      <div className="px-2.5 py-1 text-[10px] text-[var(--text-tertiary)] font-medium select-none">
                        {t.cloudModels}
                      </div>
                      <div className="space-y-0.5">
                        {cloudModels.map((m) => {
                          const cleanName = m.name.replace(/\s*\([^)]*\)/g, '').trim();
                          const isSelected = m.id === currentModelId;
                          return (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() => {
                                setLocalRoles((prev) => ({ ...prev, [meta.key]: m.id }));
                                setOpenDropdownKey(null);
                              }}
                              className={`w-full px-2.5 py-1.5 rounded-md text-xs flex items-center justify-between transition-colors text-left cursor-pointer ${
                                isSelected
                                  ? 'bg-white/[0.06] text-[var(--text-main)] font-medium'
                                  : 'text-[var(--text-muted)] hover:bg-white/[0.06] hover:text-[var(--text-main)]'
                              }`}
                            >
                              <span className="truncate">{cleanName}</span>
                              {isSelected && (
                                <Check className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0 ml-1.5" />
                              )}
                            </button>
                          );
                        })}
                      </div>

                      {/* 로컬 모델 섹션 */}
                      {localModels.length > 0 && (
                        <div className="mt-1 pt-1 border-t border-white/[0.07]">
                          <div className="px-2.5 py-1 text-[10px] text-[var(--text-tertiary)] font-medium select-none">
                            {t.localAi}
                          </div>
                          <div className="space-y-0.5">
                            {localModels.map((m) => {
                              const cleanName = m.name.replace(/\s*\([^)]*\)/g, '').trim();
                              const isSelected = m.id === currentModelId;
                              return (
                                <button
                                  key={m.id}
                                  type="button"
                                  onClick={() => {
                                    setLocalRoles((prev) => ({ ...prev, [meta.key]: m.id }));
                                    setOpenDropdownKey(null);
                                  }}
                                  className={`w-full px-2.5 py-1.5 rounded-md text-xs flex items-center justify-between transition-colors text-left cursor-pointer ${
                                    isSelected
                                      ? 'bg-white/[0.06] text-[var(--text-main)] font-medium'
                                      : 'text-[var(--text-muted)] hover:bg-white/[0.06] hover:text-[var(--text-main)]'
                                  }`}
                                >
                                  <span className="truncate">{cleanName}</span>
                                  {isSelected && (
                                    <Check className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0 ml-1.5" />
                                  )}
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
            );
          })}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-5 py-3 border-t border-white/[0.07] bg-[var(--bg-surface)]/90 shrink-0">
          <div className="text-[11px] text-[var(--text-muted)] hidden sm:block font-normal">
            {t.footerNote}
          </div>

          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-md text-xs text-[var(--text-muted)] hover:text-[var(--text-main)] bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.07] hover:border-white/[0.14] transition cursor-pointer font-normal"
            >
              {t.cancel}
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="px-3.5 py-1.5 rounded-md text-xs font-medium text-[var(--btn-primary-fg)] bg-[var(--btn-primary-bg)] hover:bg-white transition cursor-pointer shadow-xs"
            >
              {t.saveRoles}
            </button>
          </div>
        </div>
    </BaseModal>
  );
};
