import React from 'react';
import { X, Brain } from 'lucide-react';
import { BaseModal } from '../ui/BaseModal';

export interface AboutModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AboutModal: React.FC<AboutModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <BaseModal titleId="about-modal-title" onClose={onClose} className="max-w-md w-full p-6 space-y-5 font-sans">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 text-[var(--text-muted)] hover:text-[var(--text-main)] p-1.5 rounded-lg hover:bg-white/[0.06] transition cursor-pointer"
          title="닫기"
          aria-label="닫기"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="space-y-1 pt-1">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-[var(--accent-primary)]/10 border border-white/[0.08] flex items-center justify-center text-[var(--accent-primary)]">
              <Brain className="w-4 h-4" />
            </div>
            <h2 id="about-modal-title" className="text-base font-semibold text-[var(--text-main)] tracking-tight">AI Podium 정보</h2>
          </div>
          <p className="text-xs text-[var(--accent-primary)] font-mono">v0.1.0 전문 다중 인공지능 워크스테이션</p>
        </div>

        <div className="space-y-3 text-xs text-[var(--text-muted)] leading-relaxed">
          <p>
            AI Podium은 지능형 다중 인공지능 평가 라우팅, 실시간 마크다운 노트 및 목차 탐색기, 프로젝트·메모·폴더 연동 시스템, 차세대 다중 포맷 내보내기 엔진을 제공하는 통합 워크스테이션입니다.
          </p>
          <div className="bg-[var(--bg-surface)] p-3.5 rounded-lg border border-white/[0.07] text-[0.6875rem] space-y-1.5 font-mono text-[var(--text-muted)]">
            <div className="text-[var(--text-main)] font-semibold mb-1">핵심 아키텍처 사양</div>
            <div>• 쿨 슬레이트 다크 테마 기준 문서 워크스페이스</div>
            <div>• 통합 다중 탭 문서 탐색 바</div>
            <div>• 로컬 파일 시스템 및 브라우저 영구 저장소 연동</div>
            <div>• 가변 높이 인공지능 프롬프트 스튜디오 및 라우팅</div>
          </div>
        </div>

        <div className="flex justify-end pt-3 border-t border-white/[0.07]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg text-xs font-medium bg-[var(--btn-primary-bg)] hover:bg-white text-[var(--btn-primary-fg)] transition cursor-pointer"
          >
            닫기
          </button>
        </div>
    </BaseModal>
  );
};
