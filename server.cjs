var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// server.ts
var import_config = require("dotenv/config");
var import_express = __toESM(require("express"), 1);
var import_compression = __toESM(require("compression"), 1);
var import_path = __toESM(require("path"), 1);
var import_vite = require("vite");
var import_genai = require("@google/genai");

// ollamaEndpoint.ts
var import_node_net = require("node:net");
var linkLocalAddresses = new import_node_net.BlockList();
linkLocalAddresses.addSubnet("169.254.0.0", 16, "ipv4");
linkLocalAddresses.addSubnet("fe80::", 10, "ipv6");
function validateOllamaEndpoint(rawEndpoint) {
  let endpoint;
  try {
    endpoint = new URL(rawEndpoint.trim());
  } catch {
    throw new Error("Invalid Ollama endpoint");
  }
  const hostname = endpoint.hostname.toLowerCase();
  const ip = hostname.startsWith("[") ? hostname.slice(1, -1) : hostname;
  const ipVersion = (0, import_node_net.isIP)(ip);
  const allowedHosts = (process.env.ALLOWED_OLLAMA_HOSTS || "").split(",").map((host) => host.trim().toLowerCase()).filter(Boolean);
  if (!["http:", "https:"].includes(endpoint.protocol) || endpoint.username || endpoint.password || ipVersion !== 0 && linkLocalAddresses.check(ip, ipVersion === 4 ? "ipv4" : "ipv6") || !(["localhost", "127.0.0.1", "[::1]"].includes(hostname) || allowedHosts.includes(hostname))) {
    throw new Error("Ollama endpoint is not allowed");
  }
  return endpoint;
}

// server.ts
var rateLimitMap = /* @__PURE__ */ new Map();
var RATE_LIMIT_WINDOW_MS = 60 * 1e3;
var MAX_REQUESTS_PER_WINDOW = 60;
function checkRateLimit(ip) {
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
function getClientIp(req) {
  return req.ip || req.socket.remoteAddress || "unknown";
}
function apiRateLimit(errorMessage = "Too many requests. Please wait a moment before trying again.", extraFields = {}) {
  return (req, res, next) => {
    if (!checkRateLimit(getClientIp(req))) {
      return res.status(429).json({ ...extraFields, error: errorMessage });
    }
    next();
  };
}
function resolveGeminiApiKey(clientApiKey, allowDots = false) {
  let effectiveApiKey = process.env.GEMINI_API_KEY || "";
  if (typeof clientApiKey === "string" && clientApiKey.trim()) {
    const trimmedKey = clientApiKey.trim();
    const pattern = allowDots ? /^[A-Za-z0-9_\-.]{20,128}$/ : /^[A-Za-z0-9_\-]{20,128}$/;
    if (allowDots && trimmedKey.startsWith("AIza") && trimmedKey.length > 20 || pattern.test(trimmedKey)) {
      effectiveApiKey = trimmedKey;
    }
  }
  return effectiveApiKey;
}
function createGeminiClient(apiKey) {
  return new import_genai.GoogleGenAI({
    apiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } }
  });
}
function extractGroundingSources(candidate) {
  const groundingMetadata = candidate?.groundingMetadata;
  if (!Array.isArray(groundingMetadata?.groundingChunks)) return [];
  return groundingMetadata.groundingChunks.map((chunk) => ({
    title: chunk.web?.title || "Google \uC6F9 \uAC80\uC0C9 \uCD9C\uCC98",
    url: chunk.web?.uri || ""
  })).filter((src) => Boolean(src.url));
}
function stripMarkdownFences(text) {
  const trimmed = text.trim();
  if (trimmed.startsWith("```")) {
    return trimmed.replace(/^```[a-z]*\s*/i, "").replace(/```\s*$/, "").trim();
  }
  return trimmed;
}
function getRequestOrigin(req) {
  const host = req.get("host") || "aipodium.net";
  const protocol = req.protocol === "http" && !req.secure && host.includes("localhost") ? "http" : "https";
  return `${protocol}://${host}`;
}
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
}, 5 * 60 * 1e3).unref();
function generateLocalAssistantResponse(message, editorContent, _systemInstruction) {
  const hasDoc = Boolean(editorContent && editorContent.trim());
  const docLines = hasDoc ? editorContent.trim().split("\n") : [];
  const docTitle = docLines[0]?.replace(/^#+\s*/, "") || "\uD604\uC7AC \uBB38\uC11C";
  let responseBody = "";
  if (/요약|정리|간략/i.test(message)) {
    if (hasDoc) {
      const headings = docLines.filter((l) => l.startsWith("#")).slice(0, 8);
      responseBody = `**'${docTitle}' \uBB38\uC11C \uD575\uC2EC \uAD6C\uC870 \uBD84\uC11D**

\uD604\uC7AC \uC911\uC559 \uD3B8\uC9D1\uAE30\uC5D0\uC11C \uC791\uC5C5 \uC911\uC778 \uBB38\uC11C\uC758 \uB85C\uCEEC \uAD6C\uC870 \uBD84\uC11D \uACB0\uACFC\uC785\uB2C8\uB2E4:

1. **\uBB38\uC11C \uADDC\uBAA8**: \uCD1D ${docLines.length}\uD589 / \uC57D ${editorContent.length}\uAE00\uC790
2. **\uC8FC\uC694 \uC139\uC158 \uAD6C\uC131**:
` + (headings.length > 0 ? headings.map((h) => `   - ${h.replace(/^#+\s*/, "")}`).join("\n") : "   - \uB2E8\uC77C \uBCF8\uBB38 \uC139\uC158\uC73C\uB85C \uAD6C\uC131\uB428") + `

3. **\uCD94\uCC9C \uAC00\uC774\uB4DC**: \uC5D0\uB514\uD130\uC5D0\uC11C \uC2AC\uB798\uC2DC \uCEE4\uB9E8\uB4DC(\`/\`)\uB97C \uC0AC\uC6A9\uD558\uC5EC \uC81C\uBAA9, \uD45C, \uCCB4\uD06C\uB9AC\uC2A4\uD2B8\uB97C \uC989\uC2DC \uC0BD\uC785\uD560 \uC218 \uC788\uC2B5\uB2C8\uB2E4.`;
    } else {
      responseBody = `\uD604\uC7AC \uD3B8\uC9D1\uAE30\uC5D0 \uC791\uC131\uB41C \uBB38\uC11C\uAC00 \uC5C6\uC2B5\uB2C8\uB2E4. \uC911\uC559 \uC5D0\uB514\uD130\uC5D0 \uB9C8\uD06C\uB2E4\uC6B4\uC744 \uC791\uC131\uD558\uAC70\uB098 \uC2AC\uB798\uC2DC \uCEE4\uB9E8\uB4DC(\`/\`)\uB85C \uD45C\uC900 \uC11C\uC2DD \uD15C\uD50C\uB9BF\uC744 \uCD94\uAC00\uD574 \uBCF4\uC138\uC694.`;
    }
  } else if (/코드|함수|구현|스크립트|개발/i.test(message)) {
    responseBody = `**\uAC1C\uBC1C \uAC00\uC774\uB4DC \uBC0F \uCF54\uB4DC \uC9C0\uC6D0**

\uC911\uC559 \uC5D0\uB514\uD130\uC5D0\uC11C \`/code\` \uC2AC\uB798\uC2DC \uBA85\uB839\uC5B4\uB97C \uC785\uB825\uD558\uBA74 \uC989\uC2DC \uAD6C\uBB38 \uAC15\uC870 \uCF54\uB4DC \uBE14\uB85D\uC744 \uC0BD\uC785\uD560 \uC218 \uC788\uC2B5\uB2C8\uB2E4.

\`\`\`typescript
// \uC548\uC804\uD558\uACE0 \uACAC\uACE0\uD55C TypeScript \uAD6C\uD604 \uD328\uD134
export async function handleWorkspaceTask(taskInput: string): Promise<{ success: boolean; data: any }> {
  try {
    console.log('\uC791\uC5C5 \uC2E4\uD589:', taskInput);
    return { success: true, data: { processedAt: new Date().toISOString() } };
  } catch (error) {
    return { success: false, data: error };
  }
}
\`\`\`

- **\uCC38\uACE0**: \uC5D0\uB7EC \uBC1C\uC0DD \uC2DC \uC608\uC678\uB97C \uD638\uCD9C\uC790\uC5D0\uAC8C \uC548\uC804\uD558\uAC8C \uBC18\uD658\uD558\uACE0, \uC0C1\uD0DC\uB97C \uC608\uCE21 \uAC00\uB2A5\uD55C \uD615\uD0DC\uB85C \uC720\uC9C0\uD558\uB294 \uAC83\uC774 \uC911\uC694\uD569\uB2C8\uB2E4.`;
  } else {
    responseBody = `**AI Podium \uC548\uB0B4**

\uC694\uCCAD\uD558\uC2E0 \uB0B4\uC6A9(**"${message.slice(0, 60)}${message.length > 60 ? "..." : ""}"**)\uC5D0 \uB300\uD55C \uC548\uB0B4\uC785\uB2C8\uB2E4.

` + (hasDoc ? `\uD604\uC7AC \uD3B8\uC9D1\uAE30\uC758 **'${docTitle}'** \uBB38\uC11C \uCEE8\uD14D\uC2A4\uD2B8(\uCD1D ${docLines.length}\uD589)\uB97C \uCC38\uC870\uD558\uACE0 \uC788\uC2B5\uB2C8\uB2E4.

- **\uBE60\uB978 \uC11C\uC2DD \uC0BD\uC785**: \uC5D0\uB514\uD130\uC5D0\uC11C \`/\`\uB97C \uC785\uB825\uD558\uBA74 \uD5E4\uB529, \uD45C, \uCCB4\uD06C\uB9AC\uC2A4\uD2B8 \uB4F1 \uD45C\uC900 \uC11C\uC2DD\uC744 0ms\uB85C \uC989\uC2DC \uC0BD\uC785\uD560 \uC218 \uC788\uC2B5\uB2C8\uB2E4.
- **\uD074\uB77C\uC6B0\uB4DC AI \uD65C\uC131\uD654**: \uC2E4\uC2DC\uAC04 LLM \uCD94\uB860\uC744 \uC6D0\uD558\uC2DC\uBA74 \uC0C1\uB2E8 \uD1B1\uB2C8\uBC14\uD034 [\uC124\uC815] -> [AI \uC5D4\uC9C4 \uC124\uC815]\uC5D0\uC11C Gemini API \uD0A4\uB97C \uB4F1\uB85D\uD558\uC138\uC694.` : `AI Podium\uC740 \uB9C8\uD06C\uB2E4\uC6B4 \uD3B8\uC9D1\uAE30, \uC2A4\uD504\uB808\uB4DC\uC2DC\uD2B8 \uBE14\uB85D, \uB2E4\uC911 AI \uBAA8\uB378 \uBE44\uAD50 \uB300\uD654\uCC3D\uC774 \uC720\uAE30\uC801\uC73C\uB85C \uACB0\uD569\uB41C \uB85C\uCEEC \uC6B0\uC120 \uC6CC\uD06C\uC2A4\uD398\uC774\uC2A4\uC785\uB2C8\uB2E4.

- **\uB9C8\uD06C\uB2E4\uC6B4 \uD3B8\uC9D1**: \uC911\uC559 \uCC3D\uC5D0\uC11C \uC2E4\uC2DC\uAC04 \uD504\uB9AC\uBDF0\uC640 \uD568\uAED8 \uBB38\uC11C\uB97C \uC791\uC131\uD558\uC138\uC694.
- **0ms \uD15C\uD50C\uB9BF**: \`/\` \uC2AC\uB798\uC2DC \uCEE4\uB9E8\uB4DC\uB85C \uC81C\uBAA9, \uD45C, \uCCB4\uD06C\uB9AC\uC2A4\uD2B8\uB97C \uC989\uC2DC \uC0BD\uC785\uD560 \uC218 \uC788\uC2B5\uB2C8\uB2E4.
- **AI \uBAA8\uB378 \uC5F0\uB3D9**: Gemini Cloud \uBAA8\uB378 \uB610\uB294 \uB85C\uCEEC Ollama \uBAA8\uB378\uC744 \uC124\uC815\uC5D0\uC11C \uC5F0\uACB0\uD560 \uC218 \uC788\uC2B5\uB2C8\uB2E4.`);
  }
  return responseBody + `

> *\uC54C\uB9BC: \uD604\uC7AC \uB85C\uCEEC \uAE30\uBCF8 \uBD84\uC11D \uBAA8\uB4DC\uC785\uB2C8\uB2E4. Google Gemini \uCD5C\uC2E0 \uD074\uB77C\uC6B0\uB4DC \uC2E0\uACBD\uB9DD\uC744 \uD65C\uC131\uD654\uD558\uC2DC\uB824\uBA74 [\uD658\uACBD\uC124\uC815](Ctrl+,) > [AI \uC5D4\uC9C4 \uC124\uC815]\uC5D0\uC11C Gemini API \uD0A4\uB97C \uC785\uB825\uD558\uAC70\uB098 .env\uC5D0 GEMINI_API_KEY\uB97C \uC124\uC815\uD558\uC138\uC694.*`;
}
async function startServer() {
  const app = (0, import_express.default)();
  const PORT = Number(process.env.PORT ?? 3e3);
  const isProduction = process.env.NODE_ENV === "production";
  app.set("trust proxy", 1);
  app.use((req, res, next) => {
    const scriptPolicy = isProduction ? "script-src 'self' blob: 'wasm-unsafe-eval'; worker-src 'self' blob:" : "script-src 'self' 'unsafe-inline' 'unsafe-eval' blob:; worker-src 'self' blob:";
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
    ].join("; ");
    res.setHeader("Content-Security-Policy", cspDirectives);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
    res.setHeader("X-XSS-Protection", "1; mode=block");
    res.setHeader("X-Permitted-Cross-Domain-Policies", "none");
    res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
    res.setHeader("X-Security-Policy", "Local-First-Vault-Enforced");
    next();
  });
  app.use((0, import_compression.default)());
  app.use(import_express.default.json({ limit: "25mb" }));
  app.use(import_express.default.urlencoded({ limit: "25mb", extended: true }));
  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok", timestamp: (/* @__PURE__ */ new Date()).toISOString() });
  });
  app.post("/api/verify", apiRateLimit("Too many requests. Please wait a moment before trying again.", { valid: false }), async (req, res) => {
    try {
      const { apiKey: clientApiKey, vendor = "gemini" } = req.body;
      const trimmedKey = typeof clientApiKey === "string" ? clientApiKey.trim() : "";
      if (vendor === "openai") {
        if (/^sk-[A-Za-z0-9_\-]{20,128}$/.test(trimmedKey)) {
          return res.json({ valid: true, model: "OpenAI (GPT-4o/o3)", vendor: "openai" });
        }
        return res.status(400).json({ valid: false, error: "Invalid OpenAI API key format (must start with sk-)." });
      }
      if (vendor === "anthropic") {
        if (/^sk-ant-[A-Za-z0-9_\-]{20,128}$/.test(trimmedKey)) {
          return res.json({ valid: true, model: "Anthropic (Claude 3.5)", vendor: "anthropic" });
        }
        return res.status(400).json({ valid: false, error: "Invalid Anthropic API key format (must start with sk-ant-)." });
      }
      if (vendor === "deepseek") {
        if (/^sk-[A-Za-z0-9_\-]{20,128}$/.test(trimmedKey)) {
          return res.json({ valid: true, model: "DeepSeek (R1/V3)", vendor: "deepseek" });
        }
        return res.status(400).json({ valid: false, error: "Invalid DeepSeek API key format (must start with sk-)." });
      }
      if (vendor === "groq") {
        if (/^gsk_[A-Za-z0-9_\-]{20,128}$/.test(trimmedKey)) {
          return res.json({ valid: true, model: "Groq Cloud (LPU)", vendor: "groq" });
        }
        return res.status(400).json({ valid: false, error: "Invalid Groq API key format (must start with gsk_)." });
      }
      const effectiveApiKey = resolveGeminiApiKey(trimmedKey, true);
      if (!effectiveApiKey) {
        return res.status(400).json({ valid: false, error: "HTTP 400 Invalid Argument: GEMINI_API_KEY\uAC00 \uC785\uB825\uB418\uC9C0 \uC54A\uC558\uC2B5\uB2C8\uB2E4. \uC124\uC815\uC5D0\uC11C API \uD0A4\uB97C \uC785\uB825\uD558\uC138\uC694." });
      }
      const ai = createGeminiClient(effectiveApiKey);
      const testRes = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: "ping"
      });
      if (testRes && testRes.text) {
        return res.json({ valid: true, model: "gemini-2.5-flash", vendor: "gemini" });
      } else {
        return res.status(502).json({ valid: false, error: "HTTP 502 Bad Gateway: \uBAA8\uB378 \uC5D4\uB4DC\uD3EC\uC778\uD2B8\uB85C\uBD80\uD130 \uC751\uB2F5\uC744 \uC218\uC2E0\uD558\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4." });
      }
    } catch (err) {
      const statusCode = err?.status || err?.statusCode || 401;
      let msg = "";
      if (statusCode === 400) {
        msg = "HTTP 400 Invalid Argument (\uC798\uBABB\uB41C \uC694\uCCAD \uB610\uB294 \uD0A4 \uD615\uC2DD \uC624\uB958)";
      } else if (statusCode === 401 || statusCode === 403) {
        msg = "HTTP 403 API Key Not Enabled / Unauthorized (API \uD0A4 \uBBF8\uD65C\uC131\uD654 \uB610\uB294 \uAD8C\uD55C \uC5C6\uC74C)";
      } else if (statusCode === 429) {
        msg = "HTTP 429 Quota Exceeded (API \uD638\uCD9C \uD55C\uB3C4 \uCD08\uACFC)";
      } else {
        msg = `HTTP ${statusCode} ${err?.message || "API \uD0A4 \uAC80\uC99D \uC2E4\uD328"}`;
      }
      console.error(`[Gemini Verify Endpoint Error] HTTP ${statusCode}:`, err?.message || msg);
      return res.status(statusCode >= 400 && statusCode < 600 ? statusCode : 401).json({
        valid: false,
        error: msg,
        statusCode
      });
    }
  });
  app.post("/api/models", apiRateLimit(), async (req, res) => {
    try {
      const { vendor = "gemini", apiKey: clientApiKey } = req.body;
      const trimmedKey = typeof clientApiKey === "string" ? clientApiKey.trim() : "";
      const catalogMap = {
        gemini: [
          { id: "gemini-2.5-flash", name: "Gemini 2.5 Flash", desc: "Fast \xB7 \uC77C\uC0C1/\uC694\uC57D", tier: "Fast" },
          { id: "gemini-2.5-pro", name: "Gemini 2.5 Pro", desc: "Reasoning \xB7 \uC2EC\uCE35/\uC124\uACC4", tier: "Pro" },
          { id: "gemini-2.5-flash-lite", name: "Gemini 2.5 Flash Lite", desc: "Light \xB7 \uCD08\uACE0\uC18D", tier: "Light" }
        ],
        openai: [
          { id: "gpt-4o", name: "GPT-4o", desc: "Omni \xB7 \uACE0\uC131\uB2A5", tier: "Flagship" },
          { id: "gpt-4o-mini", name: "GPT-4o mini", desc: "Fast \xB7 \uACBD\uB7C9\uD654", tier: "Fast" },
          { id: "o3-mini", name: "o3-mini", desc: "Reasoning \xB7 \uC2EC\uCE35 \uCD94\uB860", tier: "Reasoning" }
        ],
        anthropic: [
          { id: "claude-3.5-sonnet", name: "Claude 3.5 Sonnet", desc: "Advanced \xB7 \uCF54\uB4DC/\uC124\uACC4", tier: "Coding" },
          { id: "claude-3.5-haiku", name: "Claude 3.5 Haiku", desc: "Fast \xB7 \uCD08\uACE0\uC18D \uC751\uB2F5", tier: "Fast" }
        ],
        deepseek: [
          { id: "deepseek-chat", name: "DeepSeek V3", desc: "General \xB7 \uBC94\uC6A9/\uCF54\uB529", tier: "Budget" },
          { id: "deepseek-reasoner", name: "DeepSeek R1", desc: "Reasoning \xB7 \uC2EC\uCE35 \uCD94\uB860", tier: "Reasoning" }
        ],
        groq: [
          { id: "llama-3.3-70b-versatile", name: "Llama 3.3 70B (Groq)", desc: "Fast \xB7 \uCD08\uACE0\uC18D LPU", tier: "Fast" },
          { id: "llama-3.1-8b-instant", name: "Llama 3.1 8B (Groq)", desc: "Instant \xB7 \uC989\uAC01 \uC751\uB2F5", tier: "Fast" }
        ]
      };
      if (vendor === "gemini") {
        const effectiveKey = resolveGeminiApiKey(trimmedKey);
        if (effectiveKey) {
          try {
            const upstream = await fetch(
              `https://generativelanguage.googleapis.com/v1beta/models?pageSize=100&key=${encodeURIComponent(effectiveKey)}`,
              {
                method: "GET",
                signal: AbortSignal.timeout(8e3)
              }
            );
            if (upstream.ok) {
              const data = await upstream.json();
              const nonChatPattern = /(?:embedding|imagen|veo|tts|native-audio|audio|robotics|aqa|image-generation|image-preview|computer-use|deep-research|bisociative|tuning)/i;
              const seen = /* @__PURE__ */ new Set();
              const liveModels = [];
              if (Array.isArray(data?.models)) {
                for (const entry of data.models) {
                  const id = typeof entry?.name === "string" ? entry.name.trim().replace(/^models\//i, "") : "";
                  if (!id || seen.has(id)) continue;
                  if (!id.toLowerCase().startsWith("gemini-")) continue;
                  if (nonChatPattern.test(id)) continue;
                  if (Array.isArray(entry?.supportedGenerationMethods) && !entry.supportedGenerationMethods.includes("generateContent")) {
                    continue;
                  }
                  seen.add(id);
                  const lower = id.toLowerCase();
                  const tier = lower.includes("flash-lite") ? "Light" : lower.includes("pro") ? "Pro" : lower.includes("flash") ? "Fast" : "API";
                  const limit = typeof entry?.inputTokenLimit === "number" ? entry.inputTokenLimit : 0;
                  const ctx = limit >= 1e6 ? `${Math.round(limit / 1e6 * 10) / 10}M \uD1A0\uD070` : limit >= 1e3 ? `${Math.round(limit / 1e3)}K \uD1A0\uD070` : "";
                  liveModels.push({
                    id,
                    name: typeof entry?.displayName === "string" && entry.displayName.trim() || id,
                    desc: ctx ? `${tier} \xB7 ${ctx}` : `${tier} \xB7 Gemini API`,
                    tier
                  });
                }
              }
              const versionScore = (id) => {
                const match = id.match(/^gemini-(\d+)(?:\.(\d+))?/i);
                if (!match) return 0;
                return (parseInt(match[1], 10) || 0) * 100 + (parseInt(match[2] || "0", 10) || 0);
              };
              const isExp = (id) => /(?:preview|exp|experimental|-\d{3}$|-\d{2}-\d{2}|-\d{4}$)/i.test(id);
              const variantRank = (id) => {
                const l = id.toLowerCase();
                if (l.includes("flash-lite")) return 2;
                if (l.includes("flash")) return 0;
                if (l.includes("pro")) return 1;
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
                return res.json({ models: liveModels, vendor, source: "live" });
              }
            }
          } catch (upstreamErr) {
            console.warn("[models] Live Gemini models fetch failed, using fallback catalog:", upstreamErr);
          }
        }
      }
      const models = catalogMap[vendor] || catalogMap.gemini;
      return res.json({ models, vendor, source: "fallback" });
    } catch (err) {
      return res.status(500).json({ error: "Failed to fetch models" });
    }
  });
  app.post("/api/chat", apiRateLimit(), async (req, res) => {
    let cleanMessage = "";
    let safeEditorContent = "";
    let systemInstruction = "";
    try {
      const { message, editorContent, model, parameters, apiKey: clientApiKey, googleSearchGrounding } = req.body;
      cleanMessage = typeof message === "string" ? message.trim() : "";
      if (!cleanMessage || cleanMessage.length > 25e4) {
        return res.status(400).json({ error: "A valid chat message between 1 and 250,000 characters is required." });
      }
      const effectiveApiKey = resolveGeminiApiKey(clientApiKey);
      if (typeof editorContent === "string") {
        safeEditorContent = editorContent.slice(0, 25e4);
      }
      const formattingRules = `

[OUTPUT STYLE RULES]:
1. Use plain text without decorative emoji or icons in titles, lists, or body text.
2. UNIFORM FONT SIZE & BOLD TITLES: Do NOT use large heading tags (H1, H2, H3, etc.) that increase font scale. Instead, represent all section titles, headers, and topic labels solely using bold text (**\uC81C\uBAA9**) on its own line. Maintain uniform body font size throughout.`;
      if (typeof parameters?.systemInstruction === "string" && parameters.systemInstruction.trim()) {
        systemInstruction = parameters.systemInstruction.trim().slice(0, 1e4) + formattingRules;
      } else if (typeof req.body.systemInstruction === "string" && req.body.systemInstruction.trim()) {
        systemInstruction = req.body.systemInstruction.trim().slice(0, 1e4) + formattingRules;
      } else {
        systemInstruction = `You are a helpful AI assistant in the AI Podium workspace.
The user is working on a Markdown document in the central editor.
Here is the CURRENT state of the user's document:

--- DOCUMENT START ---
${safeEditorContent || "(Document is empty)"}
--- DOCUMENT END ---

Please provide a helpful, concise response. If the user asks for suggestions or code based on the document, provide it. Keep your formatting in Markdown.${formattingRules}`;
      }
      const isStreamingRequested = req.body?.stream === true || req.headers.accept?.includes("text/event-stream");
      if (!effectiveApiKey) {
        if (cleanMessage.includes("[\uC591\uC2DD \uAD6C\uC870 \uAC00\uC774\uB4DC]") || cleanMessage.includes("SSOT \uBB38\uC11C")) {
          return res.status(400).json({
            error: "Gemini API \uD0A4\uAC00 \uC124\uC815\uB418\uC9C0 \uC54A\uC558\uC2B5\uB2C8\uB2E4. \uC2E4\uC2DC\uAC04 AI \uC885\uD569 \uC0DD\uC131\uC744 \uC704\uD574 \uC0C1\uB2E8 [\uC124\uC815]\uC5D0\uC11C API \uD0A4\uB97C \uB4F1\uB85D\uD558\uAC70\uB098, \uBAA8\uB2EC\uC5D0\uC11C [\uD45C\uC900 \uD15C\uD50C\uB9BF \uC989\uC2DC \uC0BD\uC785 (0ms)]\uC744 \uC0AC\uC6A9\uD574 \uC989\uC2DC \uBB38\uC11C\uB97C \uC0DD\uC131\uD558\uC138\uC694."
          });
        }
        const fallbackText = generateLocalAssistantResponse(cleanMessage, safeEditorContent, systemInstruction);
        const usage = {
          prompt: Math.ceil(cleanMessage.length / 4),
          completion: Math.ceil(fallbackText.length / 4),
          total: Math.ceil((cleanMessage.length + fallbackText.length) / 4),
          costEstimate: "\uB85C\uCEEC \uC548\uB0B4 \uBAA8\uB4DC (0\uC6D0)"
        };
        if (isStreamingRequested) {
          res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
          res.setHeader("Cache-Control", "no-cache, no-transform");
          res.setHeader("Connection", "keep-alive");
          res.flushHeaders?.();
          const chunks = fallbackText.match(/.{1,16}/gs) || [fallbackText];
          for (const chunk of chunks) {
            res.write(`data: ${JSON.stringify({ chunk })}

`);
          }
          res.write(`data: ${JSON.stringify({ done: true, usage, groundingSources: [] })}

`);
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
      let aiModel = "gemini-3.8-flash";
      if (typeof model === "string" && /^[a-zA-Z0-9_\-\.:]+$/.test(model) && model.length <= 64) {
        const lowerModel = model.toLowerCase();
        if (lowerModel.includes("pro")) {
          aiModel = "gemini-3.1-pro-preview";
        } else if (lowerModel.includes("lite") || lowerModel.includes("flash-lite")) {
          aiModel = "gemini-3.1-flash-lite";
        } else if (lowerModel.includes("flash")) {
          aiModel = "gemini-3.8-flash";
        } else if (lowerModel.startsWith("gemini-")) {
          aiModel = model;
        }
      }
      const config = {
        systemInstruction
      };
      if (googleSearchGrounding) {
        config.tools = [{ googleSearch: {} }];
      }
      if (parameters && typeof parameters === "object") {
        if (typeof parameters.temperature === "number" && !isNaN(parameters.temperature)) {
          config.temperature = Math.max(0, Math.min(2, parameters.temperature));
        }
        if (typeof parameters.topP === "number" && !isNaN(parameters.topP)) {
          config.topP = Math.max(0, Math.min(1, parameters.topP));
        }
        if (typeof parameters.maxTokens === "number" && !isNaN(parameters.maxTokens)) {
          config.maxOutputTokens = Math.max(1, Math.min(8192, Math.floor(parameters.maxTokens)));
        }
        if (parameters.responseFormat === "json") {
          config.responseMimeType = "application/json";
        }
      }
      const chat = ai.chats.create({
        model: aiModel,
        config
      });
      if (isStreamingRequested) {
        res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
        res.setHeader("Cache-Control", "no-cache, no-transform");
        res.setHeader("Connection", "keep-alive");
        res.flushHeaders?.();
        const streamResponse = await chat.sendMessageStream({ message: cleanMessage });
        let accumulatedText = "";
        let lastCandidate = null;
        for await (const chunk of streamResponse) {
          const c = chunk;
          const chunkText = c.text || "";
          if (chunkText) {
            accumulatedText += chunkText;
            res.write(`data: ${JSON.stringify({ chunk: chunkText })}

`);
          }
          if (c.candidates?.[0]) {
            lastCandidate = c.candidates[0];
          }
        }
        const promptTokens2 = Math.ceil(cleanMessage.length / 4);
        const completionTokens2 = Math.ceil(accumulatedText.length / 4);
        const groundingSources2 = extractGroundingSources(lastCandidate);
        res.write(`data: ${JSON.stringify({
          done: true,
          usage: {
            prompt: promptTokens2,
            completion: completionTokens2,
            total: promptTokens2 + completionTokens2,
            costEstimate: "Gemini Free Tier (\uC57D 0\uC6D0)"
          },
          groundingSources: groundingSources2
        })}

`);
        res.end();
        return;
      }
      const response = await chat.sendMessage({ message: cleanMessage });
      const usageMetadata = response.usageMetadata;
      const promptTokens = usageMetadata?.promptTokenCount || Math.ceil(cleanMessage.length / 4);
      const completionTokens = usageMetadata?.candidatesTokenCount || Math.ceil((response.text?.length || 0) / 4);
      const totalTokens = usageMetadata?.totalTokenCount || promptTokens + completionTokens;
      const groundingSources = extractGroundingSources(response.candidates?.[0]);
      res.json({
        text: response.text,
        usage: {
          prompt: promptTokens,
          completion: completionTokens,
          total: totalTokens,
          costEstimate: "Gemini Free Tier (\uC57D 0\uC6D0)"
        },
        groundingSources
      });
    } catch (err) {
      const isQuotaExceeded = err?.status === 429 || err?.statusCode === 429 || String(err?.message || "").toLowerCase().includes("resource_exhausted") || String(err?.message || "").toLowerCase().includes("quota");
      if (isQuotaExceeded) {
        const localResponse = generateLocalAssistantResponse(cleanMessage, safeEditorContent, systemInstruction);
        const quotaNotice = `

> *\uC548\uB0B4: Gemini \uD074\uB77C\uC6B0\uB4DC API \uD638\uCD9C \uD55C\uB3C4(Quota Exceeded)\uC5D0 \uB3C4\uB2EC\uD558\uC5EC \uC6CC\uD06C\uC2A4\uD398\uC774\uC2A4 \uB85C\uCEEC \uC5D4\uC9C4\uC73C\uB85C \uC548\uC804\uD558\uAC8C \uC804\uD658\uB418\uC5B4 \uC751\uB2F5\uB418\uC5C8\uC2B5\uB2C8\uB2E4. \uC7A0\uC2DC \uD6C4 \uB2E4\uC2DC \uC2DC\uB3C4\uD558\uAC70\uB098 [\uD658\uACBD\uC124\uC815](Ctrl+,)\uC5D0\uC11C \uB2E4\uB978 API \uD0A4\uB97C \uB4F1\uB85D\uD558\uC2E4 \uC218 \uC788\uC2B5\uB2C8\uB2E4.*`;
        return res.json({ text: localResponse + quotaNotice });
      }
      const statusCode = err?.status || err?.statusCode || 500;
      console.warn("Chat endpoint handled error code/status:", statusCode);
      let safeErrorMessage = "AI \uC751\uB2F5 \uC0DD\uC131 \uC911 \uC624\uB958\uAC00 \uBC1C\uC0DD\uD588\uC2B5\uB2C8\uB2E4. \uC7A0\uC2DC \uD6C4 \uB2E4\uC2DC \uC2DC\uB3C4\uD574 \uC8FC\uC138\uC694.";
      if (statusCode === 401 || statusCode === 403) {
        safeErrorMessage = "Gemini API \uD0A4\uAC00 \uC720\uD6A8\uD558\uC9C0 \uC54A\uAC70\uB098 \uC811\uADFC \uAD8C\uD55C\uC774 \uC5C6\uC2B5\uB2C8\uB2E4. \uC124\uC815\uC5D0\uC11C \uD0A4\uB97C \uD655\uC778\uD574 \uC8FC\uC138\uC694.";
      } else if (statusCode === 400) {
        safeErrorMessage = "\uC694\uCCAD \uB9E4\uAC1C\uBCC0\uC218\uAC00 \uC62C\uBC14\uB974\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4.";
      }
      if (res.headersSent) {
        res.write(`data: ${JSON.stringify({ error: safeErrorMessage })}

`);
        res.end();
        return;
      }
      res.status(statusCode >= 400 && statusCode < 600 ? statusCode : 500).json({
        error: safeErrorMessage
      });
    }
  });
  app.post("/api/ssot/audit", apiRateLimit("Too many requests. Please wait a moment."), async (req, res) => {
    try {
      const { document, apiKey: clientApiKey, model: requestedModel } = req.body;
      const docText = typeof document === "string" ? document.slice(0, 25e4) : "";
      if (!docText.trim()) {
        return res.json({
          score: 100,
          status: "pristine",
          criticalCount: 0,
          warningCount: 0,
          infoCount: 0,
          issues: [],
          analyzedAt: (/* @__PURE__ */ new Date()).toLocaleTimeString(),
          isAiEnhanced: false
        });
      }
      const effectiveApiKey = resolveGeminiApiKey(clientApiKey);
      if (!effectiveApiKey) {
        return res.json({
          fallbackToLocal: true,
          message: "Gemini API key is not configured; using local heuristic audit engine."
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
      const targetModel = typeof requestedModel === "string" && requestedModel.trim() ? requestedModel.trim() : "gemini-3.8-flash";
      const aiResponse = await ai.models.generateContent({
        model: targetModel,
        contents: auditPrompt,
        config: {
          temperature: 0.1,
          responseMimeType: "application/json"
        }
      });
      const responseText = aiResponse.text?.trim() || "";
      try {
        const parsed = JSON.parse(responseText);
        return res.json({
          ...parsed,
          analyzedAt: (/* @__PURE__ */ new Date()).toLocaleTimeString(),
          isAiEnhanced: true
        });
      } catch {
        return res.json({ fallbackToLocal: true });
      }
    } catch (err) {
      console.warn("SSOT audit handled error:", err?.message || err);
      return res.json({ fallbackToLocal: true });
    }
  });
  app.post("/api/critics/review", apiRateLimit("Too many requests. Please wait a moment."), async (req, res) => {
    try {
      const { document, apiKey: clientApiKey, model: requestedModel } = req.body;
      const docText = typeof document === "string" ? document.slice(0, 25e4) : "";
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
  "readinessRating": "\uCD9C\uC2DC \uC900\uBE44 \uC644\uB8CC" | "\uC870\uAC74\uBD80 \uBCF4\uC644 \uAD8C\uACE0" | "\uC2EC\uAC01\uD55C \uB9AC\uC2A4\uD06C \uAC10\uC9C0",
  "criticalCount": number,
  "warningCount": number,
  "critics": [
    {
      "persona": "pm" | "security" | "cfo" | "architect",
      "name": string,
      "role": string,
      "title": string,
      "score": number (0 to 100),
      "verdict": "\uC2B9\uC778" | "\uC870\uAC74\uBD80 \uC2B9\uC778" | "\uC804\uBA74 \uC7AC\uAC80\uD1A0 \uC694\uB9DD",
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
      const targetModel = typeof requestedModel === "string" && requestedModel.trim() ? requestedModel.trim() : "gemini-3.8-flash";
      const aiResponse = await ai.models.generateContent({
        model: targetModel,
        contents: councilPrompt,
        config: {
          temperature: 0.2,
          responseMimeType: "application/json"
        }
      });
      const responseText = aiResponse.text?.trim() || "";
      try {
        const parsed = JSON.parse(responseText);
        return res.json({
          ...parsed,
          analyzedAt: (/* @__PURE__ */ new Date()).toLocaleTimeString(),
          isAiEnhanced: true
        });
      } catch {
        return res.json({ fallbackToLocal: true });
      }
    } catch (err) {
      console.warn("Critics review handled error:", err?.message || err);
      return res.json({ fallbackToLocal: true });
    }
  });
  app.post("/api/pdf/parse-gemini", apiRateLimit("\uC694\uCCAD\uC774 \uB108\uBB34 \uB9CE\uC2B5\uB2C8\uB2E4. \uC7A0\uC2DC \uD6C4 \uB2E4\uC2DC \uC2DC\uB3C4\uD574 \uC8FC\uC138\uC694."), async (req, res) => {
    try {
      const { textContent, imageBase64, fileName, pageNumber, apiKey: clientApiKey } = req.body;
      const effectiveApiKey = resolveGeminiApiKey(clientApiKey);
      if (!effectiveApiKey) {
        return res.status(400).json({
          error: "Gemini API \uD0A4\uAC00 \uC124\uC815\uB418\uC9C0 \uC54A\uC558\uC2B5\uB2C8\uB2E4. \uD658\uACBD \uBCC0\uC218\uB098 \uC124\uC815 \uD654\uBA74\uC5D0\uC11C \uD0A4\uB97C \uD655\uC778\uD574 \uC8FC\uC138\uC694."
        });
      }
      const ai = createGeminiClient(effectiveApiKey);
      const systemPrompt = "\uB108\uB294 \uC804\uBB38 \uBB38\uC11C \uAD6C\uC870\uD654 \uBC0F PDF-\uD22C-\uB9C8\uD06C\uB2E4\uC6B4 \uBCC0\uD658 \uC5D4\uC9C0\uB2C8\uC5B4\uC774\uB2E4. \uC8FC\uC5B4\uC9C4 \uBB38\uC11C\uC758 \uC81C\uBAA9, \uBCF8\uBB38, \uD45C(Table), \uBAA9\uB85D, \uC218\uC2DD\uC744 \uC644\uBCBD\uD55C \uB9C8\uD06C\uB2E4\uC6B4 \uBB38\uBC95\uC73C\uB85C \uBCC0\uD658\uD558\uB77C. \uC624\uC9C1 \uB9C8\uD06C\uB2E4\uC6B4 \uD14D\uC2A4\uD2B8\uB9CC \uCD9C\uB825\uD558\uACE0 \uBD88\uD544\uC694\uD55C \uC11C\uB450\uB098 \uC0AC\uC871\uC740 \uC808\uB300 \uD3EC\uD568\uD558\uC9C0 \uB9C8\uB77C.";
      let contents;
      if (imageBase64 && typeof imageBase64 === "string") {
        const cleanBase64 = imageBase64.replace(/^data:image\/(png|jpeg|jpg|webp);base64,/, "");
        const imagePart = {
          inlineData: {
            mimeType: "image/jpeg",
            data: cleanBase64
          }
        };
        const textPrompt = `[\uBB38\uC11C\uBA85: ${fileName || "PDF \uBB38\uC11C"}${pageNumber ? ` - \uD398\uC774\uC9C0 ${pageNumber}` : ""}]
\uC774 \uC774\uBBF8\uC9C0 \uD398\uC774\uC9C0\uC758 \uC2DC\uAC01\uC801 \uAD6C\uC870(\uC81C\uBAA9, \uBCF8\uBB38, \uD45C, \uBAA9\uB85D, \uC218\uC2DD \uB4F1)\uB97C \uD30C\uC545\uD558\uC5EC \uACE0\uD488\uC9C8 \uB9C8\uD06C\uB2E4\uC6B4\uC73C\uB85C \uC7AC\uAD6C\uC131\uD558\uB77C.`;
        contents = { parts: [imagePart, { text: textPrompt }] };
      } else if (textContent && typeof textContent === "string") {
        const userPrompt = `[\uBB38\uC11C\uBA85: ${fileName || "PDF \uBB38\uC11C"}${pageNumber ? ` - \uD398\uC774\uC9C0 ${pageNumber}` : ""}]
\uB2E4\uC74C \uCD94\uCD9C\uB41C \uD14D\uC2A4\uD2B8 \uC2A4\uD2B8\uB9BC\uC744 \uC81C\uBAA9(Heading), \uD45C(Table), \uBAA9\uB85D(List), \uB2E8\uB77D(Paragraph) \uAD6C\uC870\uB97C \uAC16\uCD98 \uC644\uBCBD\uD55C \uB9C8\uD06C\uB2E4\uC6B4 \uC591\uC2DD\uC73C\uB85C \uC7AC\uAD6C\uC131\uD574 \uC8FC\uC138\uC694:

${textContent.slice(0, 8e4)}`;
        contents = userPrompt;
      } else {
        return res.status(400).json({ error: "\uBCC0\uD658\uD560 \uD14D\uC2A4\uD2B8 \uC2A4\uD2B8\uB9BC\uC774\uB098 \uC774\uBBF8\uC9C0 \uB370\uC774\uD130\uAC00 \uC81C\uACF5\uB418\uC9C0 \uC54A\uC558\uC2B5\uB2C8\uB2E4." });
      }
      const aiResponse = await ai.models.generateContent({
        model: "gemini-3.8-flash",
        contents,
        config: {
          systemInstruction: systemPrompt,
          temperature: 0.1
        }
      });
      const md = stripMarkdownFences(aiResponse.text || "");
      res.json({
        markdown: md,
        model: "gemini-3.8-flash",
        pageNumber: pageNumber || 1
      });
    } catch (err) {
      console.warn("Gemini PDF parse error:", err?.message || err);
      const statusCode = err?.status || err?.statusCode || 500;
      res.status(statusCode >= 400 && statusCode < 600 ? statusCode : 500).json({
        error: `Gemini \uBCC0\uD658 \uC2E4\uD328: ${err?.message || "\uC54C \uC218 \uC5C6\uB294 \uC624\uB958"}`
      });
    }
  });
  app.post("/api/ollama/proxy-generate", apiRateLimit(), async (req, res) => {
    const { endpoint = "http://localhost:11434", model, prompt, system, images } = req.body;
    let targetUrl;
    try {
      targetUrl = validateOllamaEndpoint(String(endpoint));
    } catch {
      return res.status(403).json({ error: "Ollama endpoint is not allowed" });
    }
    targetUrl.pathname = `${targetUrl.pathname.replace(/\/+$/, "")}/api/generate`;
    targetUrl.search = "";
    targetUrl.hash = "";
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 9e4);
      const forwardRes = await fetch(targetUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        redirect: "manual",
        body: JSON.stringify({
          model: String(model || "llama3.2-vision").replace(/^ollama\//, ""),
          prompt: prompt || "",
          system: system || "",
          images: Array.isArray(images) ? images : void 0,
          stream: false,
          options: { temperature: 0.2 }
        })
      }).finally(() => clearTimeout(timeout));
      if (!forwardRes.ok) {
        const errorText = await forwardRes.text().catch(() => "");
        return res.status(forwardRes.status).json({
          error: `Ollama \uC624\uB958 (${forwardRes.status}): ${errorText}`
        });
      }
      const data = await forwardRes.json();
      res.json(data);
    } catch (err) {
      res.status(502).json({
        error: `Ollama \uC11C\uBC84 \uD504\uB85D\uC2DC \uC5F0\uACB0 \uC2E4\uD328: ${err?.message || "\uC5D4\uB4DC\uD3EC\uC778\uD2B8 \uC811\uC18D \uBD88\uAC00"}`
      });
    }
  });
  app.get("/api/tags", apiRateLimit(), async (req, res) => {
    let targetUrl;
    try {
      targetUrl = validateOllamaEndpoint(String(req.query.endpoint || "http://localhost:11434"));
    } catch {
      return res.status(403).json({ error: "Ollama endpoint is not allowed" });
    }
    targetUrl.pathname = `${targetUrl.pathname.replace(/\/+$/, "")}/api/tags`;
    targetUrl.search = "";
    targetUrl.hash = "";
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 4e3);
      const forwardRes = await fetch(targetUrl, {
        method: "GET",
        signal: controller.signal,
        redirect: "manual"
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
  app.all("/api/*", (req, res) => {
    res.status(404).json({ error: "API endpoint not found" });
  });
  const publicPath = import_path.default.join(process.cwd(), "public");
  app.use(import_express.default.static(publicPath));
  const distAssetsPath = import_path.default.join(process.cwd(), "dist", "assets");
  app.use("/assets", import_express.default.static(distAssetsPath));
  if (process.env.NODE_ENV !== "production") {
    const vite = await (0, import_vite.createServer)({
      server: {
        middlewareMode: true,
        hmr: false
      },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distPath = import_path.default.join(process.cwd(), "dist");
    const indexPath = import_path.default.join(distPath, "index.html");
    app.use(import_express.default.static(distPath));
    app.get("*", (req, res) => {
      if (req.path.startsWith("/assets/") || /\.[a-zA-Z0-9]+$/.test(req.path)) {
        return res.status(404).send("Asset not found");
      }
      res.sendFile(indexPath);
    });
  }
  const server = app.listen(PORT, "0.0.0.0", () => {
    const address = server.address();
    console.log(`Server running on http://localhost:${typeof address === "object" && address ? address.port : PORT}`);
  });
}
startServer();
//# sourceMappingURL=server.cjs.map
