import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  Brain,
  Search,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Scale,
  Server,
  FileText,
} from 'lucide-react';
import { BaseModal } from '../ui/BaseModal';
import {
  AI_PODIUM_LICENSE,
  INFRASTRUCTURE_SERVICES,
  LICENSE_TEXTS,
  OPEN_SOURCE_CATEGORIES,
  OpenSourceCategoryId,
  THIRD_PARTY_LICENSES,
} from '../../data/openSourceLicenses';

export type AboutModalTab = 'overview' | 'licenses';
type LicenseFilterId = 'all' | OpenSourceCategoryId | 'infrastructure';

export interface AboutModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: AboutModalTab;
}

export const AboutModal: React.FC<AboutModalProps> = ({
  isOpen,
  onClose,
  initialTab = 'overview',
}) => {
  const [activeTab, setActiveTab] = useState<AboutModalTab>(initialTab);
  const [selectedCategory, setSelectedCategory] = useState<LicenseFilterId>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showOwnLicenseText, setShowOwnLicenseText] = useState(false);
  const [expandedPackages, setExpandedPackages] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredPackages = useMemo(() => {
    if (selectedCategory === 'infrastructure') return [];
    return THIRD_PARTY_LICENSES.filter((pkg) => {
      if (selectedCategory !== 'all' && pkg.category !== selectedCategory) {
        return false;
      }
      if (!normalizedQuery) return true;
      return (
        pkg.name.toLowerCase().includes(normalizedQuery) ||
        pkg.spdx.toLowerCase().includes(normalizedQuery) ||
        pkg.description.toLowerCase().includes(normalizedQuery) ||
        (pkg.licenseNote?.toLowerCase().includes(normalizedQuery) ?? false)
      );
    });
  }, [selectedCategory, normalizedQuery]);

  const filteredInfrastructure = useMemo(() => {
    if (selectedCategory !== 'all' && selectedCategory !== 'infrastructure') {
      return [];
    }
    if (!normalizedQuery) return INFRASTRUCTURE_SERVICES;
    return INFRASTRUCTURE_SERVICES.filter(
      (svc) =>
        svc.name.toLowerCase().includes(normalizedQuery) ||
        svc.role.toLowerCase().includes(normalizedQuery) ||
        svc.description.toLowerCase().includes(normalizedQuery),
    );
  }, [selectedCategory, normalizedQuery]);

  const togglePackageLicense = (pkgName: string) => {
    setExpandedPackages((prev) => ({
      ...prev,
      [pkgName]: !prev[pkgName],
    }));
  };

  if (!isOpen) return null;

  const isLicenseTab = activeTab === 'licenses';

  return (
    <BaseModal
      titleId="about-modal-title"
      onClose={onClose}
      className={`w-full font-sans flex flex-col overflow-hidden bg-[var(--bg-surface)] border border-[var(--border-color)] ${
        isLicenseTab ? 'max-w-3xl h-[min(84dvh,700px)]' : 'max-w-lg'
      }`}
    >
      {/* Header + Flat IDE-style Tabs */}
      <div className="px-5 pt-4 border-b border-[var(--border-color)] shrink-0">
        <div className="flex items-center justify-between gap-3 pb-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-7 h-7 rounded-md bg-[var(--accent-primary)]/10 border border-[var(--border-color)] flex items-center justify-center text-[var(--accent-primary)] shrink-0">
              <Brain className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2
                id="about-modal-title"
                className="text-sm font-semibold text-[var(--text-main)] tracking-tight truncate"
              >
                AI Podium 정보
              </h2>
              <p className="text-[11px] text-[var(--text-tertiary)] font-mono">
                v{AI_PODIUM_LICENSE.version} · {AI_PODIUM_LICENSE.spdx}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="text-[var(--text-muted)] hover:text-[var(--text-main)] p-1.5 rounded-md hover:bg-[var(--bg-surface-hover)] transition cursor-pointer"
            title="닫기"
            aria-label="닫기"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div
          role="tablist"
          aria-label="정보 탭"
          className="flex items-center gap-5 -mb-px"
        >
          <button
            type="button"
            role="tab"
            id="about-tab-overview"
            aria-selected={activeTab === 'overview'}
            aria-controls="about-panel-overview"
            onClick={() => setActiveTab('overview')}
            className={`pb-2.5 text-xs font-medium border-b-2 transition-colors cursor-pointer ${
              activeTab === 'overview'
                ? 'border-[var(--accent-primary)] text-[var(--text-main)]'
                : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-main)]'
            }`}
          >
            제품 정보
          </button>
          <button
            type="button"
            role="tab"
            id="about-tab-licenses"
            aria-selected={activeTab === 'licenses'}
            aria-controls="about-panel-licenses"
            onClick={() => setActiveTab('licenses')}
            className={`pb-2.5 text-xs font-medium border-b-2 transition-colors cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'licenses'
                ? 'border-[var(--accent-primary)] text-[var(--text-main)]'
                : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-main)]'
            }`}
          >
            <Scale className="w-3.5 h-3.5" />
            <span>오픈소스 라이선스</span>
          </button>
        </div>
      </div>

      {/* Tab Panel: Overview */}
      {activeTab === 'overview' && (
        <div
          id="about-panel-overview"
          role="tabpanel"
          aria-labelledby="about-tab-overview"
          className="p-5 space-y-4 text-xs text-[var(--text-muted)] leading-relaxed"
        >
          <p>
            AI Podium은 지능형 다중 인공지능 평가 라우팅, 실시간 마크다운 노트 및 목차 탐색기,
            프로젝트·메모·폴더 연동 시스템, 차세대 다중 포맷 내보내기 엔진을 제공하는 통합 워크스테이션입니다.
          </p>
          <div className="bg-[var(--bg-main)] p-3.5 rounded-md border border-[var(--border-color)] text-[11px] space-y-1.5 font-mono text-[var(--text-muted)]">
            <div className="text-[var(--text-main)] font-sans font-semibold text-xs mb-1">
              핵심 아키텍처 사양
            </div>
            <div>• 로컬 우선 문서 편집 및 제로 지식 암호화 워크스페이스</div>
            <div>• 통합 다중 탭 문서 탐색 및 기준 문서 정합성 검증</div>
            <div>• 로컬 파일 시스템, 브라우저 저장소 및 GitHub 연동</div>
            <div>• 클라우드 Gemini 및 로컬 Ollama·WebLLM 다중 추론 라우팅</div>
          </div>

          <div className="flex items-center justify-between gap-3 bg-[var(--bg-main)] px-3.5 py-2.5 rounded-md border border-[var(--border-color)]">
            <div className="min-w-0">
              <div className="text-xs font-medium text-[var(--text-main)]">
                배포 라이선스: {AI_PODIUM_LICENSE.spdx}
              </div>
              <div className="text-[11px] text-[var(--text-tertiary)] truncate">
                {AI_PODIUM_LICENSE.copyright}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('licenses')}
              className="text-xs font-medium text-[var(--accent-primary)] hover:underline shrink-0 cursor-pointer"
            >
              오픈소스 고지 보기
            </button>
          </div>
        </div>
      )}

      {/* Tab Panel: Open Source Licenses */}
      {activeTab === 'licenses' && (
        <div
          id="about-panel-licenses"
          role="tabpanel"
          aria-labelledby="about-tab-licenses"
          className="flex-1 min-h-0 flex flex-col"
        >
          {/* Compact Search + Category Filter Bar */}
          <div className="px-5 py-2.5 border-b border-[var(--border-color)] bg-[var(--bg-main)] space-y-2 shrink-0">
            <div className="relative flex items-center">
              <Search className="w-3.5 h-3.5 text-[var(--text-tertiary)] absolute left-2.5 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="패키지명, 글꼴, 라이선스 또는 서비스 검색"
                aria-label="오픈소스 라이선스 검색"
                className="w-full pl-8 pr-3 py-1.5 text-xs rounded-md bg-[var(--bg-editor)] border border-[var(--border-color)] text-[var(--text-main)] placeholder:text-[var(--text-tertiary)] focus:outline-none focus:border-[var(--accent-primary)]"
              />
            </div>

            <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
              <button
                type="button"
                onClick={() => setSelectedCategory('all')}
                className={`px-2 py-1 text-[11px] rounded-sm border transition-colors whitespace-nowrap cursor-pointer ${
                  selectedCategory === 'all'
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/12 text-[var(--text-main)] font-medium'
                    : 'border-transparent text-[var(--text-muted)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-main)]'
                }`}
              >
                전체
              </button>
              {OPEN_SOURCE_CATEGORIES.map((category) => (
                <button
                  key={category.id}
                  type="button"
                  onClick={() => setSelectedCategory(category.id)}
                  className={`px-2 py-1 text-[11px] rounded-sm border transition-colors whitespace-nowrap cursor-pointer ${
                    selectedCategory === category.id
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/12 text-[var(--text-main)] font-medium'
                      : 'border-transparent text-[var(--text-muted)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-main)]'
                  }`}
                >
                  {category.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setSelectedCategory('infrastructure')}
                className={`px-2 py-1 text-[11px] rounded-sm border transition-colors whitespace-nowrap cursor-pointer ${
                  selectedCategory === 'infrastructure'
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/12 text-[var(--text-main)] font-medium'
                    : 'border-transparent text-[var(--text-muted)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-main)]'
                }`}
              >
                인프라 및 외부 서비스
              </button>
            </div>
          </div>

          {/* Primary Scrollable Viewport (>= 60% of modal height) */}
          <div className="flex-1 min-h-0 overflow-y-auto px-5 py-3.5 space-y-4">
            {/* AI Podium Own MIT License Card */}
            {selectedCategory === 'all' && !normalizedQuery && (
              <section
                aria-label="AI Podium 라이선스"
                className="rounded-md bg-[var(--bg-main)] border border-[var(--border-color)] p-3.5 space-y-2"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <FileText className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" />
                      <h3 className="text-xs font-semibold text-[var(--text-main)]">
                        AI Podium 라이선스
                      </h3>
                      <span className="px-1.5 py-0.5 text-[10px] font-mono rounded-sm bg-[var(--accent-primary)]/12 text-[var(--accent-primary)] border border-[var(--accent-primary)]/25">
                        {AI_PODIUM_LICENSE.spdx}
                      </span>
                    </div>
                    <p className="text-[11px] text-[var(--text-tertiary)] font-mono">
                      {AI_PODIUM_LICENSE.copyright}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowOwnLicenseText((prev) => !prev)}
                    className="inline-flex items-center gap-1 text-[11px] text-[var(--accent-primary)] hover:underline shrink-0 cursor-pointer"
                    aria-expanded={showOwnLicenseText}
                  >
                    <span>{showOwnLicenseText ? '전문 접기' : '전문 보기'}</span>
                    {showOwnLicenseText ? (
                      <ChevronUp className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>

                <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                  {AI_PODIUM_LICENSE.summary}
                </p>

                {showOwnLicenseText && (
                  <pre className="mt-2 p-3 rounded-sm bg-[var(--bg-editor)] border border-[var(--border-color)] text-[10.5px] leading-relaxed font-mono text-[var(--text-secondary)] whitespace-pre-wrap overflow-x-auto max-h-56 overflow-y-auto select-text">
                    {AI_PODIUM_LICENSE.licenseText}
                  </pre>
                )}
              </section>
            )}

            {/* Third-Party Packages & Fonts */}
            {filteredPackages.length > 0 && (
              <section aria-label="서드파티 오픈소스 패키지 및 웹 글꼴" className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-[11px] font-semibold text-[var(--text-secondary)]">
                    서드파티 오픈소스 및 웹 글꼴
                  </h3>
                  <span className="text-[11px] text-[var(--text-tertiary)] font-mono">
                    {filteredPackages.length}개 항목
                  </span>
                </div>

                <div className="divide-y divide-[var(--border-color)] rounded-md border border-[var(--border-color)] bg-[var(--bg-main)] overflow-hidden">
                  {filteredPackages.map((pkg) => {
                    const isExpanded = Boolean(expandedPackages[pkg.name]);
                    const licenseEntry = LICENSE_TEXTS[pkg.licenseKey];
                    return (
                      <div key={pkg.name} className="p-3 hover:bg-[var(--bg-surface-hover)] transition-colors">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 space-y-1">
                            <div className="flex items-center flex-wrap gap-2">
                              <span className="text-xs font-semibold font-mono text-[var(--text-main)]">
                                {pkg.name}
                              </span>
                              <span className="text-[10.5px] font-mono text-[var(--text-tertiary)]">
                                {pkg.version}
                              </span>
                              <span className="px-1.5 py-0.5 text-[10px] font-mono rounded-sm bg-[var(--bg-editor)] text-[var(--text-secondary)] border border-[var(--border-color)]">
                                {pkg.spdx}
                              </span>
                            </div>
                            <p className="text-[11px] text-[var(--text-muted)] leading-snug">
                              {pkg.description}
                            </p>
                            {pkg.licenseNote && (
                              <p className="text-[10.5px] text-[var(--text-tertiary)] leading-snug">
                                {pkg.licenseNote}
                              </p>
                            )}
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <a
                              href={pkg.repositoryUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors"
                              title="저장소 열기"
                            >
                              <span>저장소</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                            <button
                              type="button"
                              onClick={() => togglePackageLicense(pkg.name)}
                              aria-expanded={isExpanded}
                              className="inline-flex items-center gap-1 text-[11px] text-[var(--accent-primary)] hover:underline cursor-pointer"
                            >
                              <span>{isExpanded ? '접기' : '전문'}</span>
                              {isExpanded ? (
                                <ChevronUp className="w-3.5 h-3.5" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                        </div>

                        {isExpanded && licenseEntry && (
                          <div className="mt-2.5 space-y-1.5">
                            <div className="flex items-center justify-between text-[10.5px] text-[var(--text-tertiary)]">
                              <span>{licenseEntry.name}</span>
                              <a
                                href={licenseEntry.officialUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[var(--accent-primary)] hover:underline"
                              >
                                <span>공식 원문</span>
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            </div>
                            <pre className="p-2.5 rounded-sm bg-[var(--bg-editor)] border border-[var(--border-color)] text-[10.5px] leading-relaxed font-mono text-[var(--text-secondary)] whitespace-pre-wrap overflow-x-auto max-h-52 overflow-y-auto select-text">
                              {licenseEntry.text}
                            </pre>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Infrastructure & External Services */}
            {filteredInfrastructure.length > 0 && (
              <section aria-label="인프라 및 외부 서비스 고지" className="space-y-2">
                <div className="flex items-center gap-1.5">
                  <Server className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                  <h3 className="text-[11px] font-semibold text-[var(--text-secondary)]">
                    인프라 및 외부 서비스 고지
                  </h3>
                </div>
                <div className="divide-y divide-[var(--border-color)] rounded-md border border-[var(--border-color)] bg-[var(--bg-main)] overflow-hidden">
                  {filteredInfrastructure.map((service) => (
                    <div key={service.name} className="p-3 space-y-1">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center flex-wrap gap-2">
                          <span className="text-xs font-semibold text-[var(--text-main)]">
                            {service.name}
                          </span>
                          <span className="px-1.5 py-0.5 text-[10px] rounded-sm bg-[var(--bg-editor)] text-[var(--text-muted)] border border-[var(--border-color)]">
                            {service.role}
                          </span>
                        </div>
                        <div className="flex items-center gap-2.5 shrink-0 text-[11px]">
                          <a
                            href={service.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[var(--text-muted)] hover:text-[var(--text-main)]"
                          >
                            <span>공식 사이트</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                          <a
                            href={service.termsUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[var(--accent-primary)] hover:underline"
                          >
                            <span>이용 약관</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      </div>
                      <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                        {service.description}
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {filteredPackages.length === 0 && filteredInfrastructure.length === 0 && (
              <div className="py-10 text-center text-xs text-[var(--text-tertiary)]">
                검색 조건과 일치하는 라이선스 항목이 없습니다.
              </div>
            )}
          </div>
        </div>
      )}

      {/* Footer */}
      <div className="px-5 py-3 border-t border-[var(--border-color)] flex items-center justify-between gap-3 shrink-0 bg-[var(--bg-surface)]">
        <span className="text-[11px] text-[var(--text-tertiary)]">
          {isLicenseTab
            ? `오픈소스 ${THIRD_PARTY_LICENSES.length}개 · 외부 인프라 ${INFRASTRUCTURE_SERVICES.length}개`
            : AI_PODIUM_LICENSE.copyright}
        </span>
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-1.5 rounded-md text-xs font-medium bg-[var(--btn-primary-bg)] hover:bg-white text-[var(--btn-primary-fg)] transition cursor-pointer"
        >
          닫기
        </button>
      </div>
    </BaseModal>
  );
};
