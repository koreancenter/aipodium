# 🚀 Welcome to AI Podium (Guest Mode)

안녕하세요! **AI Podium**에 게스트 모드로 오신 것을 환영합니다.

AI Podium은 파편화된 정보와 지식을 모아 **단일 진실 공급원(SSOT, Single Source of Truth)**으로 만들고, 다양한 산출물로 재가공하는 **차세대 지식 엔지니어링 & AI 오케스트레이션 워크스페이스**입니다.

---

## 🛡️ 게스트 모드(Guest Mode) 보안 및 동작 방식

- **100% 브라우저 로컬 격리 (Client-Side Only)**:
  - 게스트 세션의 모든 마크다운 파일, 프로젝트 폴더, 대화 기록은 사용자의 브라우저 로컬 스토리지(`IndexedDB` & `localStorage`)에만 안전하게 보관됩니다.
  - 서버나 외부 데이터베이스(Cloudflare D1)로 문서가 전송되거나 기록되지 않습니다.
- **BYOK (Bring Your Own Key) & Local AI**:
  - 사용자 본인의 API Key(Gemini, OpenAI 등)를 직접 등록하여 사용하거나, 로컬에서 실행 중인 **Ollama**(`http://localhost:11434`)를 무료로 연결하여 무제한 AI 코딩 및 추론을 수행할 수 있습니다.
- **서버 비용 제로 & 완전한 프라이버시**:
  - 로컬 AI 모델 이용 시 외부 인터넷 연결 없이도 오프라인에서 안전하게 AI 지식 작업을 수행할 수 있습니다.

---

## ⚡ 빠른 시작 가이드

1. **3-Pane 인터페이스 둘러보기**:
   - **좌측 패널 (AI Chat)**: AI 어시스턴트와 실시간 대화 및 브레인스토밍
   - **중앙 패널 (SSOT Markdown Editor)**: 실시간 양방향 마크다운 에디터 & 뷰어
   - **우측 패널 (Project Explorer)**: 워크스페이스 파일 및 폴더 구조 관리
2. **AI 대화 내용을 SSOT 문서로 수집하기**:
   - 좌측 채팅에서 AI 응답 하단의 **[SSOT 에디터로 보내기]** 버튼을 클릭하면 실시간으로 현재 문서에 지식이 축적됩니다.
3. **2차 통합 가공 엔진 실행**:
   - 상단 메뉴의 **[기본 문서 생성] (Ctrl+K)** 또는 툴바의 **2차 가공 버튼**을 눌러 매뉴얼, 슬라이드, 스프레드시트 등으로 즉시 변환해 보세요.

---

*💡 게스트 모드에서 작업한 모든 내용은 상단 프로필을 통해 계정을 생성하거나 로그인 시 그대로 보존되어 계정에 연동됩니다.*

# 🚀 Welcome to AI Podium (Guest Mode)

Hello! Welcome to **AI Podium** in Guest Mode.

AI Podium is a **next-generation knowledge engineering & AI orchestration workspace** designed to aggregate fragmented information and knowledge into a **Single Source of Truth (SSOT)** and transform it into various outputs.

---

## 🛡️ Guest Mode: Security & How It Works

- **100% Browser-Based Isolation (Client-Side Only)**:
- All Markdown files, project folders, and conversation logs from your guest session are securely stored solely within your browser's local storage (`IndexedDB` & `localStorage`). 
- No documents are transmitted to or recorded on servers or external databases (such as Cloudflare D1).
- **BYOK (Bring Your Own Key) & Local AI**:
- You can use your own API keys (e.g., Gemini, OpenAI) or connect to a locally running **Ollama** instance (`http://localhost:11434`) for free to perform unlimited AI coding and inference.
- **Zero Server Costs & Complete Privacy**:
- When using local AI models, you can safely perform AI-driven knowledge tasks offline, without requiring an external internet connection. ---

## ⚡ Quick Start Guide

1. **Explore the 3-Pane Interface**:
- **Left Panel (AI Chat)**: Engage in real-time conversations and brainstorming with the AI ​​assistant.
- **Center Panel (SSOT Markdown Editor)**: Real-time, two-way Markdown editor and viewer.
- **Right Panel (Project Explorer)**: Manage your workspace file and folder structure.
2. **Capture AI Conversations into SSOT Documents**:
- Click the **[Send to SSOT Editor]** button located below the AI's response in the chat panel to instantly accumulate knowledge into your current document.
3. **Run the Secondary Processing Engine**:
- Click **[Generate SSOT] (Ctrl+K)** in the top menu or the **Secondary Processing button** on the toolbar to instantly convert your content into manuals, slides, spreadsheets, and more.

---

## 🔧 Operator Setup: Google Drive (one-time)

End users never configure this. The deployer sets it once:

1. In Google Cloud Console, enable the **Google Drive API** (and **Google Picker API**) and create an **OAuth client ID** of type *Web application*.
2. Add `http://localhost:3000` and your production origin to *Authorized JavaScript origins*. Keep the consent screen in *Testing* with test users, or publish it for public use.
3. Set `VITE_GOOGLE_CLIENT_ID` (see `.env.example`) in `.env.local` for development and in the Cloudflare build environment variables for production, then rebuild. The client ID is public; never add a client secret.

If the variable is missing, the Google Drive connect button is disabled and users see a plain notice, while local file open/save keeps working.

---

## Ollama proxy and reverse proxy setup

The server-side Ollama proxy accepts HTTP(S) endpoints on `localhost`, `127.0.0.1`, and `[::1]` by default. To permit additional trusted hosts, set `ALLOWED_OLLAMA_HOSTS` to a comma-separated list of exact hostnames or IP addresses, without ports or schemes (for example, `ollama.internal,192.168.1.10`). IPv6 addresses use brackets. Link-local addresses are always rejected, and redirects are not followed. Only allow hosts whose DNS and services you trust.

The server trusts one reverse proxy hop for client IP resolution. Deploy it behind exactly one trusted proxy that overwrites incoming `X-Forwarded-For` headers, and prevent clients from reaching the server directly; otherwise clients can spoof their IP and bypass rate limits.

---

*💡 Any work done in Guest Mode will be preserved and linked to your account once you sign up or log in via the profile menu at the top.*

## 언어 설정

앱은 브라우저의 우선 언어 목록에서 지원되는 첫 번째 언어를 기본값으로 사용합니다. 환경 설정의 **언어** 항목에서 브라우저 설정을 계속 따르거나 한국어·영어를 직접 고정할 수 있습니다. 로그인 화면의 `AUTO` 선택으로 브라우저 설정으로 돌아갈 수도 있습니다.

Language preference

The app defaults to the first supported language in your browser’s preferred language list. In Preferences → Language, follow browser settings or pin Korean or English. Select `AUTO` on the sign-in screen to return to the browser default.
