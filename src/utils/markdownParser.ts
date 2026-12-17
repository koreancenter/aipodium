import type katexType from 'katex';
import { sanitizeHtml, sanitizeUrl, DOMPurify } from './securitySanitizer.ts';

export { sanitizeHtml, sanitizeUrl, DOMPurify };

type KatexModule = typeof katexType;

let katexModule: KatexModule | null = null;
let katexLoadPromise: Promise<KatexModule | null> | undefined;

const MATH_DELIMITER_PATTERN = /\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\)|(^|[^\\])\$[^\$\n\r]+?\$/m;

export function hasMathDelimiters(text: string): boolean {
  if (!text) return false;
  return MATH_DELIMITER_PATTERN.test(text);
}

function hydrateDeferredKatex(katex: KatexModule): void {
  if (typeof document === 'undefined') return;
  const nodes = document.querySelectorAll<HTMLElement>('.katex-deferred[data-katex-formula]');
  nodes.forEach((node) => {
    const formula = node.getAttribute('data-katex-formula');
    if (formula == null) return;
    const displayMode = node.getAttribute('data-katex-display') === 'true';
    try {
      const rendered = katex.renderToString(formula.trim(), {
        displayMode,
        throwOnError: false,
        output: 'htmlAndMathml',
      });
      node.innerHTML = sanitizeHtml(rendered);
      node.classList.remove('katex-deferred', 'font-mono', 'text-xs');
      node.removeAttribute('data-katex-formula');
      node.removeAttribute('data-katex-display');
    } catch {
      // Keep escaped fallback text if KaTeX fails to parse the formula
    }
  });
}

export function loadKatex(): Promise<KatexModule | null> {
  if (katexModule) return Promise.resolve(katexModule);
  katexLoadPromise ??= Promise.all([
    import('katex'),
    import('katex/dist/katex.min.css').catch((error: unknown) => {
      console.error('Failed to load KaTeX styles:', error);
    }),
  ])
    .then(([mod]) => {
      const resolved = (mod as unknown as { default?: KatexModule }).default ?? (mod as unknown as KatexModule);
      katexModule = resolved;
      hydrateDeferredKatex(resolved);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('aipodium:katex-loaded'));
      }
      return resolved;
    })
    .catch((error: unknown) => {
      katexLoadPromise = undefined;
      console.error('Failed to load KaTeX:', error);
      return null;
    });
  return katexLoadPromise;
}

/**
 * Universal, high-performance Markdown & HTML rendering engine.
 * Fully supports:
 * - CommonMark & GFM (GitHub Flavored Markdown)
 * - Raw HTML & Embedded HTML (tags, attributes, styling, iframes, SVG, canvas, details/summary, kbd, mark, sub, sup, ruby, etc.)
 * - Setext headings (===, ---) & ATX headings (# to ######, with or without space)
 * - Task / Checkbox lists (- [ ] / - [x], * [ ] / * [x], + [ ] / + [x], and bare [ ] / [x] / [v] / [X] / [o] / [O])
 * - Font formatting: Bold (**text**, __text__), Italic (*text*, _text_), Bold+Italic (***text***, ___text___),
 *   Strikethrough (~~text~~), Highlight (==text==), Subscript (~sub~, <sub>), Superscript (^sup^, <sup>),
 *   Underline (++text++, <u>, <ins>), Keyboard (<kbd>Key</kbd>)
 * - Multi-level nested unordered lists (-, *, +) and ordered lists (1., 1), a.)
 * - Tables with alignments (:---, :---:, ---:), ditto marks (", 〃, ^), inline markdown, and HTML
 * - Blockquotes, multi-paragraph quotes, nested blockquotes (>>, >>>), and GitHub Alerts ([!NOTE], [!TIP], [!IMPORTANT], [!WARNING], [!CAUTION])
 * - Images (![alt](url "title")), Linked images ([![alt](url)](link)), Reference links ([text][ref]), Autolinks (<https://...>, <email>)
 * - LaTeX / MathJax / KaTeX formulas ($...$ inline, $$...$$ display block, \(...\), \[...\])
 * - Fenced code blocks (```lang ... ```, ~~~lang ... ~~~) with copy button and language tag
 * - Footnotes ([^1] reference and [^1]: definition with back-links )
 * - Definition lists (Term\n: Definition)
 * - Soft and hard line breaks
 */

// Helper to escape text for HTML attributes
function escapeAttr(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function sanitizeHtmlFragment(html: string): string {
  if (!html) return '';
  return sanitizeHtml(html);
}

// Render Math Formula using lazily loaded KaTeX
function renderMath(formula: string, displayMode: boolean): string {
  const trimmed = formula.trim();
  if (!katexModule) {
    void loadKatex();
    const escaped = trimmed.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const escapedAttr = escapeAttr(trimmed);
    return `<span class="katex katex-deferred font-mono text-xs" data-katex-formula="${escapedAttr}" data-katex-display="${displayMode ? 'true' : 'false'}">${escaped}</span>`;
  }
  try {
    return katexModule.renderToString(trimmed, {
      displayMode,
      throwOnError: false,
      output: 'htmlAndMathml'
    });
  } catch {
    const escaped = formula.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    return `<code class="font-mono text-xs text-amber-300 bg-slate-900 px-1 py-0.5 rounded border border-amber-500/30">${escaped}</code>`;
  }
}

/**
 * Removes decorative emojis and non-standard symbol icons from text
 * so users don't have to manually delete them when pasting into their editor.
 */
export function cleanAiContentText(rawText: string): string {
  if (!rawText) return '';
  return rawText
    // Remove standard Unicode emoji symbols (emoticons, symbols, pictographs, transport, flags, dingbats)
    .replace(
      /[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{1F1E6}-\u{1F1FF}\u{1F600}-\u{1F64F}\u{1F680}-\u{1F6FF}\u{1FA70}-\u{1FAFF}\u{2300}-\u{23FF}\u{2B50}\u{2B55}\u{FE0F}]/gu,
      ''
    )
    // Clean up excessive whitespace left behind at list markers or headings
    .replace(/^([ \t]*[#*\-+\d.]+[ \t]*)[ \t]+/gm, '$1')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

export function renderMarkdownToHtml(md: string, options?: { isChat?: boolean }): string {
  if (!md || !md.trim()) {
    return '<div class="text-[var(--text-muted)] italic py-6 text-center text-xs">No preview content available.</div>';
  }

  // Storage for protected placeholders
  const protectedBlocks: string[] = [];
  const storeProtected = (html: string): string => {
    const placeholder = `<!--PROTECTED_BLOCK_${protectedBlocks.length}-->`;
    protectedBlocks.push(html);
    return placeholder;
  };

  let text = md.replace(/\r\n/g, '\n');

  // If text is a full HTML document (<!DOCTYPE html> or <html> tag), return clean sanitized frame wrapper
  const trimmedLower = text.trim().toLowerCase();
  if (trimmedLower.startsWith('<!doctype html') || trimmedLower.startsWith('<html')) {
    const sanitized = sanitizeHtmlFragment(text);
    return `<div class="html-rendered-root w-full h-full">${sanitized}</div>`;
  }

  // 1. Extract & Protect Display Math Blocks: $$ ... $$ or \[ ... \]
  text = text.replace(/\$\$([\s\S]*?)\$\$/g, (_match, formula) => {
    const rendered = renderMath(formula, true);
    return storeProtected(
      `<div class="my-3 px-3 py-2.5 bg-[var(--bg-surface)] border border-[var(--border-structural)] rounded-lg overflow-x-auto text-center font-sans text-[var(--text-main)] flex items-center justify-center shadow-xs">${rendered}</div>`
    );
  });
  text = text.replace(/\\\[([\s\S]*?)\\\]/g, (_match, formula) => {
    const rendered = renderMath(formula, true);
    return storeProtected(
      `<div class="my-3 px-3 py-2.5 bg-[var(--bg-surface)] border border-[var(--border-structural)] rounded-lg overflow-x-auto text-center font-sans text-[var(--text-main)] flex items-center justify-center shadow-xs">${rendered}</div>`
    );
  });

  // 2. Extract & Protect Fenced Code Blocks: ```lang ... ``` or ~~~lang ... ~~~
  text = text.replace(/(?:```|~~~)([a-zA-Z0-9_\-\+#.]*)\n([\s\S]*?)(?:```|~~~)/g, (_match, lang, code) => {
    const languageLabel = lang ? lang.trim().toLowerCase() : 'code';
    const rawTrimmedCode = code.replace(/\n$/, '');

    if (languageLabel === 'diagram' || languageLabel === 'vibe-diagram') {
      const escapedJson = rawTrimmedCode
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
      let parsedHeight = 300;
      let shapesHtml = '';
      try {
        const parsed = JSON.parse(rawTrimmedCode);
        const rawH = Number(parsed?.height);
        if (Number.isFinite(rawH)) {
          parsedHeight = Math.max(220, Math.min(600, Math.round(rawH)));
        }
        const shapes = Array.isArray(parsed?.shapes) ? parsed.shapes : [];
        const svgPaths: string[] = [];
        const overlayItems: string[] = [];
        for (const s of shapes) {
          if (!s || typeof s !== 'object') continue;
          const color = /^#[0-9a-fA-F]{3,8}$/.test(String(s.color || '')) ? String(s.color) : '#38BDF8';
          const x = Number(s.x) || 0;
          const y = Number(s.y) || 0;
          const w = Number(s.width ?? s.w) || 120;
          const h = Number(s.height ?? s.h) || 56;
          const label = String(s.label || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');

          if (s.type === 'arrow') {
            const x2 = Number(s.x2 ?? x + 120);
            const y2 = Number(s.y2 ?? y);
            const angle = Math.atan2(y2 - y, x2 - x);
            const headLen = 9;
            const ax1 = x2 - headLen * Math.cos(angle - Math.PI / 6);
            const ay1 = y2 - headLen * Math.sin(angle - Math.PI / 6);
            const ax2 = x2 - headLen * Math.cos(angle + Math.PI / 6);
            const ay2 = y2 - headLen * Math.sin(angle + Math.PI / 6);
            svgPaths.push(
              `<path d="M ${x} ${y} L ${x2} ${y2} M ${ax1.toFixed(1)} ${ay1.toFixed(1)} L ${x2} ${y2} L ${ax2.toFixed(1)} ${ay2.toFixed(1)}" stroke="${color}" stroke-width="1.8" fill="none" />`
            );
            if (label) {
              const mx = ((x + x2) / 2 / 720) * 100;
              const my = ((y + y2) / 2 / parsedHeight) * 100;
              overlayItems.push(
                `<span class="absolute -translate-x-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded bg-[var(--bg-surface)] border border-white/[0.1] text-[10px] text-[var(--text-main)]" style="left: ${mx.toFixed(2)}%; top: ${my.toFixed(2)}%;">${label}</span>`
              );
            }
          } else {
            const cx = x + w / 2;
            const cy = y + h / 2;
            if (s.type === 'diamond') {
              svgPaths.push(
                `<path d="M ${cx} ${y} L ${x + w} ${cy} L ${cx} ${y + h} L ${x} ${cy} Z" stroke="${color}" stroke-width="1.5" fill="${color}1A" />`
              );
            } else if (s.type === 'circle') {
              const rx = w / 2;
              const ry = h / 2;
              svgPaths.push(
                `<path d="M ${x} ${cy} A ${rx} ${ry} 0 1 0 ${x + w} ${cy} A ${rx} ${ry} 0 1 0 ${x} ${cy} Z" stroke="${color}" stroke-width="1.5" fill="${color}1A" />`
              );
            } else if (s.type === 'box') {
              svgPaths.push(
                `<path d="M ${x} ${y} H ${x + w} V ${y + h} H ${x} Z" stroke="${color}" stroke-width="1.5" fill="${color}1A" />`
              );
            }
            if (label) {
              const lx = (cx / 720) * 100;
              const ly = (cy / parsedHeight) * 100;
              overlayItems.push(
                `<span class="absolute -translate-x-1/2 -translate-y-1/2 text-[11px] font-medium text-[var(--text-main)] whitespace-nowrap" style="left: ${lx.toFixed(2)}%; top: ${ly.toFixed(2)}%;">${label}</span>`
              );
            }
          }
        }
        shapesHtml = `<div class="vibe-diagram-preview relative w-full overflow-hidden" style="height: ${parsedHeight}px"><svg class="absolute inset-0 w-full h-full" viewBox="0 0 720 ${parsedHeight}">${svgPaths.join('')}</svg>${overlayItems.join('')}</div>`;
      } catch {
        shapesHtml = `<div class="py-6 text-center text-[11px] text-[var(--text-tertiary)]">다이어그램 데이터</div>`;
      }

      return storeProtected(
        `<div class="vibe-diagram-block my-3 rounded-xl border border-white/[0.08] bg-[var(--bg-surface)]/80 overflow-hidden"><div class="vibe-diagram-payload" style="display: none;">${escapedJson}</div>${shapesHtml}</div>`
      );
    }

    const cleanCode = rawTrimmedCode
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    return storeProtected(
      `<div class="my-2.5 rounded-lg border border-[var(--border-structural)] bg-[var(--bg-surface)] shadow-sm overflow-hidden group">
        <div class="px-3 py-1 bg-[var(--bg-editor)] border-b border-[var(--border-structural)] flex items-center justify-between text-[0.625rem] text-[var(--text-muted)] font-mono select-none">
          <span class="font-semibold text-[var(--accent-primary)] uppercase tracking-wider">${languageLabel}</span>
          <span class="text-[0.5625rem] text-[var(--text-tertiary)]">code block</span>
        </div>
        <pre class="p-3 overflow-x-auto font-mono text-[0.6875rem] text-[var(--secondary-accent)] leading-normal bg-transparent"><code>${cleanCode}</code></pre>
      </div>`
    );
  });

  // 3. Extract & Protect Inline Math: $ ... $ or \( ... \)
  text = text.replace(/(^|[^\\])\$([^\$\n\r]+?)\$/g, (_match, prefix, formula) => {
    const rendered = renderMath(formula, false);
    return `${prefix}${storeProtected(`<span class="inline-block px-0.5 text-[var(--text-main)] align-middle">${rendered}</span>`)}`;
  });
  text = text.replace(/\\\(([\s\S]*?)\\\)/g, (_match, formula) => {
    const rendered = renderMath(formula, false);
    return storeProtected(`<span class="inline-block px-0.5 text-[var(--text-main)] align-middle">${rendered}</span>`);
  });

  // 4. Extract & Protect Multi-backtick and Single-backtick Inline Code: `...` or ``...``
  text = text.replace(/``([^`\n]+)``/g, (_match, code) => {
    const escaped = code.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    return storeProtected(
      `<code class="bg-[var(--bg-surface)] text-[var(--secondary-accent)] px-1 py-0.2 rounded font-mono text-[0.6875rem] border border-[var(--border-structural)]">${escaped}</code>`
    );
  });
  text = text.replace(/`([^`\n]+)`/g, (_match, code) => {
    const escaped = code.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    return storeProtected(
      `<code class="bg-[var(--bg-surface)] text-[var(--secondary-accent)] px-1 py-0.2 rounded font-mono text-[0.6875rem] border border-[var(--border-structural)]">${escaped}</code>`
    );
  });

  // 5. Extract Reference-Style Links & Footnotes Definitions
  const referenceLinks: Record<string, { url: string; title?: string }> = {};
  const footnotes: Record<string, string> = {};

  const linesRaw = text.split('\n');
  const filteredLines: string[] = [];

  for (let i = 0; i < linesRaw.length; i++) {
    const line = linesRaw[i];
    const trimmed = line.trim();

    // Link reference: [ref_id]: http://url "optional title"
    const linkRefMatch = trimmed.match(/^\[([a-zA-Z0-9_\-.\s]+)\]:\s*(\S+)(?:\s+"([^"]*)")?$/);
    if (linkRefMatch) {
      const refId = linkRefMatch[1].toLowerCase();
      referenceLinks[refId] = { url: linkRefMatch[2], title: linkRefMatch[3] };
      continue;
    }

    // Footnote definition: [^id]: footnote content
    const fnMatch = trimmed.match(/^\[\^([a-zA-Z0-9_\-]+)\]:\s*(.*)$/);
    if (fnMatch) {
      const fnId = fnMatch[1];
      footnotes[fnId] = fnMatch[2];
      continue;
    }

    filteredLines.push(line);
  }

  // Helper for inline Markdown and HTML formatting
  const formatInline = (str: string): string => {
    let s = str;

    // Preserve and protect existing HTML tags (like <span style="...">, <img ...>, <iframe ...>, <video>, <button>, etc.)
    const inlineHtmlBlocks: string[] = [];
    s = s.replace(/<([a-zA-Z][a-zA-Z0-9]*)\b[^>]*>([\s\S]*?)<\/\1>/gi, (match) => {
      const safe = sanitizeHtmlFragment(match);
      if (!safe) return '';
      const ph = `<!--INLINE_HTML_${inlineHtmlBlocks.length}-->`;
      inlineHtmlBlocks.push(safe);
      return ph;
    });
    // Self-closing HTML tags: <br/>, <hr/>, <img .../>, <input .../>
    s = s.replace(/<([a-zA-Z][a-zA-Z0-9]*)\b[^>]*\/?>(?!\s*<\/\1>)/gi, (match) => {
      if (match.startsWith('<http://') || match.startsWith('<https://') || match.includes('@')) {
        return match;
      }
      const safe = sanitizeHtmlFragment(match);
      if (!safe) return '';
      const ph = `<!--INLINE_HTML_${inlineHtmlBlocks.length}-->`;
      inlineHtmlBlocks.push(safe);
      return ph;
    });

    // Linked Image: [![alt](img_url)](target_url)
    s = s.replace(/\[!\[([^\]]*)\]\(([^)]+?)(?:\s+"([^"]*)")?\)\]\(([^)]+?)\)/g, (_match, alt, imgUrl, title, linkUrl) => {
      const safeImg = sanitizeUrl(imgUrl.trim());
      const safeLink = sanitizeUrl(linkUrl.trim());
      if (!safeImg || !safeLink) {
        return alt ? alt : 'image';
      }
      const titleAttr = title ? ` title="${escapeAttr(title)}"` : '';
      const altText = alt ? escapeAttr(alt) : 'Image';
      return `<a href="${escapeAttr(safeLink)}" target="_blank" rel="noopener noreferrer" class="inline-block my-2">
        <img src="${escapeAttr(safeImg)}" alt="${altText}"${titleAttr} class="max-h-80 max-w-full rounded border border-slate-800 mx-auto shadow-sm object-contain hover:opacity-95 transition-opacity" loading="lazy" referrerPolicy="no-referrer" />
      </a>`;
    });

    // Images: ![alt](url "title") or ![alt](url)
    s = s.replace(/!\[([^\]]*)\]\(([^)]+?)(?:\s+"([^"]*)")?\)/g, (_match, alt, url, title) => {
      const safeUrl = sanitizeUrl(url.trim());
      if (!safeUrl) {
        return alt ? alt : '';
      }
      const titleAttr = title ? ` title="${escapeAttr(title)}"` : '';
      const altText = alt ? escapeAttr(alt) : 'Image';
      return `<figure class="my-2 text-center inline-block max-w-full">
        <img src="${escapeAttr(safeUrl)}" alt="${altText}"${titleAttr} class="max-h-80 max-w-full rounded border border-slate-800 mx-auto shadow-sm object-contain" loading="lazy" referrerPolicy="no-referrer" />
        ${alt ? `<figcaption class="text-[0.625rem] text-[var(--text-muted)] mt-1">${altText}</figcaption>` : ''}
      </figure>`;
    });

    // Standard Links: [text](url "title") or [text](url)
    s = s.replace(/\[([^\]]+)\]\(([^)]+?)(?:\s+"([^"]*)")?\)/g, (_match, label, url, title) => {
      const safeUrl = sanitizeUrl(url.trim());
      if (!safeUrl) {
        return label;
      }
      const titleAttr = title ? ` title="${escapeAttr(title)}"` : '';
      return `<a href="${escapeAttr(safeUrl)}"${titleAttr} target="_blank" rel="noopener noreferrer" class="text-[var(--accent-primary)] hover:opacity-80 underline font-medium cursor-pointer transition-opacity">${label}</a>`;
    });

    // Reference-Style Links: [text][ref_id] or [ref_id]
    s = s.replace(/\[([^\]]+)\]\[([a-zA-Z0-9_\-.\s]*)\]/g, (match, label, refId) => {
      const key = (refId || label).toLowerCase().trim();
      const target = referenceLinks[key];
      if (target) {
        const titleAttr = target.title ? ` title="${escapeAttr(target.title)}"` : '';
        return `<a href="${escapeAttr(target.url.trim())}"${titleAttr} target="_blank" rel="noopener noreferrer" class="text-[var(--accent-primary)] hover:opacity-80 underline font-medium cursor-pointer transition-opacity">${label}</a>`;
      }
      return match;
    });

    // Autolinks: <https://...> or <http://...>
    s = s.replace(/<(https?:\/\/[^\s>]+)>/g, (_match, url) => {
      return `<a href="${escapeAttr(url)}" target="_blank" rel="noopener noreferrer" class="text-[var(--accent-primary)] hover:opacity-80 underline font-medium">${escapeAttr(url)}</a>`;
    });

    // Email Autolinks: <name@domain.com>
    s = s.replace(/<([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})>/g, (_match, email) => {
      return `<a href="mailto:${escapeAttr(email)}" class="text-[var(--accent-primary)] hover:opacity-80 underline font-medium">${escapeAttr(email)}</a>`;
    });

    // Footnote In-text References: [^1]
    s = s.replace(/\[\^([a-zA-Z0-9_\-]+)\]/g, (_match, id) => {
      return `<sup><a href="#fn-${id}" id="fnref-${id}" class="text-[var(--accent-primary)] hover:opacity-80 font-mono text-[0.625rem] px-0.5 hover:underline font-semibold">[${id}]</a></sup>`;
    });

    // Inline Task Checkboxes: [x] or [ ] inside text
    s = s.replace(/\[([xXvVoO\u2713\u2714\u2611\u25A0\u25CF])\](?!\()/g, '<input type="checkbox" checked disabled class="inline-block align-middle w-3.5 h-3.5 mr-1.5 rounded accent-[var(--accent-primary)] bg-[var(--bg-surface)] border-[var(--border-structural)] pointer-events-none" />');
    s = s.replace(/\[\s?\](?!\()/g, '<input type="checkbox" disabled class="inline-block align-middle w-3.5 h-3.5 mr-1.5 rounded accent-[var(--accent-primary)] bg-[var(--bg-surface)] border-[var(--border-structural)] pointer-events-none" />');

    // Keyboard keys: <kbd>Key</kbd>
    s = s.replace(/<kbd>([\s\S]*?)<\/kbd>/gi, (_match, key) => {
      return `<kbd class="px-1.5 py-0.5 text-[0.625rem] font-mono bg-[var(--bg-elevated)] border border-[var(--border-structural)] rounded text-[var(--text-secondary)] shadow-xs">${key}</kbd>`;
    });

    // Highlight: ==text== (Page 6 of Markdown guide)
    s = s.replace(/==([^=\n]+?)==/g, '<mark class="bg-amber-400/25 text-amber-200 px-1 py-0.2 rounded border border-amber-500/30 font-medium">$1</mark>');

    // Strikethrough: ~~text~~
    s = s.replace(/~~([^~\n]+?)~~/g, '<del class="line-through text-[var(--text-muted)] opacity-80">$1</del>');

    // Subscript: ~sub~ (e.g. H~2~O)
    s = s.replace(/~([^~\s\n]+?)~/g, '<sub class="text-[0.625rem] text-[var(--text-muted)] bottom-[-0.2em]">$1</sub>');

    // Superscript: ^sup^ (e.g. x^2^)
    s = s.replace(/\^([^\^\s\n]+?)\^/g, '<sup class="text-[0.625rem] text-[var(--text-muted)] top-[-0.3em]">$1</sup>');

    // Underline / Insertion: ++text++
    s = s.replace(/\+\+([^\+\n]+?)\+\+/g, '<ins class="underline underline-offset-2 text-[var(--text-secondary)]">$1</ins>');

    // Bold + Italic: ***text*** or ___text___ or **_text_** or *__text__*
    s = s.replace(/\*\*\*(.*?)\*\*\*/g, '<strong class="font-bold text-[var(--text-main)]"><em class="italic text-[var(--text-main)]">$1</em></strong>');
    s = s.replace(/___(.*?)___/g, '<strong class="font-bold text-[var(--text-main)]"><em class="italic text-[var(--text-main)]">$1</em></strong>');
    s = s.replace(/\*\*_(.*?)_\*\*/g, '<strong class="font-bold text-[var(--text-main)]"><em class="italic text-[var(--text-main)]">$1</em></strong>');
    s = s.replace(/\*__(.*?)__\*/g, '<strong class="font-bold text-[var(--text-main)]"><em class="italic text-[var(--text-main)]">$1</em></strong>');

    // Bold: **text** or __text__
    s = s.replace(/\*\*(.*?)\*\*/g, '<strong class="font-bold text-[var(--text-main)]">$1</strong>');
    s = s.replace(/__([^_]+?)__/g, '<strong class="font-bold text-[var(--text-main)]">$1</strong>');

    // Italic: *text* or _text_
    s = s.replace(/\*([^\*\n]+?)\*/g, '<em class="italic text-[var(--text-secondary)]">$1</em>');
    s = s.replace(/(^|[^a-zA-Z0-9_])_([^_]+?)_([^a-zA-Z0-9_]|$)/g, '$1<em class="italic text-[var(--text-secondary)]">$2</em>$3');

    // Line breaks with 2 spaces or trailing backslash \
    s = s.replace(/ {2,}$/, '<br/>');
    s = s.replace(/\\$/, '<br/>');

    // Restore inline HTML tags
    for (let i = 0; i < inlineHtmlBlocks.length; i++) {
      const ph = `<!--INLINE_HTML_${i}-->`;
      s = s.replace(ph, inlineHtmlBlocks[i]);
    }

    return s;
  };

  const result: string[] = [];
  let inUl = false;
  let inOl = false;
  let inTable = false;
  let tableAlignments: Array<'left' | 'center' | 'right'> = [];
  let tableRows: string[] = [];
  let tableHeader = '';
  let inBlockquote = false;
  let blockquoteLines: string[] = [];
  let blockquoteType: 'normal' | 'note' | 'tip' | 'important' | 'warning' | 'caution' = 'normal';

  const closeList = () => {
    if (inUl) {
      result.push('</ul>');
      inUl = false;
    }
    if (inOl) {
      result.push('</ol>');
      inOl = false;
    }
  };

  const closeTable = () => {
    if (inTable) {
      const headers = tableHeader.split('|').filter(Boolean);
      const headersHtml = headers.map((h, colIdx) => {
        const align = tableAlignments[colIdx] || 'left';
        const alignClass = align === 'center' ? 'text-center' : align === 'right' ? 'text-right' : 'text-left';
        return `<th class="px-3.5 py-2 bg-white/[0.04] text-[var(--text-main)] font-semibold text-xs border-b border-[var(--border-structural)] ${alignClass}">${formatInline(h.trim())}</th>`;
      }).join('');

      const rowsHtml = tableRows.map((r, rowIdx) => {
        const cols = r.split('|').filter(Boolean);
        const colsHtml = cols.map((c, colIdx) => {
          const txt = c.trim();
          const align = tableAlignments[colIdx] || 'left';
          const alignClass = align === 'center' ? 'text-center' : align === 'right' ? 'text-right' : 'text-left';
          const isDitto = txt === '"' || txt === '〃' || txt === '^';
          const content = isDitto
            ? `<span class="text-[var(--accent-primary)] font-bold opacity-80 cursor-help" title="상단 항목과 동일">${txt}</span>`
            : formatInline(txt);
          return `<td class="px-3.5 py-2 border-b border-[var(--border-structural)] text-[var(--text-secondary)] text-xs leading-[1.65] ${alignClass}">${content}</td>`;
        }).join('');
        return `<tr class="hover:bg-white/[0.025] transition-colors last:border-b-0">${colsHtml}</tr>`;
      }).join('');

      result.push(`<div class="overflow-x-auto my-3.5 rounded-md border border-[var(--border-structural)] bg-white/[0.01]"><table class="w-full border-collapse text-xs"><thead><tr>${headersHtml}</tr></thead><tbody>${rowsHtml}</tbody></table></div>`);
      inTable = false;
      tableRows = [];
      tableHeader = '';
      tableAlignments = [];
    }
  };

  const closeBlockquote = () => {
    if (inBlockquote) {
      const processedHtml = blockquoteLines.map((line) => {
        const trimmed = line.trim();
        if (trimmed.startsWith('>')) {
          const innerContent = trimmed.replace(/^>+\s?/, '');
          return `<blockquote class="border-l-2 border-[var(--border-luminous)] bg-[var(--bg-surface)] pl-2.5 py-1 my-1 text-[var(--text-muted)] text-xs italic">${formatInline(innerContent)}</blockquote>`;
        }
        return formatInline(line);
      }).join('<br/>');
      
      const buildCalloutBodyHtml = () => {
        const paragraphs: string[][] = [[]];
        for (const bqLine of blockquoteLines) {
          if (!bqLine.trim()) {
            if (paragraphs[paragraphs.length - 1].length > 0) {
              paragraphs.push([]);
            }
          } else {
            const innerTrimmed = bqLine.trim();
            if (innerTrimmed.startsWith('>')) {
              const nested = innerTrimmed.replace(/^>+\s?/, '');
              paragraphs[paragraphs.length - 1].push(
                `<blockquote class="border-l-2 border-[var(--border-luminous)] bg-[var(--bg-surface)] pl-2.5 py-1 my-1 text-[var(--text-muted)] text-xs italic">${formatInline(nested)}</blockquote>`
              );
            } else {
              paragraphs[paragraphs.length - 1].push(formatInline(bqLine));
            }
          }
        }
        const nonEmpty = paragraphs.filter((p) => p.length > 0);
        if (nonEmpty.length === 0) return '<p></p>';
        return nonEmpty.map((p) => `<p>${p.join('<br/>')}</p>`).join('');
      };

      if (options?.isChat) {
        // Chat mode: no emoji badges, flat borderless quote styling
        result.push(`<blockquote class="border-l-2 border-[var(--accent-primary)]/70 pl-2.5 py-1 my-2 text-[var(--text-muted)] text-xs">${processedHtml}</blockquote>`);
      } else if (blockquoteType === 'note') {
        result.push(`<div class="vibe-callout vibe-callout-info my-3 px-4 py-3 rounded-xl border border-white/[0.08] bg-white/[0.03] border-l-2 border-l-[var(--accent-primary)] flex gap-3 items-start text-xs leading-[1.65]" data-callout="info"><div class="vibe-callout-badge shrink-0 select-none font-semibold text-[var(--accent-primary)] text-[0.6875rem] mt-0.5">NOTE</div><div class="vibe-callout-body flex-1 min-w-0 text-[var(--text-secondary)]">${buildCalloutBodyHtml()}</div></div>`);
      } else if (blockquoteType === 'tip') {
        result.push(`<div class="vibe-callout vibe-callout-tip my-3 px-4 py-3 rounded-xl border border-white/[0.08] bg-white/[0.03] border-l-2 border-l-emerald-400 flex gap-3 items-start text-xs leading-[1.65]" data-callout="tip"><div class="vibe-callout-badge shrink-0 select-none font-semibold text-emerald-400 text-[0.6875rem] mt-0.5">TIP</div><div class="vibe-callout-body flex-1 min-w-0 text-[var(--text-secondary)]">${buildCalloutBodyHtml()}</div></div>`);
      } else if (blockquoteType === 'important') {
        result.push(`<div class="my-3 border-l-2 border-[var(--accent-primary)] bg-[var(--bg-surface)] text-[var(--text-main)] px-3.5 py-2.5 rounded-r-md text-xs leading-[1.65] shadow-xs border border-[var(--border-structural)] border-l-[var(--accent-primary)]"><div class="font-semibold text-[var(--accent-primary)] text-[0.6875rem] mb-1 flex items-center gap-1.5">IMPORTANT</div><div>${processedHtml}</div></div>`);
      } else if (blockquoteType === 'warning') {
        result.push(`<div class="vibe-callout vibe-callout-warning my-3 px-4 py-3 rounded-xl border border-white/[0.08] bg-white/[0.03] border-l-2 border-l-amber-400 flex gap-3 items-start text-xs leading-[1.65]" data-callout="warning"><div class="vibe-callout-badge shrink-0 select-none font-semibold text-amber-400 text-[0.6875rem] mt-0.5">WARNING</div><div class="vibe-callout-body flex-1 min-w-0 text-[var(--text-secondary)]">${buildCalloutBodyHtml()}</div></div>`);
      } else if (blockquoteType === 'caution') {
        result.push(`<div class="my-3 border-l-2 border-rose-500 bg-[var(--bg-surface)] text-rose-200 px-3.5 py-2.5 rounded-r-md text-xs leading-[1.65] shadow-xs border border-[var(--border-structural)] border-l-rose-500"><div class="font-semibold text-rose-400 text-[0.6875rem] mb-1 flex items-center gap-1.5">CAUTION</div><div>${processedHtml}</div></div>`);
      } else {
        result.push(`<blockquote class="border-l-2 border-[var(--accent-primary)]/80 bg-[var(--bg-surface)] text-[var(--text-main)] pl-3.5 py-2 my-2.5 text-xs rounded-r-md leading-[1.65] shadow-xs border border-[var(--border-structural)] border-l-[var(--accent-primary)]/80">${processedHtml}</blockquote>`);
      }

      inBlockquote = false;
      blockquoteLines = [];
      blockquoteType = 'normal';
    }
  };

  for (let i = 0; i < filteredLines.length; i++) {
    const line = filteredLines[i];
    const trimmed = line.trim();

    // Check placeholder for code block or math block
    if (trimmed.startsWith('<!--PROTECTED_BLOCK_') && trimmed.endsWith('-->')) {
      closeList();
      closeTable();
      closeBlockquote();
      result.push(trimmed);
      continue;
    }

    // Blank line
    if (!trimmed) {
      closeList();
      closeTable();
      closeBlockquote();
      continue;
    }

    // Setext Heading 1 (Underlined with ===)
    if (i + 1 < filteredLines.length && /^={2,}$/.test(filteredLines[i + 1].trim()) && !trimmed.startsWith('#')) {
      closeList();
      closeTable();
      closeBlockquote();
      result.push(`<h1 class="text-xs font-bold text-[var(--text-main)] mt-2.5 mb-1 leading-relaxed border-none pb-0">${formatInline(trimmed)}</h1>`);
      i++; // Skip the underline row
      continue;
    }

    // Setext Heading 2 (Underlined with ---)
    if (i + 1 < filteredLines.length && /^-{2,}$/.test(filteredLines[i + 1].trim()) && !trimmed.startsWith('#') && !trimmed.startsWith('|') && !trimmed.startsWith('-') && !trimmed.startsWith('*')) {
      closeList();
      closeTable();
      closeBlockquote();
      result.push(`<h2 class="text-xs font-bold text-[var(--text-main)] mt-2 mb-1 leading-relaxed border-none pb-0">${formatInline(trimmed)}</h2>`);
      i++; // Skip the underline row
      continue;
    }

    // ATX Headings: # to ###### (supports with or without spaces, e.g., '### 한글' or '###한글', and strips trailing hashes)
    // Both chat and editor enforce base font size (text-xs bold-only) with no H1/H2/H3 enlargement
    const headingMatch = trimmed.match(/^(#{1,6})\s*(.*)$/);
    if (headingMatch && !trimmed.startsWith('#unordered') && !trimmed.startsWith('#ordered')) {
      const level = headingMatch[1].length;
      const headingContent = headingMatch[2].replace(/\s*#+\s*$/, '');
      closeList();
      closeTable();
      closeBlockquote();

      result.push(`<h${level} class="text-xs font-bold text-[var(--text-main)] mt-2.5 mb-1 leading-relaxed border-none pb-0">${formatInline(headingContent)}</h${level}>`);
      continue;
    }

    // Horizontal Rule: 3 or more dashes, asterisks, underscores (e.g., ---, ----, ***, ___, - - -, * * *)
    if (/^(?:-{3,}|\*{3,}|_{3,}|(?:-\s*){3,}|(?:\*\s*){3,}|(?:_\s*){3,})$/.test(trimmed)) {
      closeList();
      closeTable();
      closeBlockquote();
      result.push('<hr class="border-[var(--border-structural)] my-4" />');
      continue;
    }

    // Table row: | Col 1 | Col 2 |
    if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
      closeList();
      closeBlockquote();
      if (!inTable) {
        inTable = true;
        tableHeader = trimmed;
        // Check next line for alignments: |:---|:---:|---:|
        if (i + 1 < filteredLines.length && filteredLines[i + 1].trim().startsWith('|') && filteredLines[i + 1].includes('-')) {
          const alignLine = filteredLines[i + 1].trim();
          const alignCols = alignLine.split('|').filter(Boolean);
          tableAlignments = alignCols.map((c) => {
            const trimmedCol = c.trim();
            if (trimmedCol.startsWith(':') && trimmedCol.endsWith(':')) return 'center';
            if (trimmedCol.endsWith(':')) return 'right';
            return 'left';
          });
          i++; // Skip the alignment row
        }
      } else {
        tableRows.push(trimmed);
      }
      continue;
    } else if (inTable) {
      closeTable();
    }

    // Blockquote: > or >> or >>> (including GitHub Alert callouts)
    if (trimmed.startsWith('>')) {
      closeList();
      closeTable();

      const bqContent = trimmed.replace(/^>+\s?/, '');

      // Check for GitHub Alerts: [!NOTE], [!TIP], [!IMPORTANT], [!WARNING], [!CAUTION]
      const alertMatch = bqContent.match(/^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]/i);
      if (alertMatch) {
        closeBlockquote();
        inBlockquote = true;
        blockquoteType = alertMatch[1].toLowerCase() as any;
        const restContent = bqContent.replace(/^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]/i, '').trim();
        if (restContent) {
          blockquoteLines.push(restContent);
        }
        continue;
      }

      if (!inBlockquote) {
        inBlockquote = true;
        blockquoteType = 'normal';
      }
      blockquoteLines.push(bqContent);
      continue;
    } else if (inBlockquote) {
      closeBlockquote();
    }

    // Task / Checkbox List Item: Supports both standard "- [ ] / - [x]" and bare "[ ] / [x]" / "[v]" / "[X]" / "[o]"
    const taskMatch = trimmed.match(/^(?:[-*+]\s+)?\[([ xXvVoO\u2713\u2714\u2611\u25A0\u25CF])\]\s*(.*)$/);
    if (taskMatch) {
      closeBlockquote();
      closeTable();
      if (inOl) {
        result.push('</ol>');
        inOl = false;
      }
      if (!inUl) {
        inUl = true;
        result.push('<ul class="my-1.5 space-y-1 list-none pl-0 text-[var(--text-secondary)]">');
      }
      const char = taskMatch[1].toLowerCase().trim();
      const isChecked = char === 'x' || char === 'v' || char === 'o' || char === '\u2713' || char === '\u2714' || char === '\u2611' || char === '\u25a0' || char === '\u25cf';
      const taskText = taskMatch[2];
      result.push(
        `<li class="flex items-start gap-2 my-0.5 leading-normal select-text ${isChecked ? 'text-[var(--text-muted)] line-through opacity-85' : 'text-[var(--text-main)]'}">
          <input type="checkbox" ${isChecked ? 'checked' : ''} disabled class="w-3.5 h-3.5 mt-0.5 rounded border-[var(--border-structural)] bg-[var(--bg-surface)] text-[var(--accent-primary)] focus:ring-0 cursor-default shrink-0 accent-[var(--accent-primary)]" />
          <span class="flex-1">${formatInline(taskText)}</span>
        </li>`
      );
      continue;
    }

    // Unordered List: - item, * item, + item (with multi-level indentation)
    const ulMatch = trimmed.match(/^([-*+])\s+(.*)$/);
    if (ulMatch) {
      closeBlockquote();
      closeTable();
      if (inOl) {
        result.push('</ol>');
        inOl = false;
      }
      if (!inUl) {
        inUl = true;
        result.push('<ul class="my-1 pl-4 list-disc space-y-0.5 text-[var(--text-secondary)]">');
      }
      const leadingSpaces = line.search(/\S/);
      const isNested2 = leadingSpaces >= 4;
      const isNested1 = leadingSpaces >= 2;
      const itemContent = ulMatch[2];
      const nestingClass = isNested2 ? 'ml-6 list-[square]' : isNested1 ? 'ml-3 list-[circle]' : '';
      result.push(`<li class="my-0 leading-normal text-[var(--text-secondary)] ${nestingClass}">${formatInline(itemContent)}</li>`);
      continue;
    }

    // Ordered List: 1. item, 1) item
    const olMatch = trimmed.match(/^(\d+)[.)]\s+(.*)$/);
    if (olMatch) {
      closeBlockquote();
      closeTable();
      if (inUl) {
        result.push('</ul>');
        inUl = false;
      }
      if (!inOl) {
        inOl = true;
        result.push('<ol class="my-1 pl-4 list-decimal space-y-0.5 text-[var(--text-secondary)]">');
      }
      const leadingSpaces = line.search(/\S/);
      const isNested = leadingSpaces >= 2;
      const itemContent = olMatch[2];
      result.push(`<li class="my-0 leading-normal text-[var(--text-secondary)] ${isNested ? 'ml-3' : ''}">${formatInline(itemContent)}</li>`);
      continue;
    }

    // Definition List: Term on line, : Definition on next line
    if (i + 1 < filteredLines.length && filteredLines[i + 1].trim().startsWith(':')) {
      closeList();
      closeTable();
      closeBlockquote();
      const term = trimmed;
      const def = filteredLines[i + 1].trim().replace(/^:\s*/, '');
      result.push(
        `<dl class="my-2">
          <dt class="font-semibold text-[var(--accent-primary)] text-xs">${formatInline(term)}</dt>
          <dd class="pl-4 text-[var(--text-muted)] text-xs mt-0.5 mb-1.5 leading-relaxed">${formatInline(def)}</dd>
        </dl>`
      );
      i++; // Skip the definition line
      continue;
    }

    // Explicit Page Break block (<div class="vibe-page-break"></div>)
    if (!options?.isChat && /^\s*<div\b[^>]*class=["'][^"']*\bvibe-page-break\b[^"']*["'][^>]*>\s*<\/div>\s*$/i.test(trimmed)) {
      closeList();
      closeTable();
      closeBlockquote();
      result.push(
        '<div class="vibe-page-break my-5 flex items-center gap-3 select-none" style="page-break-after: always;"><span class="vibe-page-break-line flex-1 border-t border-dashed border-white/[0.14]"></span><span class="vibe-page-break-label text-[11px] font-mono text-[var(--text-tertiary)] shrink-0">--- 다음 페이지 ---</span><span class="vibe-page-break-line flex-1 border-t border-dashed border-white/[0.14]"></span></div>'
      );
      continue;
    }

    // Raw Block-level HTML elements: <details>, <summary>, <div>, <p>, <h1-h6>, table, <iframe ...>, <svg>, <canvas>, <figure>, <style>, etc.
    const isBlockHtml = /^\s*<(\/)?(details|summary|div|p|h1|h2|h3|h4|h5|h6|table|thead|tbody|tr|th|td|iframe|svg|canvas|figure|figcaption|video|audio|form|center|blockquote|section|header|footer|nav|aside|article|style|script)\b/i.test(trimmed);
    if (isBlockHtml) {
      closeList();
      closeTable();
      closeBlockquote();
      const safeHtml = sanitizeHtmlFragment(trimmed);
      if (safeHtml) {
        result.push(safeHtml);
      }
      continue;
    }

    // Standard Paragraph
    closeList();
    closeTable();
    closeBlockquote();
    result.push(`<p class="mb-2.5 leading-[1.65] text-[var(--text-secondary)]">${formatInline(trimmed)}</p>`);
  }

  closeList();
  closeTable();
  closeBlockquote();

  // Append Footnotes section if any footnotes exist
  const fnKeys = Object.keys(footnotes);
  if (fnKeys.length > 0) {
    const fnListHtml = fnKeys.map((id) => {
      return `<li id="fn-${id}" class="text-[0.6875rem] text-[var(--text-muted)] my-1 leading-normal flex items-start gap-1">
        <span class="font-mono text-[var(--accent-primary)] font-semibold">[${id}]</span>
        <span>${formatInline(footnotes[id])}</span>
        <a href="#fnref-${id}" class="text-[var(--accent-primary)] hover:opacity-80 font-semibold ml-1" title="Back to reference"></a>
      </li>`;
    }).join('');

    result.push(
      `<div class="footnotes border-t border-[var(--border-structural)] pt-2.5 mt-4">
        <div class="text-[0.625rem] font-semibold text-[var(--text-tertiary)] uppercase tracking-wider mb-1.5">Footnotes</div>
        <ol class="list-none pl-0 space-y-1">${fnListHtml}</ol>
      </div>`
    );
  }

  // Restore protected blocks (code blocks, math, inline code, display math)
  let finalHtml = result.join('');
  for (let i = 0; i < protectedBlocks.length; i++) {
    const placeholder = `<!--PROTECTED_BLOCK_${i}-->`;
    finalHtml = finalHtml.replace(placeholder, protectedBlocks[i]);
  }

  const fullHtml = `<div class="markdown-body text-[var(--text-secondary)] text-xs leading-[1.65] font-sans tracking-[-0.01em]">${finalHtml}</div>`;
  return sanitizeHtml(fullHtml);
}
