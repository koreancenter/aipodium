import React, { useEffect, useRef } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Cpu,
  Download,
  FileCheck2,
  FileText,
  HelpCircle,
  KeyRound,
  Layers,
  Lock,
  PenTool,
  ShieldCheck,
  Sparkles,
  Terminal,
  AlertTriangle,
} from 'lucide-react';
import { useTranslation } from '../../context/LanguageContext';

export type PublicRoute = '/features' | '/guide' | '/privacy' | '/terms';

export const PUBLIC_ROUTES: readonly PublicRoute[] = [
  '/features',
  '/guide',
  '/privacy',
  '/terms',
] as const;

export interface PublicRouteMeta {
  title: string;
  description: string;
  canonicalPath: PublicRoute;
}

export const DEFAULT_DOCUMENT_TITLE = 'AI Podium - 내가 지휘하는 AI 오케스트라';
export const DEFAULT_META_DESCRIPTION =
  '외부 유출 걱정 없는 안전한 환경에서 흩어진 자료를 하나의 명확한 기준 문서로 통합하세요.';

export const PUBLIC_ROUTE_META: Record<PublicRoute, PublicRouteMeta> = {
  '/features': {
    title: '주요 기능 소개 | AI Podium',
    description:
      'Vibe Canvas AI 워드프로세서, 로컬 Ollama 및 WebLLM 오프라인 AI 실행, SSOT 문서 적합성 검사, 인터랙티브 벡터 다이어그램 캔버스, 제로 지식 볼트 암호화를 살펴보세요.',
    canonicalPath: '/features',
  },
  '/guide': {
    title: '사용 가이드 및 자주 묻는 질문 | AI Podium',
    description:
      'Gemini 개인 API 키 및 로컬 Ollama 연결, 슬래시 명령어 작성, SSOT 일관성 검사, 마크다운·PDF·DOCX 내보내기까지 단계별 가이드를 확인하세요.',
    canonicalPath: '/guide',
  },
  '/privacy': {
    title: '개인정보처리방침 | AI Podium',
    description:
      'AI Podium의 서버 저장 정보 제로 정책과 대한민국 개인정보 보호법 준수 선언을 확인하세요.',
    canonicalPath: '/privacy',
  },
  '/terms': {
    title: '서비스 이용약관 | AI Podium',
    description:
      'AI Podium 로컬 우선 AI 워크스페이스의 이용 조건, 데이터 관리 책임 및 면책 사항을 안내합니다.',
    canonicalPath: '/terms',
  },
};

export function normalizePublicRoute(pathname: string): PublicRoute | null {
  if (!pathname) return null;
  const cleaned = pathname.replace(/\/+$/, '') || '/';
  if (
    cleaned === '/features' ||
    cleaned === '/guide' ||
    cleaned === '/privacy' ||
    cleaned === '/terms'
  ) {
    return cleaned;
  }
  return null;
}

export interface PublicPagesProps {
  route: PublicRoute;
  onNavigate: (path: string) => void;
}

interface NavLinkProps {
  href: string;
  onNavigate: (path: string) => void;
  className?: string;
  ariaCurrent?: 'page' | undefined;
  children: React.ReactNode;
}

const SpaAnchor: React.FC<NavLinkProps> = ({
  href,
  onNavigate,
  className,
  ariaCurrent,
  children,
}) => {
  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return;
    }
    e.preventDefault();
    onNavigate(href);
  };

  return (
    <a
      href={href}
      onClick={handleClick}
      aria-current={ariaCurrent}
      className={className}
    >
      {children}
    </a>
  );
};

const FEATURES_ITEMS = [
  {
    id: 'vibe-canvas',
    icon: Sparkles,
    eyebrow: '핵심 편집 환경',
    title: 'Vibe Canvas AI 워드프로세서',
    summary:
      '리치 텍스트 편집과 표준 마크다운 소스를 실시간으로 동기화하는 하이브리드 집필 엔진입니다. 문단 단위 AI 공동 집필과 선택 영역 인라인 교정으로 초안부터 최종 원고까지 흐름을 끊지 않고 완성할 수 있습니다.',
    bullets: [
      '리치 에디터와 마크다운 원문 뷰 간 즉시 전환 및 구조 보존',
      '슬래시 명령어와 인라인 버블 메뉴로 문장 다듬기·요약·확장 실행',
      '목차 자동 동기화 및 대용량 원고를 위한 부드러운 편집 성능',
    ],
  },
  {
    id: 'local-ai',
    icon: Cpu,
    eyebrow: '완전 오프라인 추론',
    title: '로컬 Ollama 및 WebLLM 오프라인 AI 실행',
    summary:
      '기밀 보고서나 미공개 연구 원고를 외부 클라우드로 전송하지 않고도 AI 보조를 받을 수 있습니다. 로컬 PC의 Ollama 서버 또는 브라우저 내 WebGPU 기반 WebLLM 모델로 네트워크 없이도 안전하게 추론합니다.',
    bullets: [
      '로컬 Ollama 엔드포인트 직접 연결 및 설치된 모델 자동 탐색',
      '별도 서버 설치 없이 브라우저에서 즉시 실행되는 WebLLM 온디바이스 엔진',
      '필요 시 Google Gemini 개인 API 키와 자유롭게 전환하는 하이브리드 구조',
    ],
  },
  {
    id: 'ssot-auditor',
    icon: FileCheck2,
    eyebrow: '문서 정합성 검증',
    title: 'SSOT 문서 적합성 검사',
    summary:
      '흩어진 기획서, 연구 노트, 정책 문서를 하나의 기준 문서와 대조하여 용어 불일치, 수치 충돌, 논리적 이탈을 자동으로 탐지합니다. 팀과 개인의 모든 산출물이 동일한 기준을 유지하도록 돕습니다.',
    bullets: [
      '기준 문서 대비 핵심 용어·지표·정책 문구의 드리프트 자동 감지',
      '이탈 항목별 근거 위치 표시 및 원클릭 수정 제안 반영',
      '외부 서버 전송 없이 로컬 분석 엔진과 선택 AI 모델로 교차 검증',
    ],
  },
  {
    id: 'vector-canvas',
    icon: PenTool,
    eyebrow: '시각적 사고 도구',
    title: '인터랙티브 벡터 다이어그램 캔버스',
    summary:
      '텍스트만으로 설명하기 어려운 시스템 구조와 업무 흐름을 문서 위에서 바로 시각화합니다. 벡터 기반 도형, 화살표, 자유 주석을 원고와 함께 관리해 설계와 집필을 한 공간에서 끝낼 수 있습니다.',
    bullets: [
      '해상도 저하 없는 선명한 벡터 도형·연결선·자유 필기 레이어',
      '문서 본문과 함께 저장되어 별도 다이어그램 도구 전환 불필요',
      '키보드·마우스·터치 입력에 모두 대응하는 정밀 포인터 지원',
    ],
  },
  {
    id: 'zero-knowledge-vault',
    icon: Lock,
    eyebrow: '데이터 주권 보호',
    title: '제로 지식 볼트 암호화',
    summary:
      'AI Podium은 운영자 서버에 사용자 문서를 저장하지 않는 100% 로컬 우선 설계를 따릅니다. 마스터 PIN과 비상 복구 키로 로컬 볼트를 암호화하여 기기 내부에서도 민감한 기록과 API 키를 안전하게 격리합니다.',
    bullets: [
      '브라우저 IndexedDB와 로컬 저장소 내 AES-GCM 기반 암호화 보관',
      '마스터 PIN 잠금, 자동 잠금 타이머, 비상 복구 키를 통한 안전한 복원',
      '회원가입과 서버 동기화 강제 없이 즉시 시작하는 서버리스 프라이버시',
    ],
  },
] as const;

const GUIDE_STEPS = [
  {
    step: '01',
    icon: KeyRound,
    title: 'Gemini 개인 API 키 또는 로컬 Ollama 연결하기',
    description:
      '워크스페이스 상단 설정 메뉴에서 원하는 AI 엔진을 연결합니다. 클라우드 고성능 모델이 필요하면 Google AI Studio에서 발급받은 Gemini API 키를 입력하고, 완전한 오프라인 보안 환경이 필요하면 로컬 Ollama 주소를 선택하세요.',
    details: [
      '상단 메뉴의 환경설정에서 AI 엔진 탭을 엽니다.',
      'Gemini 개인 API 키를 입력하면 키는 사용자 기기 브라우저 내부에만 암호화 저장됩니다.',
      '로컬 추론을 원한다면 PC에서 Ollama를 실행한 뒤 기본 주소로 연결하고 원하는 로컬 모델을 선택합니다.',
      '네트워크가 완전히 차단된 환경이라면 WebGPU 기반 WebLLM 로컬 모델을 선택해 즉시 대화할 수 있습니다.',
    ],
  },
  {
    step: '02',
    icon: Terminal,
    title: '슬래시 명령어로 빠르게 문서 작성하기',
    description:
      'Vibe Canvas 편집기 본문에서 `/` 키를 입력하면 서식 블록과 AI 작성 도구가 즉시 열립니다. 마우스로 메뉴를 찾아다닐 필요 없이 키보드만으로 구조화된 문서를 빠르게 완성할 수 있습니다.',
    details: [
      '빈 줄이나 문장 끝에서 `/`를 입력해 명령 팔레트를 호출합니다.',
      '제목 계층, 표, 체크리스트, 인용구, 코드 블록 등을 화살표 키와 엔터로 즉시 삽입합니다.',
      '특정 문장을 드래그해 선택하면 인라인 버블 메뉴에서 문체 교정, 요약, 확장, 번역을 바로 적용할 수 있습니다.',
    ],
  },
  {
    step: '03',
    icon: FileCheck2,
    title: 'SSOT 일관성 및 문서 적합성 검사 실행하기',
    description:
      '기준 문서와 작업 중인 초안 사이의 불일치를 사전에 잡아냅니다. 중요한 수치나 핵심 정의가 바뀔 때마다 적합성 검사를 실행해 문서 전체의 신뢰도를 유지하세요.',
    details: [
      '좌측 파일 탐색기에서 프로젝트의 기준이 되는 문서를 지정하거나 열어둡니다.',
      '상단 도구 모음에서 문서 적합성 검사를 실행해 현재 편집 중인 문서와 기준 문서를 비교합니다.',
      '탐지된 용어 불일치, 누락 항목, 수치 충돌 리포트를 검토하고 필요한 수정안을 본문에 반영합니다.',
    ],
  },
  {
    step: '04',
    icon: Download,
    title: '마크다운, PDF, DOCX 형식으로 내보내기',
    description:
      '작성이 끝난 문서는 목적에 맞는 표준 형식으로 즉시 내보낼 수 있습니다. 개발·아카이브용 마크다운부터 공식 제출용 PDF와 워드 호환 DOCX까지 손실 없이 변환합니다.',
    details: [
      '상단 파일 메뉴에서 내보내기 항목을 선택합니다.',
      '원문 보존 및 버전 관리가 필요하면 마크다운 파일로 저장합니다.',
      '인쇄·배포용 공식 문서는 PDF로, 외부 협업자와 추가 편집이 필요하면 DOCX로 내보냅니다.',
    ],
  },
] as const;

const GUIDE_FAQS = [
  {
    q: '회원가입이나 로그인 없이 바로 사용할 수 있나요?',
    a: '네. AI Podium은 별도의 계정 생성이나 서버 로그인 없이 브라우저에서 즉시 워크스페이스를 열 수 있습니다. 장기 보관과 잠금이 필요할 때만 기기 내 마스터 PIN을 선택적으로 설정하면 됩니다.',
  },
  {
    q: '작성한 문서와 API 키가 외부 서버로 전송되나요?',
    a: '운영자 서버로는 어떠한 문서나 API 키도 수집·저장하지 않습니다. 모든 파일과 키는 사용자 기기의 브라우저 저장소에만 보관되며, 클라우드 AI를 호출할 때만 사용자가 지정한 제공사로 직접 요청이 전송됩니다.',
  },
  {
    q: '인터넷이 끊긴 환경에서도 문서를 작성하고 AI를 쓸 수 있나요?',
    a: '네. 문서 작성, 편집, 저장, 로컬 적합성 검사는 오프라인에서 100% 동작합니다. 로컬 Ollama 또는 브라우저 내 WebLLM 모델을 구성해 두면 AI 질의와 문장 교정까지 오프라인으로 실행할 수 있습니다.',
  },
  {
    q: '마스터 PIN을 잊어버리면 데이터를 복구할 수 있나요?',
    a: '마스터 PIN 설정 시 발급되는 비상 복구 키를 안전하게 보관해 두었다면 PIN을 재설정하고 기존 암호화 볼트를 그대로 복구할 수 있습니다. 서버에 키를 보관하지 않으므로 복구 키 분실 시에는 보안 초기화만 가능합니다.',
  },
] as const;

export const PublicPages: React.FC<PublicPagesProps> = ({ route, onNavigate }) => {
  const { language, setPreference } = useTranslation();
  const isKr = language === 'ko';
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const meta = PUBLIC_ROUTE_META[route];
    document.title = meta.title;

    const descEl = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    if (descEl) {
      descEl.setAttribute('content', meta.description);
    }

    const canonicalEl = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (canonicalEl) {
      canonicalEl.setAttribute('href', `https://aipodium.net${meta.canonicalPath}`);
    }

    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTo({ top: 0, behavior: 'auto' });
    }

    return () => {
      document.title = DEFAULT_DOCUMENT_TITLE;
      if (descEl) {
        descEl.setAttribute('content', DEFAULT_META_DESCRIPTION);
      }
      if (canonicalEl) {
        canonicalEl.setAttribute('href', 'https://aipodium.net/');
      }
    };
  }, [route]);

  const navItems: { path: PublicRoute; label: string }[] = [
    { path: '/features', label: '주요 기능' },
    { path: '/guide', label: '사용 가이드' },
    { path: '/privacy', label: '개인정보처리방침' },
    { path: '/terms', label: '이용약관' },
  ];

  return (
    <div
      ref={scrollContainerRef}
      className="w-full h-[100dvh] bg-[var(--bg-main)] text-[var(--text-main)] font-sans antialiased selection:bg-[var(--selection-bg)] selection:text-[var(--selection-text)] overflow-y-auto overflow-x-hidden select-text"
    >
      {/* Top Editorial Navigation Header */}
      <header className="sticky top-0 z-20 bg-[var(--bg-main)]/95 backdrop-blur-sm border-b border-[var(--border-structural)]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="h-14 flex items-center justify-between gap-4">
            <div className="flex items-center gap-6 min-w-0">
              <SpaAnchor
                href="/"
                onNavigate={onNavigate}
                className="flex items-center gap-2 shrink-0 group"
              >
                <span className="text-base font-semibold tracking-tight text-[var(--text-main)] group-hover:text-[var(--accent-primary)] transition-colors">
                  AI Podium
                </span>
                <span className="text-[11px] font-mono text-[var(--text-tertiary)]">
                  v0.1.0
                </span>
              </SpaAnchor>

              <nav aria-label="공개 페이지 탐색" className="hidden md:flex items-center gap-1">
                {navItems.map((item) => {
                  const isActive = route === item.path;
                  return (
                    <SpaAnchor
                      key={item.path}
                      href={item.path}
                      onNavigate={onNavigate}
                      ariaCurrent={isActive ? 'page' : undefined}
                      className={`px-3 py-4 text-xs font-medium border-b-2 transition-colors whitespace-nowrap ${
                        isActive
                          ? 'border-[var(--accent-primary)] text-[var(--text-main)]'
                          : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-main)]'
                      }`}
                    >
                      {item.label}
                    </SpaAnchor>
                  );
                })}
              </nav>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              {(route === '/privacy' || route === '/terms') && (
                <div
                  className="inline-flex items-center rounded-md bg-[var(--bg-surface)] border border-[var(--border-structural)] p-0.5"
                  role="group"
                  aria-label="문서 언어 선택"
                >
                  <button
                    type="button"
                    onClick={() => setPreference('ko')}
                    className={`px-2 py-1 text-[11px] rounded transition-colors cursor-pointer ${
                      isKr
                        ? 'bg-[#F1F5F9] text-[#0F172A] font-semibold'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                    }`}
                  >
                    한국어
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreference('en')}
                    className={`px-2 py-1 text-[11px] rounded transition-colors cursor-pointer ${
                      !isKr
                        ? 'bg-[#F1F5F9] text-[#0F172A] font-semibold'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                    }`}
                  >
                    English
                  </button>
                </div>
              )}

              <SpaAnchor
                href="/"
                onNavigate={onNavigate}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#F1F5F9] hover:bg-white text-[#0F172A] text-xs font-semibold transition-colors whitespace-nowrap"
              >
                <span>워크스페이스 시작하기</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </SpaAnchor>
            </div>
          </div>

          {/* Mobile Horizontal Flat Tab Bar */}
          <nav
            aria-label="모바일 공개 페이지 탐색"
            className="flex md:hidden items-center gap-1 overflow-x-auto scrollbar-none border-t border-[var(--border-structural)]"
          >
            {navItems.map((item) => {
              const isActive = route === item.path;
              return (
                <SpaAnchor
                  key={item.path}
                  href={item.path}
                  onNavigate={onNavigate}
                  ariaCurrent={isActive ? 'page' : undefined}
                  className={`px-3 py-2.5 text-xs font-medium border-b-2 transition-colors whitespace-nowrap ${
                    isActive
                      ? 'border-[var(--accent-primary)] text-[var(--text-main)]'
                      : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-main)]'
                  }`}
                >
                  {item.label}
                </SpaAnchor>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
        {route === '/features' && <FeaturesPageContent onNavigate={onNavigate} />}
        {route === '/guide' && <GuidePageContent onNavigate={onNavigate} />}
        {route === '/privacy' && <PrivacyPageContent isKr={isKr} onNavigate={onNavigate} />}
        {route === '/terms' && <TermsPageContent isKr={isKr} onNavigate={onNavigate} />}
      </main>

      {/* Editorial Footer */}
      <footer className="border-t border-[var(--border-structural)] bg-[var(--bg-surface)]/40">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[var(--text-tertiary)]">
          <div className="space-y-1 text-center sm:text-left">
            <p className="text-[var(--text-secondary)] font-medium">
              AI Podium · 로컬 우선 AI 지식 워크스페이스
            </p>
            <p>© 2026 AI Podium. All rights reserved.</p>
          </div>

          <nav aria-label="하단 링크" className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
            <SpaAnchor
              href="/"
              onNavigate={onNavigate}
              className="text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors"
            >
              홈
            </SpaAnchor>
            <span className="text-[var(--text-tertiary)]">·</span>
            <SpaAnchor
              href="/features"
              onNavigate={onNavigate}
              className="text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors"
            >
              주요 기능
            </SpaAnchor>
            <span className="text-[var(--text-tertiary)]">·</span>
            <SpaAnchor
              href="/guide"
              onNavigate={onNavigate}
              className="text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors"
            >
              사용 가이드
            </SpaAnchor>
            <span className="text-[var(--text-tertiary)]">·</span>
            <SpaAnchor
              href="/privacy"
              onNavigate={onNavigate}
              className="text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors"
            >
              개인정보처리방침
            </SpaAnchor>
            <span className="text-[var(--text-tertiary)]">·</span>
            <SpaAnchor
              href="/terms"
              onNavigate={onNavigate}
              className="text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors"
            >
              이용약관
            </SpaAnchor>
          </nav>
        </div>
      </footer>
    </div>
  );
};

const FeaturesPageContent: React.FC<{ onNavigate: (path: string) => void }> = ({ onNavigate }) => (
  <div className="space-y-14">
    {/* Hero */}
    <section className="space-y-5 pb-10 border-b border-[var(--border-structural)]">
      <p className="text-xs font-medium tracking-wide text-[var(--accent-primary)]">
        주요 기능 소개
      </p>
      <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[var(--text-main)] leading-tight break-keep">
        데이터 주권을 지키며 완성하는
        <br className="hidden sm:inline" /> 통합 AI 문서 워크스페이스
      </h1>
      <p className="text-sm sm:text-base text-[var(--text-secondary)] max-w-2xl leading-relaxed break-keep">
        AI Podium은 로컬 우선 보안 아키텍처 위에 AI 워드프로세서, 오프라인 로컬 모델 실행,
        기준 문서 적합성 검사, 벡터 다이어그램 캔버스를 하나로 통합했습니다.
      </p>
      <div className="flex flex-wrap items-center gap-3 pt-2">
        <SpaAnchor
          href="/"
          onNavigate={onNavigate}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#F1F5F9] hover:bg-white text-[#0F172A] text-sm font-semibold transition-colors"
        >
          <span>워크스페이스 시작하기</span>
          <ArrowRight className="w-4 h-4" />
        </SpaAnchor>
        <SpaAnchor
          href="/guide"
          onNavigate={onNavigate}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[var(--bg-surface)] hover:bg-[var(--bg-editor)] text-[var(--text-main)] border border-[var(--border-structural)] text-sm font-medium transition-colors"
        >
          <BookOpen className="w-4 h-4 text-[var(--accent-primary)]" />
          <span>사용 가이드 보기</span>
        </SpaAnchor>
      </div>
    </section>

    {/* 5 Core Feature Sections */}
    <section aria-label="핵심 기능 목록" className="space-y-6">
      {FEATURES_ITEMS.map((feature) => {
        const Icon = feature.icon;
        return (
          <article
            key={feature.id}
            id={feature.id}
            className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-structural)] p-6 sm:p-8 transition-colors hover:border-[var(--border-luminous)]"
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-5 space-y-3">
                <div className="inline-flex items-center gap-2 text-xs font-medium text-[var(--accent-primary)]">
                  <span className="w-8 h-8 rounded-lg bg-[var(--accent-primary)]/10 border border-[var(--accent-primary)]/20 flex items-center justify-center">
                    <Icon className="w-4 h-4" />
                  </span>
                  <span>{feature.eyebrow}</span>
                </div>
                <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-[var(--text-main)] break-keep">
                  {feature.title}
                </h2>
              </div>

              <div className="lg:col-span-7 space-y-4">
                <p className="text-sm text-[var(--text-secondary)] leading-relaxed break-keep">
                  {feature.summary}
                </p>
                <ul className="space-y-2 pt-2 border-t border-[var(--border-structural)]">
                  {feature.bullets.map((bullet) => (
                    <li
                      key={bullet}
                      className="flex items-start gap-2.5 text-xs sm:text-sm text-[var(--text-muted)] leading-relaxed break-keep"
                    >
                      <CheckCircle2 className="w-4 h-4 text-[var(--secondary-accent)] shrink-0 mt-0.5" />
                      <span>{bullet}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </article>
        );
      })}
    </section>

    {/* Bottom CTA */}
    <section className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-structural)] p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5">
      <div className="space-y-1.5">
        <h2 className="text-lg sm:text-xl font-semibold text-[var(--text-main)] tracking-tight">
          별도 설치나 회원가입 없이 바로 시작하세요
        </h2>
        <p className="text-xs sm:text-sm text-[var(--text-muted)] leading-relaxed break-keep">
          브라우저에서 즉시 로컬 워크스페이스를 열고 나만의 AI 오케스트라를 구성할 수 있습니다.
        </p>
      </div>
      <SpaAnchor
        href="/"
        onNavigate={onNavigate}
        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#F1F5F9] hover:bg-white text-[#0F172A] text-sm font-semibold transition-colors shrink-0"
      >
        <span>워크스페이스 시작하기</span>
        <ArrowRight className="w-4 h-4" />
      </SpaAnchor>
    </section>
  </div>
);

const GuidePageContent: React.FC<{ onNavigate: (path: string) => void }> = ({ onNavigate }) => (
  <div className="space-y-14">
    {/* Hero */}
    <section className="space-y-5 pb-10 border-b border-[var(--border-structural)]">
      <p className="text-xs font-medium tracking-wide text-[var(--accent-primary)]">
        사용 가이드 및 자주 묻는 질문
      </p>
      <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[var(--text-main)] leading-tight break-keep">
        5분 만에 시작하는
        <br className="hidden sm:inline" /> AI Podium 실전 워크플로
      </h1>
      <p className="text-sm sm:text-base text-[var(--text-secondary)] max-w-2xl leading-relaxed break-keep">
        AI 모델 연결부터 슬래시 명령어 집필, SSOT 문서 적합성 검증, 다중 형식 내보내기까지
        핵심 사용 흐름을 단계별로 정리했습니다.
      </p>
      <div className="flex flex-wrap items-center gap-3 pt-2">
        <SpaAnchor
          href="/"
          onNavigate={onNavigate}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#F1F5F9] hover:bg-white text-[#0F172A] text-sm font-semibold transition-colors"
        >
          <span>워크스페이스 시작하기</span>
          <ArrowRight className="w-4 h-4" />
        </SpaAnchor>
        <SpaAnchor
          href="/features"
          onNavigate={onNavigate}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[var(--bg-surface)] hover:bg-[var(--bg-editor)] text-[var(--text-main)] border border-[var(--border-structural)] text-sm font-medium transition-colors"
        >
          <Layers className="w-4 h-4 text-[var(--accent-primary)]" />
          <span>주요 기능 살펴보기</span>
        </SpaAnchor>
      </div>
    </section>

    {/* Step-by-Step Guide */}
    <section aria-labelledby="guide-steps-heading" className="space-y-6">
      <div className="space-y-1">
        <h2 id="guide-steps-heading" className="text-xl sm:text-2xl font-semibold text-[var(--text-main)] tracking-tight">
          단계별 시작 가이드
        </h2>
        <p className="text-xs sm:text-sm text-[var(--text-muted)]">
          처음 워크스페이스를 연 뒤 순서대로 따라 하면 모든 핵심 기능을 바로 활용할 수 있습니다.
        </p>
      </div>

      <ol className="space-y-5">
        {GUIDE_STEPS.map((item) => {
          const Icon = item.icon;
          return (
            <li
              key={item.step}
              className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-structural)] p-6 sm:p-7 space-y-4"
            >
              <div className="flex items-start gap-4">
                <div className="w-10 h-10 rounded-lg bg-[var(--accent-primary)]/10 border border-[var(--accent-primary)]/20 flex items-center justify-center text-[var(--accent-primary)] shrink-0">
                  <Icon className="w-5 h-5" />
                </div>
                <div className="space-y-1.5 min-w-0">
                  <span className="text-[11px] font-mono text-[var(--accent-primary)]">
                    STEP {item.step}
                  </span>
                  <h3 className="text-lg font-semibold text-[var(--text-main)] tracking-tight break-keep">
                    {item.title}
                  </h3>
                  <p className="text-sm text-[var(--text-secondary)] leading-relaxed break-keep">
                    {item.description}
                  </p>
                </div>
              </div>

              <ul className="space-y-2 pt-3 border-t border-[var(--border-structural)] sm:pl-14">
                {item.details.map((detail) => (
                  <li
                    key={detail}
                    className="flex items-start gap-2.5 text-xs sm:text-sm text-[var(--text-muted)] leading-relaxed break-keep"
                  >
                    <CheckCircle2 className="w-4 h-4 text-[var(--secondary-accent)] shrink-0 mt-0.5" />
                    <span>{detail}</span>
                  </li>
                ))}
              </ul>
            </li>
          );
        })}
      </ol>
    </section>

    {/* FAQ Section */}
    <section aria-labelledby="guide-faq-heading" className="space-y-6 pt-4 border-t border-[var(--border-structural)]">
      <div className="flex items-center gap-2.5">
        <HelpCircle className="w-5 h-5 text-[var(--accent-primary)]" />
        <h2 id="guide-faq-heading" className="text-xl sm:text-2xl font-semibold text-[var(--text-main)] tracking-tight">
          자주 묻는 질문
        </h2>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {GUIDE_FAQS.map((faq) => (
          <article
            key={faq.q}
            className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-structural)] p-5 space-y-2"
          >
            <h3 className="text-sm sm:text-base font-semibold text-[var(--text-main)] leading-snug break-keep">
              {faq.q}
            </h3>
            <p className="text-xs sm:text-sm text-[var(--text-muted)] leading-relaxed break-keep">
              {faq.a}
            </p>
          </article>
        ))}
      </div>
    </section>

    {/* Bottom CTA */}
    <section className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-structural)] p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5">
      <div className="space-y-1.5">
        <h2 className="text-lg sm:text-xl font-semibold text-[var(--text-main)] tracking-tight">
          지금 바로 첫 기준 문서를 작성해 보세요
        </h2>
        <p className="text-xs sm:text-sm text-[var(--text-muted)] leading-relaxed break-keep">
          게스트 모드로 즉시 체험하거나 마스터 PIN을 설정해 암호화 로컬 볼트를 시작할 수 있습니다.
        </p>
      </div>
      <SpaAnchor
        href="/"
        onNavigate={onNavigate}
        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#F1F5F9] hover:bg-white text-[#0F172A] text-sm font-semibold transition-colors shrink-0"
      >
        <span>워크스페이스 시작하기</span>
        <ArrowRight className="w-4 h-4" />
      </SpaAnchor>
    </section>
  </div>
);

const PrivacyPageContent: React.FC<{ isKr: boolean; onNavigate: (path: string) => void }> = ({
  isKr,
  onNavigate,
}) => (
  <article className="max-w-3xl mx-auto space-y-8">
    <header className="space-y-3 pb-6 border-b border-[var(--border-structural)]">
      <div className="inline-flex items-center gap-2 text-xs font-medium text-[var(--accent-primary)]">
        <ShieldCheck className="w-4 h-4" />
        <span>aipodium.net · {isKr ? '개인정보 보호법 준수 선언' : 'PIPA Compliance Statement'}</span>
      </div>
      <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-main)]">
        {isKr ? 'AI Podium 개인정보처리방침' : 'AI Podium Privacy Policy'}
      </h1>
      <p className="text-xs text-[var(--text-tertiary)] font-mono">
        {isKr ? '개정 시행일: 2026년 9월 9일' : 'Effective: September 9, 2026'}
      </p>
    </header>

    <div className="p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-structural)] flex items-start gap-3">
      <ShieldCheck className="w-5 h-5 text-[var(--accent-primary)] shrink-0 mt-0.5" />
      <div className="space-y-1 text-xs sm:text-sm leading-relaxed">
        <h2 className="font-semibold text-[var(--text-main)]">
          {isKr ? '설계 단계부터 반영된 서버 저장 정보 제로 정책' : 'Zero Server-Side Data Collection Policy'}
        </h2>
        <p className="text-[var(--text-secondary)]">
          {isKr
            ? '본 서비스는 개인정보 보호법 제3조에 따라 사용자의 개인 식별 정보 및 기밀 학술 연구 데이터를 일절 서버로 전송하거나 수집하지 않도록 설계되었습니다.'
            : 'In accordance with strict personal data minimization principles, AI Podium does not transmit, collect, or store any of your private manuscripts, keys, or logs on external servers.'}
        </p>
      </div>
    </div>

    <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
      {isKr
        ? 'AI Podium은 이용자의 개인정보를 중요시하며, 대한민국의 「개인정보 보호법」 등 관련 법령을 철저히 준수합니다.'
        : 'AI Podium ("the Service") highly values user privacy and complies fully with the Personal Information Protection Act (PIPA) of the Republic of Korea and applicable standard regulations.'}
    </p>

    <div className="space-y-6">
      <section className="space-y-2 pb-6 border-b border-[var(--border-structural)]">
        <h2 className="text-base sm:text-lg font-semibold text-[var(--text-main)]">
          {isKr ? '1. 개인정보의 수집 및 이용 목적' : '1. Purposes of Processing'}
        </h2>
        <p className="text-sm text-[var(--text-muted)] leading-relaxed">
          {isKr
            ? '본 서비스는 별도의 회원가입 절차가 없으며, 운영자 서버로 이용자의 어떠한 개인정보(이름, 이메일, 작성 문서, 대화 기록 등)도 수집·저장하지 않는 100% 로컬 우선 방식으로 동작합니다.'
            : 'The Service operates entirely under a 100% Local-First architecture. No signup is required, and the operator never collects, mirrors, or processes any user personal data, draft files, or conversation logs on its servers.'}
        </p>
      </section>

      <section className="space-y-2 pb-6 border-b border-[var(--border-structural)]">
        <h2 className="text-base sm:text-lg font-semibold text-[var(--text-main)]">
          {isKr ? '2. 수집하는 개인정보 항목 및 수집 방법' : '2. Items Collected and Storage Location'}
        </h2>
        <div className="space-y-2 text-sm text-[var(--text-muted)] leading-relaxed">
          <p>
            <span className="text-[var(--text-secondary)] font-medium">
              {isKr ? '· 수집 항목:' : '· Collected Items:'}
            </span>{' '}
            {isKr ? '없음 · 서버 수집 정보 제로' : 'None (Zero Server Harvesting)'}
          </p>
          <p>
            <span className="text-[var(--text-secondary)] font-medium">
              {isKr ? '· 이용자 데이터의 저장 위치:' : '· Storage Location:'}
            </span>{' '}
            {isKr
              ? '이용자가 작성한 연구 문서, API 키, 설정 정보는 이용자 본인 기기의 브라우저 내 로컬 저장소에만 암호화되어 보관됩니다.'
              : 'All research documents, drafts, custom API credentials, and preference configs are saved locally and securely inside the browser environment (IndexedDB / LocalStorage) on your device.'}
          </p>
        </div>
      </section>

      <section className="space-y-2 pb-6 border-b border-[var(--border-structural)]">
        <h2 className="text-base sm:text-lg font-semibold text-[var(--text-main)]">
          {isKr ? '3. 개인정보의 보유 및 이용 기간' : '3. Retention and Disposal'}
        </h2>
        <p className="text-sm text-[var(--text-muted)] leading-relaxed">
          {isKr
            ? '서버에 저장되는 개인정보가 없으므로 별도의 보유 및 파기 절차가 존재하지 않습니다. 이용자가 브라우저의 사이트 데이터 삭제를 실행하거나 앱 내 저장 데이터를 삭제하면 즉시 영구 소멸됩니다.'
            : 'Since no data is stored or mirrored server-side, there are no separate retention schedules or deletion workflows on our part. Cleanses or local browser data wipes directly execute irreversible self-destruction.'}
        </p>
      </section>

      <section className="space-y-2 pb-6 border-b border-[var(--border-structural)]">
        <h2 className="text-base sm:text-lg font-semibold text-[var(--text-main)]">
          {isKr ? '4. 제3자 제공 및 처리위탁' : '4. Third-Party Sharing & Transfers'}
        </h2>
        <p className="text-sm text-[var(--text-muted)] leading-relaxed">
          {isKr
            ? '서비스는 이용자의 데이터를 제3자에게 제공하거나 외부 서버로 위탁 처리하지 않습니다. 단, 이용자가 직접 입력한 개인 API 키를 통해 직접 호출하는 외부 AI 서비스 제공사와의 통신은 이용자의 직접적인 요청에 의해서만 실행됩니다.'
            : 'The Service does not transmit or share your local records with third parties. Telemetry-free connections are established directly with the respective LLM providers (e.g., OpenAI, Google Gemini) solely based on your explicit execution and configured BYOK keys.'}
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base sm:text-lg font-semibold text-[var(--text-main)]">
          {isKr ? '5. 개인정보 보호책임자 및 문의처' : '5. Compliance & Contact Officers'}
        </h2>
        <div className="space-y-1.5 text-sm text-[var(--text-muted)] leading-relaxed">
          <p>
            · <span className="text-[var(--text-secondary)] font-medium">{isKr ? '서비스명:' : 'Service Name:'}</span>{' '}
            AI Podium (aipodium.net)
          </p>
          <p>
            · <span className="text-[var(--text-secondary)] font-medium">{isKr ? '문의 이메일:' : 'Inquiries:'}</span>{' '}
            maestro@aipodium.net
          </p>
          <p>
            · <span className="text-[var(--text-secondary)] font-medium">{isKr ? '운영본부:' : 'Entity:'}</span>{' '}
            {isKr
              ? '한국센터글로벌네트워크 지식관리실 · 사업자등록번호 141-82-83410'
              : 'Korean Center Global Network Knowledge Management Division (Registration: 141-82-83410)'}
          </p>
        </div>
      </section>
    </div>

    <div className="pt-6 border-t border-[var(--border-structural)] flex flex-wrap items-center justify-between gap-3">
      <SpaAnchor
        href="/terms"
        onNavigate={onNavigate}
        className="text-xs sm:text-sm text-[var(--accent-primary)] hover:underline"
      >
        {isKr ? '서비스 이용약관 보기' : 'View Terms of Service'}
      </SpaAnchor>
      <SpaAnchor
        href="/"
        onNavigate={onNavigate}
        className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#F1F5F9] hover:bg-white text-[#0F172A] text-xs sm:text-sm font-semibold transition-colors"
      >
        <span>워크스페이스 시작하기</span>
        <ArrowRight className="w-4 h-4" />
      </SpaAnchor>
    </div>
  </article>
);

const TermsPageContent: React.FC<{ isKr: boolean; onNavigate: (path: string) => void }> = ({
  isKr,
  onNavigate,
}) => (
  <article className="max-w-3xl mx-auto space-y-8">
    <header className="space-y-3 pb-6 border-b border-[var(--border-structural)]">
      <div className="inline-flex items-center gap-2 text-xs font-medium text-[var(--accent-primary)]">
        <FileText className="w-4 h-4" />
        <span>aipodium.net · {isKr ? '이용 조건 및 면책 사항' : 'Service Conditions & Disclaimers'}</span>
      </div>
      <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-main)]">
        {isKr ? 'AI Podium 서비스 이용약관' : 'AI Podium Terms of Service'}
      </h1>
      <p className="text-xs text-[var(--text-tertiary)] font-mono">
        {isKr ? '개정 시행일: 2026년 9월 9일' : 'Effective Date: September 9, 2026'}
      </p>
    </header>

    <div className="p-4 rounded-xl bg-amber-950/25 border border-amber-500/25 flex items-start gap-3">
      <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
      <div className="space-y-1 text-xs sm:text-sm leading-relaxed">
        <h2 className="font-semibold text-amber-300">
          {isKr ? '핵심 이용 규정 및 동의 안내' : 'Key Terms & Agreement Requirements'}
        </h2>
        <p className="text-[var(--text-secondary)]">
          {isKr
            ? 'AI Podium은 서버를 두지 않는 독립 실행형 응용프로그램으로, 데이터를 자체 보관해야 하며 외부 연동 과금의 주체가 이용자 본인임을 동의한 후 이용이 가능합니다.'
            : 'AI Podium is a standalone, serverless application. Utilization is conditional on accepting local-custody backup responsibilities and BYOK client-side subscription expenses.'}
        </p>
      </div>
    </div>

    <div className="space-y-6">
      <section className="space-y-2 pb-6 border-b border-[var(--border-structural)]">
        <h2 className="text-base sm:text-lg font-semibold text-[var(--text-main)]">
          {isKr ? '제1조 목적' : 'Article 1 (Purpose)'}
        </h2>
        <p className="text-sm text-[var(--text-muted)] leading-relaxed">
          {isKr
            ? '본 약관은 AI Podium이 제공하는 로컬 기반 지식 관리 및 AI 보조 프로그램의 이용 조건 및 절차에 관한 사항을 규정함을 목적으로 합니다.'
            : 'These Terms govern the rules, responsibilities, and conditions for utilizing the client-side local-first research assistance software offered via aipodium.net.'}
        </p>
      </section>

      <section className="space-y-2 pb-6 border-b border-[var(--border-structural)]">
        <h2 className="text-base sm:text-lg font-semibold text-[var(--text-main)]">
          {isKr ? '제2조 용어의 정의' : 'Article 2 (Definitions)'}
        </h2>
        <div className="space-y-2 text-sm text-[var(--text-muted)] leading-relaxed">
          <p>
            <span className="text-[var(--text-secondary)] font-medium">
              {isKr ? '· "서비스":' : '· "Service":'}
            </span>{' '}
            {isKr
              ? 'aipodium.net을 통해 제공되는 로컬 우선 연구 및 문서 작성 소프트웨어를 의미합니다.'
              : 'the Local-First research and compilation workspace delivered through the aipodium.net portal.'}
          </p>
          <p>
            <span className="text-[var(--text-secondary)] font-medium">
              {isKr ? '· "개인 API 키 연동":' : '· "BYOK (Bring Your Own Key)":'}
            </span>{' '}
            {isKr
              ? '이용자가 직접 발급받은 외부 AI 서비스의 API 키를 등록하여 사용하는 방식을 의미합니다.'
              : 'bringing your own custom API keys directly from generative model providers to enable secure client-side model execution.'}
          </p>
        </div>
      </section>

      <section className="space-y-2 pb-6 border-b border-[var(--border-structural)]">
        <h2 className="text-base sm:text-lg font-semibold text-[var(--text-main)]">
          {isKr ? '제3조 데이터의 관리 및 책임' : 'Article 3 (Data Custody & Responsibility)'}
        </h2>
        <ol className="list-decimal list-inside space-y-2 text-sm text-[var(--text-muted)] leading-relaxed">
          <li>
            {isKr
              ? '모든 생성 문서 및 설정 데이터는 이용자의 기기 브라우저에만 저장됩니다.'
              : "All draft archives, records, indexes, and structures remain isolated entirely on the user's local hardware / browser cache."}
          </li>
          <li>
            <span className="text-[var(--text-secondary)] font-medium">
              {isKr
                ? '기기 변경, 브라우저 캐시 삭제, 마스터 PIN 및 복구 키 분실 등으로 발생하는 데이터 손실의 책임은 이용자 본인에게 있습니다.'
                : 'Data losses originating from machine migrations, hardware failure, manual browser cache clearing, or the misplacement of access credentials (PIN / Recovery Keys) reside solely and fully with the user.'}
            </span>
          </li>
        </ol>
      </section>

      <section className="space-y-2 pb-6 border-b border-[var(--border-structural)]">
        <h2 className="text-base sm:text-lg font-semibold text-[var(--text-main)]">
          {isKr ? '제4조 외부 API 이용 및 비용' : 'Article 4 (API Operations & Costs)'}
        </h2>
        <ol className="list-decimal list-inside space-y-2 text-sm text-[var(--text-muted)] leading-relaxed">
          <li>
            {isKr
              ? '이용자가 등록한 API 키의 사용에 따라 발생하는 외부 AI 서비스의 이용 요금은 이용자 본인이 부담합니다.'
              : 'Billing costs, subscription thresholds, and tokens spent with external AI companies (OpenAI, Google, Anthropic, etc.) due to local actions are fully paid by the user.'}
          </li>
          <li>
            {isKr
              ? '서비스는 API 키 유출을 방지하기 위해 로컬 암호화를 적용하나, 이용자 기기의 보안 관리 소홀로 인한 키 유출에 대해서는 책임을 지지 않습니다.'
              : 'While the workspace enforces local cryptographic standards to safeguard registered keys, any leakage arising from client hardware intrusion or insecure credential storage falls beyond our liability.'}
          </li>
        </ol>
      </section>

      <section className="space-y-2">
        <h2 className="text-base sm:text-lg font-semibold text-[var(--text-main)]">
          {isKr ? '제5조 면책조항' : 'Article 5 (Disclaimers & Warranties)'}
        </h2>
        <ol className="list-decimal list-inside space-y-2 text-sm text-[var(--text-muted)] leading-relaxed">
          <li>
            {isKr
              ? '본 서비스는 베타 버전으로 제공되며, 성능 개선을 위해 사전 고지 없이 업데이트될 수 있습니다.'
              : 'The platform is distributed as a Beta v1.0 software. Features, schemas, and properties may alter or adapt over time to enhance research metrics.'}
          </li>
          <li>
            <span className="text-[var(--text-secondary)] font-medium">
              {isKr
                ? 'AI가 생성한 결과물의 학술적·법적 검증 책임은 이용자에게 있습니다.'
                : 'Responsibility for citation verification, thesis validation, plagiarism prevention, and compliance with institutional reviews regarding AI-assisted materials remains strictly with the user.'}
            </span>
          </li>
        </ol>
      </section>
    </div>

    <div className="pt-6 border-t border-[var(--border-structural)] flex flex-wrap items-center justify-between gap-3">
      <SpaAnchor
        href="/privacy"
        onNavigate={onNavigate}
        className="text-xs sm:text-sm text-[var(--accent-primary)] hover:underline"
      >
        {isKr ? '개인정보처리방침 보기' : 'View Privacy Policy'}
      </SpaAnchor>
      <SpaAnchor
        href="/"
        onNavigate={onNavigate}
        className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#F1F5F9] hover:bg-white text-[#0F172A] text-xs sm:text-sm font-semibold transition-colors"
      >
        <span>워크스페이스 시작하기</span>
        <ArrowRight className="w-4 h-4" />
      </SpaAnchor>
    </div>
  </article>
);
