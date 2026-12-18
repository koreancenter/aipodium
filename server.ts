import 'dotenv/config';
import express from "express";
import compression from "compression";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import { validateOllamaEndpoint } from "./ollamaEndpoint";

// Sliding window rate limiter for API endpoints
interface RateLimitRecord {
  timestamps: number[];
}
const rateLimitMap = new Map<string, RateLimitRecord>();
const RATE_LIMIT_WINDOW_MS = 60 * 1000; // 1 minute
const MAX_REQUESTS_PER_WINDOW = 60; // 60 requests per minute

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const record = rateLimitMap.get(ip) || { timestamps: [] };
  const recent = record.timestamps.filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
  if (recent.length >= MAX_REQUESTS_PER_WINDOW) {
    return false;
  }
  recent.push(now);
  rateLimitMap.set(ip, { timestamps: recent });
  return true;
}

function getClientIp(req: express.Request): string {
  return req.ip || req.socket.remoteAddress || 'unknown';
}

function apiRateLimit(
  errorMessage = 'Too many requests. Please wait a moment before trying again.',
  extraFields: Record<string, unknown> = {}
): express.RequestHandler {
  return (req, res, next) => {
    if (!checkRateLimit(getClientIp(req))) {
      return res.status(429).json({ ...extraFields, error: errorMessage });
    }
    next();
  };
}

function resolveGeminiApiKey(clientApiKey: unknown, allowDots = false): string {
  let effectiveApiKey = process.env.GEMINI_API_KEY || '';
  if (typeof clientApiKey === 'string' && clientApiKey.trim()) {
    const trimmedKey = clientApiKey.trim();
    const pattern = allowDots ? /^[A-Za-z0-9_\-.]{20,128}$/ : /^[A-Za-z0-9_\-]{20,128}$/;
    if ((allowDots && trimmedKey.startsWith('AIza') && trimmedKey.length > 20) || pattern.test(trimmedKey)) {
      effectiveApiKey = trimmedKey;
    }
  }
  return effectiveApiKey;
}

function createGeminiClient(apiKey: string): GoogleGenAI {
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } }
  });
}

function extractGroundingSources(candidate: any): { title: string; url: string }[] {
  const groundingMetadata = candidate?.groundingMetadata;
  if (!Array.isArray(groundingMetadata?.groundingChunks)) return [];
  return groundingMetadata.groundingChunks
    .map((chunk: any) => ({
      title: chunk.web?.title || 'Google 웹 검색 출처',
      url: chunk.web?.uri || ''
    }))
    .filter((src: { title: string; url: string }) => Boolean(src.url));
}

function stripMarkdownFences(text: string): string {
  const trimmed = text.trim();
  if (trimmed.startsWith('```')) {
    return trimmed.replace(/^```[a-z]*\s*/i, '').replace(/```\s*$/, '').trim();
  }
  return trimmed;
}

function getRequestOrigin(req: express.Request): string {
  const host = req.get('host') || 'aipodium.net';
  const protocol = req.protocol === 'http' && !req.secure && host.includes('localhost') ? 'http' : 'https';
  return `${protocol}://${host}`;
}

// Cleanup stale rate limit records every 5 minutes
setInterval(() => {
  const now = Date.now();
  for (const [ip, record] of rateLimitMap.entries()) {
    const active = record.timestamps.filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
    if (active.length === 0) {
      rateLimitMap.delete(ip);
    } else {
      rateLimitMap.set(ip, { timestamps: active });
    }
  }
}, 5 * 60 * 1000).unref();

// Graceful local assistant response generator when Gemini API Key is not configured
function generateLocalAssistantResponse(message: string, editorContent: string, _systemInstruction: string): string {
  // General Chat / Markdown workspace analysis
  const hasDoc = Boolean(editorContent && editorContent.trim());
  const docLines = hasDoc ? editorContent.trim().split('\n') : [];
  const docTitle = docLines[0]?.replace(/^#+\s*/, '') || '현재 문서';

  let responseBody = '';

  if (/요약|정리|간략/i.test(message)) {
    if (hasDoc) {
      const headings = docLines.filter(l => l.startsWith('#')).slice(0, 8);
      responseBody = `**'${docTitle}' 문서 핵심 구조 분석**\n\n` +
        `현재 중앙 편집기에서 작업 중인 문서의 로컬 구조 분석 결과입니다:\n\n` +
        `1. **문서 규모**: 총 ${docLines.length}행 / 약 ${editorContent.length}글자\n` +
        `2. **주요 섹션 구성**:\n` +
        (headings.length > 0 
          ? headings.map(h => `   - ${h.replace(/^#+\s*/, '')}`).join('\n') 
          : '   - 단일 본문 섹션으로 구성됨') + '\n\n' +
        `3. **추천 가이드**: 에디터에서 슬래시 커맨드(\`/\`)를 사용하여 제목, 표, 체크리스트를 즉시 삽입할 수 있습니다.`;
    } else {
      responseBody = `현재 편집기에 작성된 문서가 없습니다. 중앙 에디터에 마크다운을 작성하거나 슬래시 커맨드(\`/\`)로 표준 서식 템플릿을 추가해 보세요.`;
    }
  } else if (/코드|함수|구현|스크립트|개발/i.test(message)) {
    responseBody = `**개발 가이드 및 코드 지원**\n\n` +
      `중앙 에디터에서 \`/code\` 슬래시 명령어를 입력하면 즉시 구문 강조 코드 블록을 삽입할 수 있습니다.\n\n` +
      `\`\`\`typescript\n` +
      `// 안전하고 견고한 TypeScript 구현 패턴\n` +
      `export async function handleWorkspaceTask(taskInput: string): Promise<{ success: boolean; data: any }> {\n` +
      `  try {\n` +
      `    console.log('작업 실행:', taskInput);\n` +
      `    return { success: true, data: { processedAt: new Date().toISOString() } };\n` +
      `  } catch (error) {\n` +
      `    return { success: false, data: error };\n` +
      `  }\n` +
      `}\n` +
      `\`\`\`\n\n` +
      `- **참고**: 에러 발생 시 예외를 호출자에게 안전하게 반환하고, 상태를 예측 가능한 형태로 유지하는 것이 중요합니다.`;
  } else {
    responseBody = `**AI Podium 안내**\n\n` +
      `요청하신 내용(**"${message.slice(0, 60)}${message.length > 60 ? '...' : ''}"**)에 대한 안내입니다.\n\n` +
      (hasDoc 
        ? `현재 편집기의 **'${docTitle}'** 문서 컨텍스트(총 ${docLines.length}행)를 참조하고 있습니다.\n\n` +
          `- **빠른 서식 삽입**: 에디터에서 \`/\`를 입력하면 헤딩, 표, 체크리스트 등 표준 서식을 0ms로 즉시 삽입할 수 있습니다.\n` +
          `- **클라우드 AI 활성화**: 실시간 LLM 추론을 원하시면 상단 톱니바퀴 [설정] -> [AI 엔진 설정]에서 Gemini API 키를 등록하세요.`
        : `AI Podium은 마크다운 편집기, 스프레드시트 블록, 다중 AI 모델 비교 대화창이 유기적으로 결합된 로컬 우선 워크스페이스입니다.\n\n` +
          `- **마크다운 편집**: 중앙 창에서 실시간 프리뷰와 함께 문서를 작성하세요.\n` +
          `- **0ms 템플릿**: \`/\` 슬래시 커맨드로 제목, 표, 체크리스트를 즉시 삽입할 수 있습니다.\n` +
          `- **AI 모델 연동**: Gemini Cloud 모델 또는 로컬 Ollama 모델을 설정에서 연결할 수 있습니다.`);
  }

  return responseBody +
    `\n\n> *알림: 현재 로컬 기본 분석 모드입니다. Google Gemini 최신 클라우드 신경망을 활성화하시려면 [환경설정](Ctrl+,) > [AI 엔진 설정]에서 Gemini API 키를 입력하거나 .env에 GEMINI_API_KEY를 설정하세요.*`;
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT ?? 3000);
  const isProduction = process.env.NODE_ENV === "production";

  app.set('trust proxy', 1);

  // Vite injects inline development tooling; deployed production CSP remains strict.
  app.use((req, res, next) => {
    const scriptPolicy = isProduction
      ? "script-src 'self' blob: 'wasm-unsafe-eval'; worker-src 'self' blob:"
      : "script-src 'self' 'unsafe-inline' 'unsafe-eval' blob:; worker-src 'self' blob:";
    const cspDirectives = [
      "default-src 'self'",
      scriptPolicy,
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdn.jsdelivr.net",
      "font-src 'self' data: https://fonts.gstatic.com https://cdn.jsdelivr.net",
      "img-src 'self' data: blob: https:",
      "connect-src 'self' http://localhost:11434 http://127.0.0.1:11434 https://generativelanguage.googleapis.com https://api.openai.com https://api.anthropic.com https://api.deepseek.com https://api.groq.com https://huggingface.co https://*.huggingface.co https://hf.co https://*.hf.co https://raw.githubusercontent.com ws: wss:",
      "media-src 'self' data: blob:",
      "object-src 'none'",
      "base-uri 'self'",
      "frame-ancestors 'self' https:"
    ].join('; ');

    res.setHeader('Content-Security-Policy', cspDirectives);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader('X-XSS-Protection', '1; mode=block');
    res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    res.setHeader('X-Security-Policy', 'Local-First-Vault-Enforced');
    next();
  });

  // Enable HTTP response compression for fast API and asset delivery
  app.use(compression());

  app.use(express.json({ limit: '25mb' }));
  app.use(express.urlencoded({ limit: '25mb', extended: true }));

  // Health check endpoint
  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok", timestamp: new Date().toISOString() });
  });

  // API route for API Key and Connection Verification
  app.post("/api/verify", apiRateLimit('Too many requests. Please wait a moment before trying again.', { valid: false }), async (req, res) => {
    try {
      const { apiKey: clientApiKey, vendor = 'gemini' } = req.body;
      const trimmedKey = typeof clientApiKey === 'string' ? clientApiKey.trim() : '';

      // Format-based checks for other external BYOK providers
      if (vendor === 'openai') {
        if (/^sk-[A-Za-z0-9_\-]{20,128}$/.test(trimmedKey)) {
          return res.json({ valid: true, model: 'OpenAI (GPT-4o/o3)', vendor: 'openai' });
        }
        return res.status(400).json({ valid: false, error: 'Invalid OpenAI API key format (must start with sk-).' });
      }

      if (vendor === 'anthropic') {
        if (/^sk-ant-[A-Za-z0-9_\-]{20,128}$/.test(trimmedKey)) {
          return res.json({ valid: true, model: 'Anthropic (Claude 3.5)', vendor: 'anthropic' });
        }
        return res.status(400).json({ valid: false, error: 'Invalid Anthropic API key format (must start with sk-ant-).' });
      }

      if (vendor === 'deepseek') {
        if (/^sk-[A-Za-z0-9_\-]{20,128}$/.test(trimmedKey)) {
          return res.json({ valid: true, model: 'DeepSeek (R1/V3)', vendor: 'deepseek' });
        }
        return res.status(400).json({ valid: false, error: 'Invalid DeepSeek API key format (must start with sk-).' });
      }

      if (vendor === 'groq') {
        if (/^gsk_[A-Za-z0-9_\-]{20,128}$/.test(trimmedKey)) {
          return res.json({ valid: true, model: 'Groq Cloud (LPU)', vendor: 'groq' });
        }
        return res.status(400).json({ valid: false, error: 'Invalid Groq API key format (must start with gsk_).' });
      }

      // Gemini Provider Verification
      const effectiveApiKey = resolveGeminiApiKey(trimmedKey, true);

      if (!effectiveApiKey) {
        return res.status(400).json({ valid: false, error: 'HTTP 400 Invalid Argument: GEMINI_API_KEY가 입력되지 않았습니다. 설정에서 API 키를 입력하세요.' });
      }

      const ai = createGeminiClient(effectiveApiKey);

      const testRes = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: 'ping'
      });

      if (testRes && testRes.text) {
        return res.json({ valid: true, model: 'gemini-2.5-flash', vendor: 'gemini' });
      } else {
        return res.status(502).json({ valid: false, error: 'HTTP 502 Bad Gateway: 모델 엔드포인트로부터 응답을 수신하지 못했습니다.' });
      }
    } catch (err: any) {
      const statusCode = err?.status || err?.statusCode || 401;
      let msg = '';
      if (statusCode === 400) {
        msg = 'HTTP 400 Invalid Argument (잘못된 요청 또는 키 형식 오류)';
      } else if (statusCode === 401 || statusCode === 403) {
        msg = 'HTTP 403 API Key Not Enabled / Unauthorized (API 키 미활성화 또는 권한 없음)';
      } else if (statusCode === 429) {
        msg = 'HTTP 429 Quota Exceeded (API 호출 한도 초과)';
      } else {
        msg = `HTTP ${statusCode} ${err?.message || 'API 키 검증 실패'}`;
      }
      console.error(`[Gemini Verify Endpoint Error] HTTP ${statusCode}:`, err?.message || msg);
      return res.status(statusCode >= 400 && statusCode < 600 ? statusCode : 401).json({
        valid: false,
        error: msg,
        statusCode
      });
    }
  });

  // API route to query active models for a registered provider
  app.post("/api/models", apiRateLimit(), async (req, res) => {
    try {
      const { vendor = 'gemini', apiKey: clientApiKey } = req.body;
      const trimmedKey = typeof clientApiKey === 'string' ? clientApiKey.trim() : '';

      const catalogMap: Record<string, Array<{ id: string; name: string; desc: string; tier: string }>> = {
        gemini: [
          { id: 'gemini-2.5-flash', name: 'Gemini 2.5 Flash', desc: 'Fast · 일상/요약', tier: 'Fast' },
          { id: 'gemini-2.5-pro', name: 'Gemini 2.5 Pro', desc: 'Reasoning · 심층/설계', tier: 'Pro' },
          { id: 'gemini-2.5-flash-lite', name: 'Gemini 2.5 Flash Lite', desc: 'Light · 초고속', tier: 'Light' }
        ],
        openai: [
          { id: 'gpt-4o', name: 'GPT-4o', desc: 'Omni · 고성능', tier: 'Flagship' },
          { id: 'gpt-4o-mini', name: 'GPT-4o mini', desc: 'Fast · 경량화', tier: 'Fast' },
          { id: 'o3-mini', name: 'o3-mini', desc: 'Reasoning · 심층 추론', tier: 'Reasoning' }
        ],
        anthropic: [
          { id: 'claude-3.5-sonnet', name: 'Claude 3.5 Sonnet', desc: 'Advanced · 코드/설계', tier: 'Coding' },
          { id: 'claude-3.5-haiku', name: 'Claude 3.5 Haiku', desc: 'Fast · 초고속 응답', tier: 'Fast' }
        ],
        deepseek: [
          { id: 'deepseek-chat', name: 'DeepSeek V3', desc: 'General · 범용/코딩', tier: 'Budget' },
          { id: 'deepseek-reasoner', name: 'DeepSeek R1', desc: 'Reasoning · 심층 추론', tier: 'Reasoning' }
        ],
        groq: [
          { id: 'llama-3.3-70b-versatile', name: 'Llama 3.3 70B (Groq)', desc: 'Fast · 초고속 LPU', tier: 'Fast' },
          { id: 'llama-3.1-8b-instant', name: 'Llama 3.1 8B (Groq)', desc: 'Instant · 즉각 응답', tier: 'Fast' }
        ]
      };

      if (vendor === 'gemini') {
        const effectiveKey = resolveGeminiApiKey(trimmedKey);
        if (effectiveKey) {
          try {
            const upstream = await fetch(
              `https://generativelanguage.googleapis.com/v1beta/models?pageSize=100&key=${encodeURIComponent(effectiveKey)}`,
              {
                method: 'GET',
                signal: AbortSignal.timeout(8000),
              }
            );
            if (upstream.ok) {
              const data = await upstream.json();
              const nonChatPattern =
                /(?:embedding|imagen|veo|tts|native-audio|audio|robotics|aqa|image-generation|image-preview|computer-use|deep-research|bisociative|tuning)/i;
              const seen = new Set<string>();
              const liveModels: Array<{ id: string; name: string; desc: string; tier: string }> = [];

              if (Array.isArray(data?.models)) {
                for (const entry of data.models) {
                  const id = typeof entry?.name === 'string' ? entry.name.trim().replace(/^models\//i, '') : '';
                  if (!id || seen.has(id)) continue;
                  if (!id.toLowerCase().startsWith('gemini-')) continue;
                  if (nonChatPattern.test(id)) continue;
                  if (
                    Array.isArray(entry?.supportedGenerationMethods) &&
                    !entry.supportedGenerationMethods.includes('generateContent')
                  ) {
                    continue;
                  }
                  seen.add(id);
                  const lower = id.toLowerCase();
                  const tier = lower.includes('flash-lite')
                    ? 'Light'
                    : lower.includes('pro')
                    ? 'Pro'
                    : lower.includes('flash')
                    ? 'Fast'
                    : 'API';
                  const limit = typeof entry?.inputTokenLimit === 'number' ? entry.inputTokenLimit : 0;
                  const ctx = limit >= 1_000_000
                    ? `${Math.round((limit / 1_000_000) * 10) / 10}M 토큰`
                    : limit >= 1_000
                    ? `${Math.round(limit / 1_000)}K 토큰`
                    : '';
                  liveModels.push({
                    id,
                    name: (typeof entry?.displayName === 'string' && entry.displayName.trim()) || id,
                    desc: ctx ? `${tier} · ${ctx}` : `${tier} · Gemini API`,
                    tier,
                  });
                }
              }

              const versionScore = (id: string) => {
                const match = id.match(/^gemini-(\d+)(?:\.(\d+))?/i);
                if (!match) return 0;
                return (parseInt(match[1], 10) || 0) * 100 + (parseInt(match[2] || '0', 10) || 0);
              };
              const isExp = (id: string) => /(?:preview|exp|experimental|-\d{3}$|-\d{2}-\d{2}|-\d{4}$)/i.test(id);
              const variantRank = (id: string) => {
                const l = id.toLowerCase();
                if (l.includes('flash-lite')) return 2;
                if (l.includes('flash')) return 0;
                if (l.includes('pro')) return 1;
                return 3;
              };

              liveModels.sort((a, b) => {
                const verDiff = versionScore(b.id) - versionScore(a.id);
                if (verDiff !== 0) return verDiff;
                const expDiff = Number(isExp(a.id)) - Number(isExp(b.id));
                if (expDiff !== 0) return expDiff;
                const varDiff = variantRank(a.id) - variantRank(b.id);
                if (varDiff !== 0) return varDiff;
                return a.id.localeCompare(b.id);
              });

              if (liveModels.length > 0) {
                return res.json({ models: liveModels, vendor, source: 'live' });
              }
            }
          } catch (upstreamErr) {
            console.warn('[models] Live Gemini models fetch failed, using fallback catalog:', upstreamErr);
          }
        }
      }

      const models = catalogMap[vendor] || catalogMap.gemini;
      return res.json({ models, vendor, source: 'fallback' });
    } catch (err: any) {
      return res.status(500).json({ error: 'Failed to fetch models' });
    }
  });

  // API route for Chat
  app.post("/api/chat", apiRateLimit(), async (req, res) => {
    let cleanMessage = '';
    let safeEditorContent = '';
    let systemInstruction = '';

    try {
      const { message, editorContent, model, parameters, apiKey: clientApiKey, googleSearchGrounding } = req.body;

      // 1. Validate Message
      cleanMessage = typeof message === 'string' ? message.trim() : '';
      if (!cleanMessage || cleanMessage.length > 250000) {
        return res.status(400).json({ error: 'A valid chat message between 1 and 250,000 characters is required.' });
      }

      // 2. Resolve API Key Securely
      const effectiveApiKey = resolveGeminiApiKey(clientApiKey);

      // 4. Validate and Sanitize Context
      if (typeof editorContent === 'string') {
        safeEditorContent = editorContent.slice(0, 250000);
      }

      const formattingRules = `\n\n[OUTPUT STYLE RULES]:
1. Use plain text without decorative emoji or icons in titles, lists, or body text.
2. UNIFORM FONT SIZE & BOLD TITLES: Do NOT use large heading tags (H1, H2, H3, etc.) that increase font scale. Instead, represent all section titles, headers, and topic labels solely using bold text (**제목**) on its own line. Maintain uniform body font size throughout.`;

      if (typeof parameters?.systemInstruction === 'string' && parameters.systemInstruction.trim()) {
        systemInstruction = parameters.systemInstruction.trim().slice(0, 10000) + formattingRules;
      } else if (typeof req.body.systemInstruction === 'string' && req.body.systemInstruction.trim()) {
        systemInstruction = req.body.systemInstruction.trim().slice(0, 10000) + formattingRules;
      } else {
        systemInstruction = `You are a helpful AI assistant in the AI Podium workspace.
The user is working on a Markdown document in the central editor.
Here is the CURRENT state of the user's document:

--- DOCUMENT START ---
${safeEditorContent || "(Document is empty)"}
--- DOCUMENT END ---

Please provide a helpful, concise response. If the user asks for suggestions or code based on the document, provide it. Keep your formatting in Markdown.${formattingRules}`;
      }

      // Check if streaming requested
      const isStreamingRequested = req.body?.stream === true || req.headers.accept?.includes('text/event-stream');

      // If Gemini API Key is not configured
      if (!effectiveApiKey) {
        if (cleanMessage.includes('[양식 구조 가이드]') || cleanMessage.includes('SSOT 문서')) {
          return res.status(400).json({
            error: 'Gemini API 키가 설정되지 않았습니다. 실시간 AI 종합 생성을 위해 상단 [설정]에서 API 키를 등록하거나, 모달에서 [표준 템플릿 즉시 삽입 (0ms)]을 사용해 즉시 문서를 생성하세요.'
          });
        }

        const fallbackText = generateLocalAssistantResponse(cleanMessage, safeEditorContent, systemInstruction);
        const usage = {
          prompt: Math.ceil(cleanMessage.length / 4),
          completion: Math.ceil(fallbackText.length / 4),
          total: Math.ceil((cleanMessage.length + fallbackText.length) / 4),
          costEstimate: '로컬 안내 모드 (0원)'
        };

        if (isStreamingRequested) {
          res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
          res.setHeader('Cache-Control', 'no-cache, no-transform');
          res.setHeader('Connection', 'keep-alive');
          res.flushHeaders?.();

          // Stream chunks of fallback text
          const chunks = fallbackText.match(/.{1,16}/gs) || [fallbackText];
          for (const chunk of chunks) {
            res.write(`data: ${JSON.stringify({ chunk })}\n\n`);
          }
          res.write(`data: ${JSON.stringify({ done: true, usage, groundingSources: [] })}\n\n`);
          res.end();
          return;
        }

        return res.json({
          text: fallbackText,
          usage,
          groundingSources: []
        });
      }

      const ai = createGeminiClient(effectiveApiKey);

      // 5. Model Selection
      let aiModel = "gemini-3.8-flash"; // default
      if (typeof model === 'string' && /^[a-zA-Z0-9_\-\.:]+$/.test(model) && model.length <= 64) {
        const lowerModel = model.toLowerCase();
        if (lowerModel.includes('pro')) {
          aiModel = 'gemini-3.1-pro-preview';
        } else if (lowerModel.includes('lite') || lowerModel.includes('flash-lite')) {
          aiModel = 'gemini-3.1-flash-lite';
        } else if (lowerModel.includes('flash')) {
          aiModel = 'gemini-3.8-flash';
        } else if (lowerModel.startsWith('gemini-')) {
          aiModel = model;
        }
      }

      // 6. Parameter Validation
      const config: any = {
        systemInstruction,
      };

      // Enable Google Search Grounding if requested
      if (googleSearchGrounding) {
        config.tools = [{ googleSearch: {} }];
      }

      if (parameters && typeof parameters === 'object') {
        if (typeof parameters.temperature === 'number' && !isNaN(parameters.temperature)) {
          config.temperature = Math.max(0, Math.min(2, parameters.temperature));
        }
        if (typeof parameters.topP === 'number' && !isNaN(parameters.topP)) {
          config.topP = Math.max(0, Math.min(1, parameters.topP));
        }
        if (typeof parameters.maxTokens === 'number' && !isNaN(parameters.maxTokens)) {
          config.maxOutputTokens = Math.max(1, Math.min(8192, Math.floor(parameters.maxTokens)));
        }
        if (parameters.responseFormat === 'json') {
          config.responseMimeType = 'application/json';
        }
      }

      const chat = ai.chats.create({
        model: aiModel,
        config
      });

      if (isStreamingRequested) {
        res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache, no-transform');
        res.setHeader('Connection', 'keep-alive');
        res.flushHeaders?.();

        const streamResponse = await chat.sendMessageStream({ message: cleanMessage });
        let accumulatedText = '';
        let lastCandidate: any = null;

        for await (const chunk of streamResponse) {
          const c = chunk as any;
          const chunkText = c.text || '';
          if (chunkText) {
            accumulatedText += chunkText;
            res.write(`data: ${JSON.stringify({ chunk: chunkText })}\n\n`);
          }
          if (c.candidates?.[0]) {
            lastCandidate = c.candidates[0];
          }
        }

        // Extract token usage and grounding sources
        const promptTokens = Math.ceil(cleanMessage.length / 4);
        const completionTokens = Math.ceil(accumulatedText.length / 4);
        const groundingSources = extractGroundingSources(lastCandidate);

        res.write(`data: ${JSON.stringify({
          done: true,
          usage: {
            prompt: promptTokens,
            completion: completionTokens,
            total: promptTokens + completionTokens,
            costEstimate: 'Gemini Free Tier (약 0원)'
          },
          groundingSources
        })}\n\n`);
        res.end();
        return;
      }

      const response = await chat.sendMessage({ message: cleanMessage });

      // Extract token usage
      const usageMetadata = response.usageMetadata;
      const promptTokens = usageMetadata?.promptTokenCount || Math.ceil(cleanMessage.length / 4);
      const completionTokens = usageMetadata?.candidatesTokenCount || Math.ceil((response.text?.length || 0) / 4);
      const totalTokens = usageMetadata?.totalTokenCount || (promptTokens + completionTokens);

      // Extract Grounding sources if available
      const groundingSources = extractGroundingSources(response.candidates?.[0]);

      res.json({
        text: response.text,
        usage: {
          prompt: promptTokens,
          completion: completionTokens,
          total: totalTokens,
          costEstimate: 'Gemini Free Tier (약 0원)'
        },
        groundingSources
      });
    } catch (err: any) {
      const isQuotaExceeded = err?.status === 429 || err?.statusCode === 429 ||
        String(err?.message || '').toLowerCase().includes('resource_exhausted') ||
        String(err?.message || '').toLowerCase().includes('quota');

      if (isQuotaExceeded) {
        const localResponse = generateLocalAssistantResponse(cleanMessage, safeEditorContent, systemInstruction);
        const quotaNotice = `\n\n> *안내: Gemini 클라우드 API 호출 한도(Quota Exceeded)에 도달하여 워크스페이스 로컬 엔진으로 안전하게 전환되어 응답되었습니다. 잠시 후 다시 시도하거나 [환경설정](Ctrl+,)에서 다른 API 키를 등록하실 수 있습니다.*`;
        return res.json({ text: localResponse + quotaNotice });
      }

      const statusCode = err?.status || err?.statusCode || 500;
      console.warn('Chat endpoint handled error code/status:', statusCode);

      let safeErrorMessage = "AI 응답 생성 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.";
      if (statusCode === 401 || statusCode === 403) {
        safeErrorMessage = "Gemini API 키가 유효하지 않거나 접근 권한이 없습니다. 설정에서 키를 확인해 주세요.";
      } else if (statusCode === 400) {
        safeErrorMessage = "요청 매개변수가 올바르지 않습니다.";
      }

      if (res.headersSent) {
        res.write(`data: ${JSON.stringify({ error: safeErrorMessage })}\n\n`);
        res.end();
        return;
      }

      res.status(statusCode >= 400 && statusCode < 600 ? statusCode : 500).json({
        error: safeErrorMessage
      });
    }
  });

  // API route for SSOT Drift & Consistency Deep Audit
  app.post("/api/ssot/audit", apiRateLimit('Too many requests. Please wait a moment.'), async (req, res) => {
    try {
      const { document, apiKey: clientApiKey, model: requestedModel } = req.body;
      const docText = typeof document === 'string' ? document.slice(0, 250000) : '';

      if (!docText.trim()) {
        return res.json({
          score: 100,
          status: 'pristine',
          criticalCount: 0,
          warningCount: 0,
          infoCount: 0,
          issues: [],
          analyzedAt: new Date().toLocaleTimeString(),
          isAiEnhanced: false
        });
      }

      const effectiveApiKey = resolveGeminiApiKey(clientApiKey);

      // If no AI key available, inform client to use local heuristic analysis
      if (!effectiveApiKey) {
        return res.json({
          fallbackToLocal: true,
          message: 'Gemini API key is not configured; using local heuristic audit engine.'
        });
      }

      const ai = createGeminiClient(effectiveApiKey);

      const auditPrompt = `You are the SSOT (Single Source of Truth) Document Consistency & Drift Auditor.
Analyze the following markdown document for internal contradictions, timeline conflicts, numeric/budget discrepancies, ambiguous placeholders (TBD, TODO), or unassigned dangling tasks.

Return a strictly valid JSON object with the following structure (no markdown fences, just pure JSON):
{
  "score": number (0 to 100, where 100 is pristine consistency),
  "status": "pristine" | "healthy" | "warning" | "critical",
  "criticalCount": number,
  "warningCount": number,
  "infoCount": number,
  "issues": [
    {
      "id": string,
      "type": "timeline" | "metric" | "contradiction" | "task" | "ambiguity" | "architecture",
      "severity": "critical" | "warning" | "info",
      "title": string (concise title in Korean),
      "description": string (clear explanation in Korean),
      "location": {
        "line": number (estimated 1-indexed line number in document),
        "text": string (exact short quote of problematic text in document)
      },
      "suggestedFix": string (actionable resolution in Korean),
      "reconciliationPatch": {
        "original": string (exact substring to replace),
        "replacement": string (exact proposed reconciled text)
      }
    }
  ]
}

DOCUMENT TO AUDIT:
${docText}
`;

      const targetModel = typeof requestedModel === 'string' && requestedModel.trim()
        ? requestedModel.trim()
        : 'gemini-3.8-flash';

      const aiResponse = await ai.models.generateContent({
        model: targetModel,
        contents: auditPrompt,
        config: {
          temperature: 0.1,
          responseMimeType: 'application/json'
        }
      });

      const responseText = aiResponse.text?.trim() || '';
      try {
        const parsed = JSON.parse(responseText);
        return res.json({
          ...parsed,
          analyzedAt: new Date().toLocaleTimeString(),
          isAiEnhanced: true
        });
      } catch {
        return res.json({ fallbackToLocal: true });
      }
    } catch (err: any) {
      console.warn('SSOT audit handled error:', err?.message || err);
      return res.json({ fallbackToLocal: true });
    }
  });

  // API route for Multi-Perspective Council of Critics Review
  app.post("/api/critics/review", apiRateLimit('Too many requests. Please wait a moment.'), async (req, res) => {
    try {
      const { document, apiKey: clientApiKey, model: requestedModel } = req.body;
      const docText = typeof document === 'string' ? document.slice(0, 250000) : '';

      if (!docText.trim()) {
        return res.json({ fallbackToLocal: true });
      }

      const effectiveApiKey = resolveGeminiApiKey(clientApiKey);

      if (!effectiveApiKey) {
        return res.json({ fallbackToLocal: true });
      }

      const ai = createGeminiClient(effectiveApiKey);

      const councilPrompt = `You are the "Council of Critics", a 4-member executive review committee conducting a rigorous, adversarial audit of this technical/business specification.

The 4 members are:
1. Elena Rostova (Skeptical Product Lead) - Evaluates UX, target user personas, customer value, edge cases, acceptance criteria.
2. Dr. Marcus Vance (Chief Security Auditor) - Evaluates credentials leaks, access control (RBAC), data encryption, vulnerability threat models.
3. Julian Sterling (CFO & Budget Controller) - Evaluates financial feasibility, headcount/timeline, cloud infrastructure cost, ROI.
4. Kai Nakamura (Principal Systems Architect) - Evaluates scalability, concurrency, latency SLAs, caching, single points of failure.

Provide a thorough, honest, adversarial review in Korean. Return a valid JSON object matching this schema:
{
  "overallScore": number (0 to 100),
  "readinessRating": "출시 준비 완료" | "조건부 보완 권고" | "심각한 리스크 감지",
  "criticalCount": number,
  "warningCount": number,
  "critics": [
    {
      "persona": "pm" | "security" | "cfo" | "architect",
      "name": string,
      "role": string,
      "title": string,
      "score": number (0 to 100),
      "verdict": "승인" | "조건부 승인" | "전면 재검토 요망",
      "strengths": [string],
      "issues": [
        {
          "id": string,
          "severity": "critical" | "warning" | "info",
          "title": string,
          "description": string,
          "recommendation": string,
          "targetLine": number (estimated 1-indexed line number in document)
        }
      ]
    }
  ],
  "revisedDocument": string (A complete revised markdown document incorporating the council's fixes, keeping original tone and adding necessary sections)
}

DOCUMENT TO AUDIT:
${docText}
`;

      const targetModel = typeof requestedModel === 'string' && requestedModel.trim()
        ? requestedModel.trim()
        : 'gemini-3.8-flash';

      const aiResponse = await ai.models.generateContent({
        model: targetModel,
        contents: councilPrompt,
        config: {
          temperature: 0.2,
          responseMimeType: 'application/json'
        }
      });

      const responseText = aiResponse.text?.trim() || '';
      try {
        const parsed = JSON.parse(responseText);
        return res.json({
          ...parsed,
          analyzedAt: new Date().toLocaleTimeString(),
          isAiEnhanced: true
        });
      } catch {
        return res.json({ fallbackToLocal: true });
      }
    } catch (err: any) {
      console.warn('Critics review handled error:', err?.message || err);
      return res.json({ fallbackToLocal: true });
    }
  });

  // API route for Server-Side Gemini PDF Parsing
  app.post("/api/pdf/parse-gemini", apiRateLimit('요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.'), async (req, res) => {
    try {
      const { textContent, imageBase64, fileName, pageNumber, apiKey: clientApiKey } = req.body;

      const effectiveApiKey = resolveGeminiApiKey(clientApiKey);

      if (!effectiveApiKey) {
        return res.status(400).json({
          error: 'Gemini API 키가 설정되지 않았습니다. 환경 변수나 설정 화면에서 키를 확인해 주세요.'
        });
      }

      const ai = createGeminiClient(effectiveApiKey);

      const systemPrompt = '너는 전문 문서 구조화 및 PDF-투-마크다운 변환 엔지니어이다. 주어진 문서의 제목, 본문, 표(Table), 목록, 수식을 완벽한 마크다운 문법으로 변환하라. 오직 마크다운 텍스트만 출력하고 불필요한 서두나 사족은 절대 포함하지 마라.';

      let contents: any;

      if (imageBase64 && typeof imageBase64 === 'string') {
        const cleanBase64 = imageBase64.replace(/^data:image\/(png|jpeg|jpg|webp);base64,/, '');
        const imagePart = {
          inlineData: {
            mimeType: 'image/jpeg',
            data: cleanBase64
          }
        };
        const textPrompt = `[문서명: ${fileName || 'PDF 문서'}${pageNumber ? ` - 페이지 ${pageNumber}` : ''}]\n이 이미지 페이지의 시각적 구조(제목, 본문, 표, 목록, 수식 등)를 파악하여 고품질 마크다운으로 재구성하라.`;
        contents = { parts: [imagePart, { text: textPrompt }] };
      } else if (textContent && typeof textContent === 'string') {
        const userPrompt = `[문서명: ${fileName || 'PDF 문서'}${pageNumber ? ` - 페이지 ${pageNumber}` : ''}]\n다음 추출된 텍스트 스트림을 제목(Heading), 표(Table), 목록(List), 단락(Paragraph) 구조를 갖춘 완벽한 마크다운 양식으로 재구성해 주세요:\n\n${textContent.slice(0, 80000)}`;
        contents = userPrompt;
      } else {
        return res.status(400).json({ error: '변환할 텍스트 스트림이나 이미지 데이터가 제공되지 않았습니다.' });
      }

      const aiResponse = await ai.models.generateContent({
        model: 'gemini-3.8-flash',
        contents,
        config: {
          systemInstruction: systemPrompt,
          temperature: 0.1,
        }
      });

      const md = stripMarkdownFences(aiResponse.text || '');

      res.json({
        markdown: md,
        model: 'gemini-3.8-flash',
        pageNumber: pageNumber || 1
      });
    } catch (err: any) {
      console.warn('Gemini PDF parse error:', err?.message || err);
      const statusCode = err?.status || err?.statusCode || 500;
      res.status(statusCode >= 400 && statusCode < 600 ? statusCode : 500).json({
        error: `Gemini 변환 실패: ${err?.message || '알 수 없는 오류'}`
      });
    }
  });

  // API route for Ollama Proxy Generate (Bypasses Browser Mixed Content & CORS)
  app.post("/api/ollama/proxy-generate", apiRateLimit(), async (req, res) => {
    const { endpoint = 'http://localhost:11434', model, prompt, system, images } = req.body;
    let targetUrl: URL;
    try {
      targetUrl = validateOllamaEndpoint(String(endpoint));
    } catch {
      return res.status(403).json({ error: 'Ollama endpoint is not allowed' });
    }
    targetUrl.pathname = `${targetUrl.pathname.replace(/\/+$/, '')}/api/generate`;
    targetUrl.search = '';
    targetUrl.hash = '';

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 90000);

      const forwardRes = await fetch(targetUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        redirect: 'manual',
        body: JSON.stringify({
          model: String(model || 'llama3.2-vision').replace(/^ollama\//, ''),
          prompt: prompt || '',
          system: system || '',
          images: Array.isArray(images) ? images : undefined,
          stream: false,
          options: { temperature: 0.2 }
        })
      }).finally(() => clearTimeout(timeout));

      if (!forwardRes.ok) {
        const errorText = await forwardRes.text().catch(() => '');
        return res.status(forwardRes.status).json({
          error: `Ollama 오류 (${forwardRes.status}): ${errorText}`
        });
      }

      const data = await forwardRes.json();
      res.json(data);
    } catch (err: any) {
      res.status(502).json({
        error: `Ollama 서버 프록시 연결 실패: ${err?.message || '엔드포인트 접속 불가'}`
      });
    }
  });

  // API route for Ollama Proxy Tags (Fetch Installed Models)
  app.get("/api/tags", apiRateLimit(), async (req, res) => {
    let targetUrl: URL;
    try {
      targetUrl = validateOllamaEndpoint(String(req.query.endpoint || 'http://localhost:11434'));
    } catch {
      return res.status(403).json({ error: 'Ollama endpoint is not allowed' });
    }
    targetUrl.pathname = `${targetUrl.pathname.replace(/\/+$/, '')}/api/tags`;
    targetUrl.search = '';
    targetUrl.hash = '';

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 4000);

      const forwardRes = await fetch(targetUrl, {
        method: 'GET',
        signal: controller.signal,
        redirect: 'manual'
      }).finally(() => clearTimeout(timeout));

      if (!forwardRes.ok) {
        return res.status(forwardRes.status).json({ models: [] });
      }

      const data = await forwardRes.json();
      res.json(data);
    } catch {
      res.json({ models: [] });
    }
  });

  // Dedicated SEO Endpoints for Crawlers & Google Lighthouse
  app.get("/robots.txt", (req, res) => {
    const origin = getRequestOrigin(req);
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.send(
`# Google Lighthouse & Web Crawler Configuration
# https://developers.google.com/search/docs/crawling-indexing/robots/intro

User-agent: *
Allow: /
Disallow: /api/

Sitemap: ${origin}/sitemap.xml
`
    );
  });

  app.get("/sitemap.xml", (req, res) => {
    const origin = getRequestOrigin(req);
    res.setHeader("Content-Type", "application/xml; charset=utf-8");
    res.send(
`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
        xsi:schemaLocation="http://www.sitemaps.org/schemas/sitemap/0.9
        http://www.sitemaps.org/schemas/sitemap/0.9/sitemap.xsd">
  <url>
    <loc>${origin}/</loc>
    <lastmod>2026-12-13</lastmod>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
  </url>
  <url>
    <loc>${origin}/features</loc>
    <lastmod>2026-12-13</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.9</priority>
  </url>
  <url>
    <loc>${origin}/guide</loc>
    <lastmod>2026-12-13</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.9</priority>
  </url>
  <url>
    <loc>${origin}/privacy</loc>
    <lastmod>2026-12-13</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.4</priority>
  </url>
  <url>
    <loc>${origin}/terms</loc>
    <lastmod>2026-12-13</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.4</priority>
  </url>
</urlset>`
    );
  });

  // Catch-all for undefined API routes (prevent falling through to SPA HTML)
  app.all('/api/*', (req, res) => {
    res.status(404).json({ error: 'API endpoint not found' });
  });

  // Serve static assets from public folder
  const publicPath = path.join(process.cwd(), 'public');
  app.use(express.static(publicPath));

  // Serve built assets and source maps if dist/assets exists (for Lighthouse audits & debugging)
  const distAssetsPath = path.join(process.cwd(), 'dist', 'assets');
  app.use('/assets', express.static(distAssetsPath));

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
      },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    const indexPath = path.join(distPath, 'index.html');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      // Return 404 for missing static assets or extension-based files instead of index.html
      if (req.path.startsWith('/assets/') || /\.[a-zA-Z0-9]+$/.test(req.path)) {
        return res.status(404).send('Asset not found');
      }
      res.sendFile(indexPath);
    });
  }

  const server = app.listen(PORT, "0.0.0.0", () => {
    const address = server.address();
    console.log(`Server running on http://localhost:${typeof address === 'object' && address ? address.port : PORT}`);
  });
}

startServer();
