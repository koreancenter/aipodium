# DESIGN.md — AI Podium 디자인 시스템 (Design Constitution v3.0)

본 문서는 AI Podium의 모든 프론트엔드 컴포넌트, 3단 IDE 워크벤치, 모달, 팝오버, 에디터 스타일링을 관통하는 단일 기준(Single Source of Truth)입니다. Project-K 및 Vibe Calendar와 패밀리 톤앤매너를 공유하며 **Cool Obsidian Surface · Pure Jewel Inlay · Layered Glass Restraint · Print-Safe Paper Lock** 원칙을 따릅니다.

---

## 1. 디자인 철학

- **Cool Obsidian 워크벤치 기본값 + 사계절 테마 선택**: 기본 캔버스는 장시간 문서 집필과 코딩에 최적화된 **Cool Obsidian Dark (`#0A0C10` ~ `#151822`)** 를 사용하며, 환경설정에서 한국 사계절 테마(`spring`, `summer`, `autumn`, `winter`)를 선택할 수 있습니다.
- **절제된 색채와 주얼 인레이 (Pure Jewel Inlay)**: 카드·행 전체를 원색으로 채우거나 두꺼운 좌측 컬러 바(`border-l-4`)를 남발하지 않습니다. 모델 공급자, 파일 유형, 감사 심각도 등 의미 구분은 **6px 도트(`.ap-jewel-dot`)**, **언박스드 인라인 텍스트(`.ap-jewel-label`)**, **1px 방향성 마스크 그라데이션 호버 링(`.ap-jewel-card`)** 으로 절제해 표현합니다.
- **레이어별 질감 분리 (Layered Glass Restraint)**: 반투명 블러 유리 질감(`.ap-glass-popover`, `.ap-glass-modal`)은 모달·드롭다운·명령 팔레트·인라인 버블 같은 **부유 레이어에만** 제한 적용합니다. 중앙 에디터, 채팅 본문, 고밀도 표는 블러 없는 선명한 단색 표면을 유지합니다.
- **인쇄 안전 문서 보호 (Print-Safe Paper Lock)**: 다크 모드에서 인쇄하거나 PDF로 출력하더라도 `@media print`는 항상 **밝은 종이색(`#FFFFFF`)과 어두운 잉크(`#1F2328`)** 로 고정됩니다.
- **순수 한국어 라벨링 & 플랫 IDE 계층**: 불필요한 괄호 영문 병기(`(Open)`, `(Save)`, `(SSOT)` 등)를 배제하고, 박스-인-박스 중첩 대신 1px 헤어라인(`rgba(255, 255, 255, 0.08)`)과 서피스 명도 차이로 영역을 구분합니다.

---

## 2. 핵심 컬러 토큰 (`src/index.css`)

### 2.1 표면 · 텍스트 · 경계선 (Cool Obsidian Default)

| 토큰 | 값 | 용도 |
| --- | --- | --- |
| `--bg-main` / `--bg-activity` | `#0A0C10` | 앱 전역 프레임, 상단 바, 액티비티 레일 |
| `--bg-surface` / `--bg-sidebar` | `#0E1017` | 좌측 AI 패널, 우측 탐색기, 보조 패널 |
| `--bg-editor` | `#12151E` | 중앙 문서·코드 에디터 캔버스 |
| `--bg-elevated` | `#151822` | 모달·팝오버 기준 표면 |
| `--border-hairline` / `--border-structural` | `rgba(255, 255, 255, 0.08)` | 기본 1px 경계선 |
| `--border-luminous` | `rgba(255, 255, 255, 0.16)` | 강조 및 호버 경계선 |
| `--text-main` | `#F4F6FA` | 제목, 본문, 주요 활성 값 |
| `--text-secondary` | `#C9D1E0` | 보조 레이블, 설명문 |
| `--text-muted` | `#A1ABBF` | 메타데이터, 힌트 텍스트 |
| `--text-tertiary` | `#7C879C` | 비활성/플레이스홀더 텍스트 |
| `--accent-primary` | `#73B0FA` | 사파이어 포인트 액센트 (화면 3% 미만 절제) |
| `--secondary-accent` | `#56D4A8` | 에메랄드 완료/활성 상태 |
| `--btn-primary-bg` / `--btn-primary-fg` | `#F1F5F9` / `#0F172A` | 고대비 모노크롬 Primary CTA |

### 2.2 부유 유리 표면 (Overlays Only)

- **`.ap-glass-popover`** (`--glass-popover-bg`): 드롭다운, 모델 선택기, 프로필 메뉴, 인라인 버블 메뉴 (`backdrop-filter: blur(14px) saturate(140%)` + `1px` 상단 내부 하이라이트)
- **`.ap-glass-modal`** (`--glass-modal-bg`): `BaseModal` 기반 표준 모달 (`backdrop-filter: blur(16px) saturate(140%)` + `1px` 상단 내부 하이라이트)

### 2.3 주얼 액센트 토큰 (`.ap-jewel-*`)

| 클래스 | `--jewel-ink` | `--jewel-rgb` | 주요 용도 |
| --- | --- | --- | --- |
| `.ap-jewel-sapphire` | `#73B0FA` | `115, 176, 250` | Gemini / 클라우드 모델, 링크, 포커스 |
| `.ap-jewel-emerald` | `#56D4A8` | `86, 212, 168` | Ollama 로컬 모델, 완료/정상 상태 |
| `.ap-jewel-amethyst` | `#C596F8` | `197, 150, 248` | WebGPU / 오디오·멀티모달 |
| `.ap-jewel-gold` | `#E6C875` | `230, 200, 117` | 즐겨찾기, 주의·경고 |
| `.ap-jewel-rose` | `#F28799` | `242, 135, 153` | 오류, 삭제, 충돌 탐지 |
| `.ap-jewel-indigo` | `#8B96F8` | `139, 150, 248` | 보조 액센트 |
| `.ap-jewel-amber` | `#E3AB5B` | `227, 171, 91` | JSON / 데이터 포맷 |
| `.ap-jewel-slate` | `#94A3B8` | `148, 163, 184` | 중립 기본 폴백 |

---

## 3. 타이포그래피 & 스케일

- **기본 서체**: `Pretendard Variable`, `Pretendard`, `Inter`, `system-ui`, `-apple-system`, `sans-serif`
- **고정폭 서체**: `JetBrains Mono`, `Pretendard Variable`, `ui-monospace`, `monospace`
- **OpenType & 숫자 정렬**:
  - `body`: `font-feature-settings: "cv02", "cv03", "cv04", "cv11"`, 기본 `14px / 1.55`, 자간 `-0.01em`
  - 수치·타임스탬프·단축키·파일 카운터에는 `.tnum` 또는 `tabular-nums` 필수 적용
- **한글 가독성 하한 스케일**:
  - `.text-[10px]` → `11.5px / 1.4`
  - `.text-[11px]` → `12px / 1.45`
- **모바일 자동 확대 방지**: `@media (max-width: 767px) and (pointer: coarse)`에서 텍스트 입력 요소는 `font-size: 16px !important`로 고정.

---

## 4. 모달, 모션, 접근성 & 인쇄 규격

- **상단 고정 모달 (`BaseModal`)**: 중앙 정렬 대신 `pt-[7vh] sm:pt-[10vh]` 상단 앵커 + `.ap-glass-modal rounded-xl`을 적용해 탭 전환이나 오류 배너 표시 시 수직 흔들림을 제거합니다.
- **뷰포트 & 오버플로**: `100dvh` 기본, `html, body`에 `overflow-x: clip; overscroll-behavior-x: none;` 적용.
- **모션 & 피드백**:
  - `.ap-jewel-card::after`: `150ms cubic-bezier(0.16, 1, 0.3, 1)` `opacity` 단독 전환
  - `.vault-shake`: 잘못된 마스터 PIN/복구 키 입력 시 `180ms` 수평 흔들림 (`role="alert"` 병행)
  - `@media (prefers-reduced-motion: reduce)` 감지 시 모션 자동 비활성화
- **키보드 접근성**: 비입력 인터랙티브 요소에 전역 `:focus-visible` 포커스 링(`2px solid var(--accent-primary)`) 유지.
- **인쇄 보호 (`@media print`)**: A4 세로(`10mm 12mm`), 강제 라이트 페이퍼(`#FFFFFF` / `#1F2328`), `thead` 반복, `tr`·`.print-avoid-break` 분할 방지.
