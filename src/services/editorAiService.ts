/**
 * Engine-agnostic AI service for editor inline editing (translate, refine, shorten,
 * expand, summarize, custom instruction) and table AI operations.
 * Decoupled from the underlying editor engine (Lexical) so Memo Editor and Vibe Canvas
 * share identical AI capabilities.
 */

import {
  getEphemeralDecryptedApiKey,
  getAiEnginePreference,
  aiClient,
} from './aiPodiumIntegration';
import { isLocalOllamaModelId } from '../config/models.config';
import { WEB_LLM_MODEL_ID } from '../utils/webllmService';

export interface EditorAiRuntimeConfig {
  activeProvider?: 'cloud' | 'local-pc' | 'local-server' | 'webllm';
  localEndpoint?: string;
  selectedModel?: string;
  cloudApiKey?: string;
  apiKeys?: Record<string, string>;
  errNoReply?: string;
}

const LEAKED_INSTRUCTION_LINE_PATTERNS: RegExp[] = [
  /사용자의\s*요청에\s*따라\s*수정된\s*결과는\s*다음과\s*같습니다\s*:?/i,
  /반드시\s*\[?대상\s*텍스트\]?의\s*원래\s*언어를\s*그대로\s*유지할\s*것/i,
  /오직\s*가공\/변환된\s*결과\s*텍스트만\s*그대로\s*반환할\s*것/i,
  /불필요한\s*인사말,\s*따옴표,\s*설명이나\s*부연\s*텍스트/i,
  /마크다운\s*서식이\s*요청된\s*경우\s*올바른\s*마크다운\s*문법을\s*적용할\s*것/i,
  /^\[출력\s*지침\]\s*:?\s*$/i,
];

const LEADING_AI_LABEL_PATTERN =
  /^(?:수정된\s*텍스트(?:입니다)?|번역된\s*텍스트(?:입니다)?|번역\s*결과|수정\s*결과|translated\s*text|translation)\s*:\s*/i;

export function isTranslationEditPrompt(prompt: string): boolean {
  if (/(?:do\s+not|don't|never)\s+translate|번역하지/i.test(prompt)) {
    return false;
  }
  return /번역|translate/i.test(prompt);
}

export function sanitizeAiTextEditReply(rawReply: string, prompt: string): string {
  let cleaned = rawReply.trim();

  if (cleaned.startsWith('```markdown') && cleaned.endsWith('```')) {
    cleaned = cleaned.replace(/^```markdown\s*/i, '').replace(/\s*```$/, '');
  } else if (
    cleaned.startsWith('```') &&
    cleaned.endsWith('```') &&
    !prompt.includes('코드') &&
    !prompt.toLowerCase().includes('code')
  ) {
    cleaned = cleaned.replace(/^```\s*/, '').replace(/\s*```$/, '');
  }

  cleaned = cleaned
    .split('\n')
    .filter((line) => {
      const trimmedLine = line.trim();
      if (!trimmedLine) return true;
      return !LEAKED_INSTRUCTION_LINE_PATTERNS.some((pattern) => pattern.test(trimmedLine));
    })
    .join('\n')
    .trim();

  while (LEADING_AI_LABEL_PATTERN.test(cleaned)) {
    cleaned = cleaned.replace(LEADING_AI_LABEL_PATTERN, '').trimStart();
  }

  return cleaned.trim();
}

export async function executeEditorAiTask(
  opts: { prompt: string; systemInstruction: string },
  config: EditorAiRuntimeConfig
): Promise<string> {
  const errNoReply = config.errNoReply || 'AI로부터 응답을 수신하지 못했습니다.';

  // 1. Resolve local Ollama endpoint
  const enginePref = getAiEnginePreference();
  const cleanEndpoint = (
    config.localEndpoint ||
    enginePref.ollamaEndpoint ||
    (typeof sessionStorage !== 'undefined' ? sessionStorage.getItem('aipodium_local_endpoint') : null) ||
    (typeof localStorage !== 'undefined' ? localStorage.getItem('aipodium_local_endpoint') : null) ||
    'http://localhost:11434'
  )
    .trim()
    .replace(/\/+$/, '');

  // 2. Resolve API key for cloud providers
  let geminiKey = config.cloudApiKey || config.apiKeys?.gemini || '';
  if (!geminiKey) {
    try {
      geminiKey = await getEphemeralDecryptedApiKey('gemini');
    } catch {}
  }

  // 3. Resolve active provider
  let activeProvider = config.activeProvider;
  if (!activeProvider && typeof localStorage !== 'undefined') {
    try {
      const saved = localStorage.getItem('aipodium_preferences');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.activeProvider) activeProvider = parsed.activeProvider;
      }
    } catch {}
  }

  const isWebLlm =
    activeProvider === 'webllm' ||
    config.selectedModel === WEB_LLM_MODEL_ID ||
    enginePref.engineType === 'webllm';
  const isOllamaModel = !isWebLlm && isLocalOllamaModelId(config.selectedModel || '');
  const isExplicitLocal =
    !isWebLlm &&
    (activeProvider === 'local-pc' ||
      activeProvider === 'local-server' ||
      isOllamaModel ||
      (!activeProvider && enginePref.engineType === 'ollama'));

  // 4-A. WebLLM (Browser WebGPU)
  if (isWebLlm) {
    let streamed = '';
    const result = await aiClient.streamCompletion('webllm', {
      model: WEB_LLM_MODEL_ID,
      messages: [
        { role: 'system', content: opts.systemInstruction },
        { role: 'user', content: opts.prompt },
      ],
      systemInstruction: opts.systemInstruction,
      temperature: 0.2,
      onChunk: (delta) => {
        streamed += delta;
      },
    });
    const reply = (result?.fullText || streamed || '').trim();
    if (!reply || reply.startsWith('WebLLM') || reply.startsWith('현재 브라우저가 WebGPU')) {
      throw new Error(reply || errNoReply);
    }
    return reply;
  }

  // 4-B. Direct Local Ollama
  if (isExplicitLocal) {
    try {
      let modelToUse = (config.selectedModel || '').trim().replace(/^ollama\//i, '');
      const looksLikeCloudModel =
        !modelToUse ||
        /^(gemini-|gpt-|claude-|o1-|o3-|deepseek-chat|deepseek-reasoner|groq-|llama-3\.3-70b-versatile|llama-3\.1-8b-instant)/i.test(
          modelToUse
        );
      if (looksLikeCloudModel) {
        try {
          const tagsRes = await fetch(`${cleanEndpoint}/api/tags`, {
            method: 'GET',
            signal: AbortSignal.timeout(1500),
          });
          if (tagsRes.ok) {
            const tagsData = await tagsRes.json();
            modelToUse = tagsData?.models?.[0]?.name || 'llama3.3:latest';
          }
        } catch {}
      }

      const res = await fetch(`${cleanEndpoint}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: modelToUse || 'llama3.3:latest',
          messages: [
            { role: 'system', content: opts.systemInstruction },
            { role: 'user', content: opts.prompt },
          ],
          stream: false,
        }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData?.error || `Ollama 통신 실패 (HTTP ${res.status})`);
      }

      const data = await res.json();
      const reply = data?.message?.content || data?.response || '';
      if (reply.trim()) return reply.trim();
      throw new Error(errNoReply);
    } catch (err: any) {
      if (err?.name === 'TypeError' || err?.message?.includes('Failed to fetch')) {
        throw new Error('로컬 Ollama 연결 실패: 터미널에서 OLLAMA_ORIGINS="*" ollama serve 실행 여부를 확인하세요.');
      }
      throw err;
    }
  }

  // 5. Cloud provider via /api/chat proxy
  let serverStatic405 = false;
  try {
    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: opts.prompt,
        apiKey: geminiKey || undefined,
        model: config.selectedModel || 'gemini-2.5-flash',
        systemInstruction: opts.systemInstruction,
      }),
    });

    if (res.ok) {
      const data = await res.json();
      const reply = data.reply || data.text || '';
      const isGuidanceFallback =
        data?.usage?.costEstimate?.includes('로컬 안내 모드') ||
        reply.trim().startsWith('**AI Podium 안내**');
      if (isGuidanceFallback) {
        serverStatic405 = true;
      } else if (reply.trim()) {
        return reply.trim();
      }
    } else if (res.status === 405 || res.status === 404) {
      serverStatic405 = true;
    } else {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData?.error || `AI 통신 실패 (HTTP ${res.status})`);
    }
  } catch (err: any) {
    if (err?.message?.includes('AI 통신 실패')) throw err;
    serverStatic405 = true;
  }

  // 6. Direct Client-Side Fallback (BYOK / Local Ollama auto-detect)
  if (serverStatic405) {
    const modelLower = (config.selectedModel || '').toLowerCase();
    const openaiKey = config.apiKeys?.openai || '';
    const deepseekKey = config.apiKeys?.deepseek || '';
    const groqKey = config.apiKeys?.groq || '';

    if ((modelLower.startsWith('gpt-') || modelLower.startsWith('o1') || modelLower.startsWith('o3')) && openaiKey) {
      const oaiRes = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${openaiKey}` },
        body: JSON.stringify({
          model: config.selectedModel,
          messages: [
            { role: 'system', content: opts.systemInstruction },
            { role: 'user', content: opts.prompt },
          ],
          temperature: 0.2,
        }),
      });
      if (!oaiRes.ok) {
        const errData = await oaiRes.json().catch(() => ({}));
        throw new Error(errData?.error?.message || `OpenAI API 통신 오류 (HTTP ${oaiRes.status})`);
      }
      const oaiData = await oaiRes.json();
      const reply = oaiData?.choices?.[0]?.message?.content || '';
      if (reply.trim()) return reply.trim();
    }

    if (modelLower.startsWith('deepseek-') && deepseekKey) {
      const dsRes = await fetch('https://api.deepseek.com/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${deepseekKey}` },
        body: JSON.stringify({
          model: config.selectedModel,
          messages: [
            { role: 'system', content: opts.systemInstruction },
            { role: 'user', content: opts.prompt },
          ],
          temperature: 0.2,
        }),
      });
      if (!dsRes.ok) {
        const errData = await dsRes.json().catch(() => ({}));
        throw new Error(errData?.error?.message || `DeepSeek API 통신 오류 (HTTP ${dsRes.status})`);
      }
      const dsData = await dsRes.json();
      const reply = dsData?.choices?.[0]?.message?.content || '';
      if (reply.trim()) return reply.trim();
    }

    if (modelLower.includes('llama') && groqKey) {
      const gRes = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${groqKey}` },
        body: JSON.stringify({
          model: config.selectedModel,
          messages: [
            { role: 'system', content: opts.systemInstruction },
            { role: 'user', content: opts.prompt },
          ],
          temperature: 0.2,
        }),
      });
      if (!gRes.ok) {
        const errData = await gRes.json().catch(() => ({}));
        throw new Error(errData?.error?.message || `Groq API 통신 오류 (HTTP ${gRes.status})`);
      }
      const gData = await gRes.json();
      const reply = gData?.choices?.[0]?.message?.content || '';
      if (reply.trim()) return reply.trim();
    }

    if (geminiKey) {
      const cleanModel =
        config.selectedModel && config.selectedModel.startsWith('gemini-')
          ? config.selectedModel
          : 'gemini-2.5-flash';
      const directRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${cleanModel}:generateContent?key=${geminiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: opts.prompt }] }],
            systemInstruction: opts.systemInstruction
              ? { parts: [{ text: opts.systemInstruction }] }
              : undefined,
            generationConfig: { temperature: 0.2 },
          }),
        }
      );

      if (!directRes.ok) {
        const errData = await directRes.json().catch(() => ({}));
        throw new Error(errData?.error?.message || `Google Gemini API 통신 오류 (HTTP ${directRes.status})`);
      }

      const dData = await directRes.json();
      const reply = dData?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      if (reply.trim()) return reply.trim();
      throw new Error(errNoReply);
    }

    try {
      const ollamaCheck = await fetch(`${cleanEndpoint}/api/tags`, {
        method: 'GET',
        signal: AbortSignal.timeout(1500),
      });
      if (ollamaCheck.ok) {
        const tagsData = await ollamaCheck.json();
        const discoveredModel = tagsData?.models?.[0]?.name || 'llama3.3:latest';
        const oRes = await fetch(`${cleanEndpoint}/api/chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: discoveredModel,
            messages: [
              { role: 'system', content: opts.systemInstruction },
              { role: 'user', content: opts.prompt },
            ],
            stream: false,
          }),
        });
        if (oRes.ok) {
          const oData = await oRes.json();
          const oReply = oData?.message?.content || oData?.response || '';
          if (oReply.trim()) return oReply.trim();
        }
      }
    } catch {}

    throw new Error('AI 엔진 연결 필요: 상단 [설정]에서 Gemini API 키를 등록하거나 로컬 PC에서 Ollama를 실행해 주세요.');
  }

  throw new Error(errNoReply);
}

export async function executeInlineAiTextEdit(
  prompt: string,
  targetText: string,
  config: EditorAiRuntimeConfig
): Promise<string> {
  const cleanTarget = targetText.trim();
  if (!cleanTarget) {
    throw new Error('가공할 대상 텍스트가 없습니다. 텍스트를 선택하거나 작성해 주세요.');
  }

  const isTranslationRequest = isTranslationEditPrompt(prompt);
  const reply = await executeEditorAiTask(
    isTranslationRequest
      ? {
          prompt: `${prompt}\n\n${cleanTarget}`,
          systemInstruction:
            'You are a professional translator. Translate the user text accurately into the requested target language. Output ONLY the translated text with no prefixes, labels, quotes, or explanations.',
        }
      : {
          prompt: `다음 텍스트를 사용자의 요청에 따라 정확하게 수정, 교정, 요약 또는 변환하세요.

[사용자 요청]: ${prompt}

[대상 텍스트]:
${cleanTarget}

[출력 지침]:
1. 반드시 [대상 텍스트]의 원래 언어를 그대로 유지할 것 (영문은 영문으로, 한국어는 한국어로 출력하며 원문 언어를 변경하지 말 것).
2. 오직 가공/변환된 결과 텍스트만 그대로 반환할 것.
3. 불필요한 인사말, 따옴표, 설명이나 부연 텍스트는 절대 포함하지 말 것.
4. 마크다운 서식이 요청된 경우 올바른 마크다운 문법을 적용할 것.`,
          systemInstruction:
            'You are an expert Markdown and Text Editor assistant. Output ONLY the edited, refined, or summarized text directly. CRITICAL: Always keep the EXACT SAME language as the target text (e.g., if the target text is English, output in English; if Korean, output in Korean). NEVER translate the target text into another language unless the user explicitly asks to translate. Never output conversational pleasantries, explanations, or meta commentary.',
        },
    config
  );

  const trimmedReply = sanitizeAiTextEditReply(reply, prompt);
  if (!trimmedReply) {
    throw new Error(config.errNoReply || 'AI로부터 응답을 수신하지 못했습니다.');
  }
  return trimmedReply;
}
