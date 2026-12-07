import DOMPurify from 'isomorphic-dompurify';

/**
 * Whitelist policy allowing standard Markdown formatting tags, tables,
 * code blocks, and math/formula nodes while strictly disallowing executable scripts.
 */
export const SANITIZER_ALLOWED_TAGS: string[] = [
  // Typography & Standard Markdown Formatting
  'b',
  'i',
  'em',
  'strong',
  'a',
  'p',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  // Tables
  'table',
  'thead',
  'tbody',
  'tfoot',
  'tr',
  'td',
  'th',
  // Code & Lists
  'code',
  'pre',
  'ul',
  'ol',
  'li',
  'blockquote',
  'hr',
  'span',
  'div',
  // Media & Extended Inline
  'img',
  'figure',
  'figcaption',
  'del',
  'ins',
  'mark',
  'sub',
  'sup',
  'kbd',
  'details',
  'summary',
  // Interactive Controls (Checklists & Copy Buttons)
  'input',
  'button',
  'svg',
  'path',
  // MathML / KaTeX Nodes
  'math',
  'semantics',
  'annotation',
  'mrow',
  'mi',
  'mo',
  'mn',
  'msup',
  'msub',
  'mfrac',
  'mover',
  'munder',
  'munderover',
  'mspace',
  'msqrt',
  'mtable',
  'mtr',
  'mtd',
  'mpadded',
  'mphantom',
  'menclose',
];

/**
 * Whitelist policy allowing safe layout and presentation attributes.
 */
export const SANITIZER_ALLOWED_ATTR: string[] = [
  'href',
  'target',
  'class',
  'style',
  'src',
  'alt',
  'title',
  'id',
  'type',
  'disabled',
  'checked',
  'open',
  'rel',
  'referrerpolicy',
  'width',
  'height',
  'align',
  'colspan',
  'rowspan',
  'viewBox',
  'fill',
  'stroke',
  'stroke-width',
  'd',
  'aria-hidden',
  'aria-label',
  'data-code',
];

/**
 * Explicitly banned executable or embedding tags.
 */
export const SANITIZER_FORBIDDEN_TAGS: string[] = [
  'script',
  'style',
  'iframe',
  'object',
  'embed',
  'base',
  'meta',
  'link',
  'form',
  'applet',
  'noscript',
  'animate',
  'animateMotion',
  'animateTransform',
  'set',
  'foreignObject',
];

/**
 * Explicitly banned inline event handlers and injection vectors.
 */
export const SANITIZER_FORBIDDEN_ATTR: string[] = [
  'onerror',
  'onload',
  'onclick',
  'onmouseover',
  'onmouseout',
  'ontoggle',
  'onfocus',
  'onblur',
  'onchange',
  'onkeydown',
  'onkeyup',
  'onkeypress',
  'srcdoc',
  'xlink:href',
];

/**
 * Strict DOMPurify configuration object enforcing FORCE_BODY: true,
 * tag/attribute whitelisting, and disallowed URI protocols.
 */
export const STRICT_PURIFY_CONFIG = {
  ALLOWED_TAGS: SANITIZER_ALLOWED_TAGS,
  ALLOWED_ATTR: SANITIZER_ALLOWED_ATTR,
  FORBID_TAGS: SANITIZER_FORBIDDEN_TAGS,
  FORBID_ATTR: SANITIZER_FORBIDDEN_ATTR,
  ALLOW_DATA_ATTR: false,
  FORCE_BODY: true,
  ALLOWED_URI_REGEXP: /^(?:(?:(?:f|ht)tps?|mailto|tel|callto|sms|cid|xmpp):|[^a-z]|[a-z+.\-]+(?:[^a-z+.\-:]|$))/i,
};

// Register hook to guarantee link safety (anti-tabnabbing, no javascript: or dangerous data: URIs)
if (typeof DOMPurify.addHook === 'function') {
  DOMPurify.addHook('afterSanitizeAttributes', (node: Element) => {
    if (node.tagName === 'A') {
      const href = (node.getAttribute('href') || '').trim();
      const lower = href.toLowerCase();
      if (
        lower.startsWith('javascript:') ||
        lower.startsWith('vbscript:') ||
        (lower.startsWith('data:') && !lower.startsWith('data:image/'))
      ) {
        node.removeAttribute('href');
      } else if (href && !href.startsWith('#')) {
        node.setAttribute('target', '_blank');
        node.setAttribute('rel', 'noopener noreferrer');
      }
    }
    if (node.tagName === 'IMG') {
      const src = (node.getAttribute('src') || '').trim();
      const lower = src.toLowerCase();
      if (
        lower.startsWith('javascript:') ||
        lower.startsWith('vbscript:') ||
        (lower.startsWith('data:') && !lower.startsWith('data:image/'))
      ) {
        node.removeAttribute('src');
      }
    }
  });
}

/**
 * Centralized sanitization utility.
 * Sanitizes HTML input against Cross-Site Scripting (XSS) while preserving
 * valid Markdown formatting, tables, math formulas, code blocks, and styling.
 */
export function sanitizeHtml(dirtyHtml: string, customConfig?: Record<string, any>): string {
  if (!dirtyHtml || typeof dirtyHtml !== 'string') {
    return '';
  }
  const config = customConfig
    ? { ...STRICT_PURIFY_CONFIG, ...customConfig, FORCE_BODY: true }
    : STRICT_PURIFY_CONFIG;

  return DOMPurify.sanitize(dirtyHtml, config);
}

/**
 * Validates and sanitizes a URL string, stripping javascript: and malicious protocols.
 */
export function sanitizeUrl(rawUrl: string): string {
  const url = (rawUrl || '').trim();
  if (!url) return '';

  const cleanUrl = url.replace(/[\u0000-\u001F\u007F-\u009F\s]/g, '');
  let decoded = cleanUrl;
  try {
    decoded = decodeURIComponent(cleanUrl);
  } catch {}

  decoded = decoded
    .replace(/&#x([0-9a-fA-F]+);?/gi, (_, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/&#([0-9]+);?/gi, (_, d) => String.fromCharCode(parseInt(d, 10)))
    .toLowerCase();

  if (
    decoded.startsWith('javascript:') ||
    decoded.startsWith('vbscript:') ||
    (decoded.startsWith('data:') && !decoded.startsWith('data:image/'))
  ) {
    return '';
  }

  return cleanUrl;
}

const SVG_FORBIDDEN_TAGS: string[] = [
  'script',
  'foreignobject',
  'iframe',
  'object',
  'embed',
  'base',
  'meta',
  'link',
  'form',
  'applet',
  'noscript',
  'audio',
  'video',
  'canvas',
  'style',
  'animate',
  'animatemotion',
  'animatetransform',
  'set',
  'handler',
  'listener',
];

const SVG_FORBIDDEN_ATTR: string[] = [
  ...SANITIZER_FORBIDDEN_ATTR,
  'formaction',
  'action',
  'attributename',
];

function isSafeSvgFragmentRef(val: string): boolean {
  return /^#[a-zA-Z_][\w\-.:]*$/.test(val.trim());
}

function hasUnsafeCssOrUrlValue(val: string): boolean {
  const normalized = val.replace(/[\u0000-\u001F\s]/g, '').toLowerCase();
  if (
    normalized.includes('javascript:') ||
    normalized.includes('vbscript:') ||
    normalized.includes('expression(') ||
    normalized.includes('@import')
  ) {
    return true;
  }
  const urlMatches = normalized.match(/url\(([^)]+)\)/g);
  if (urlMatches) {
    for (const m of urlMatches) {
      const inner = m.slice(4, -1).replace(/^['"]|['"]$/g, '');
      if (!inner.startsWith('#')) {
        return true;
      }
    }
  }
  return false;
}

function utf8ToBase64(text: string): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(text, 'utf-8').toString('base64');
  }
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

/**
 * Strictly sanitizes external SVG markup against XSS, script execution,
 * foreignObject HTML injection, SMIL attribute mutation, and external URI loads.
 */
export function sanitizeSvg(rawSvg: string): string {
  if (!rawSvg || typeof rawSvg !== 'string') return '';

  const stripped = rawSvg
    .replace(/^\uFEFF/, '')
    .replace(/<\?xml[\s\S]*?\?>/gi, '')
    .replace(/<!DOCTYPE[\s\S]*?>/gi, '')
    .replace(/<!ENTITY[\s\S]*?>/gi, '')
    .trim();

  if (!/<svg[\s>]/i.test(stripped)) {
    return '';
  }

  const sanitized = DOMPurify.sanitize(stripped, {
    USE_PROFILES: { svg: true, svgFilters: true },
    FORBID_TAGS: SVG_FORBIDDEN_TAGS,
    FORBID_ATTR: SVG_FORBIDDEN_ATTR,
    FORCE_BODY: false,
  });

  if (!sanitized || !/<svg[\s>]/i.test(sanitized)) {
    return '';
  }

  // Parse sanitized SVG in DOM if available to strip any remaining dangerous href/style attributes
  if (typeof DOMParser !== 'undefined') {
    try {
      const parser = new DOMParser();
      const doc = parser.parseFromString(sanitized, 'image/svg+xml');
      const svgRoot = doc.querySelector('svg');
      if (!svgRoot || doc.querySelector('parsererror')) {
        return '';
      }

      if (!svgRoot.getAttribute('xmlns')) {
        svgRoot.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
      }

      const elements = [svgRoot, ...Array.from(svgRoot.querySelectorAll('*'))];
      for (const el of elements) {
        const tagLower = el.tagName.toLowerCase();
        if (SVG_FORBIDDEN_TAGS.includes(tagLower)) {
          el.remove();
          continue;
        }
        const attrs = Array.from(el.attributes);
        for (const attr of attrs) {
          const nameLower = attr.name.toLowerCase();
          const val = attr.value || '';

          if (nameLower.startsWith('on')) {
            el.removeAttribute(attr.name);
            continue;
          }

          if (nameLower === 'href' || nameLower === 'xlink:href') {
            if (!isSafeSvgFragmentRef(val)) {
              el.removeAttribute(attr.name);
            }
            continue;
          }

          if (
            nameLower === 'style' ||
            nameLower === 'fill' ||
            nameLower === 'stroke' ||
            nameLower === 'filter' ||
            nameLower === 'clip-path' ||
            nameLower === 'mask'
          ) {
            if (hasUnsafeCssOrUrlValue(val)) {
              el.removeAttribute(attr.name);
            }
          }
        }
      }

      if (typeof XMLSerializer !== 'undefined') {
        return new XMLSerializer().serializeToString(svgRoot);
      }
      return svgRoot.outerHTML || '';
    } catch {
      return '';
    }
  }

  return sanitized.trim();
}

/**
 * Converts raw external SVG markup into a sanitized base64 data URI suitable for <img> rendering.
 */
export function svgToSafeDataUrl(rawSvg: string): string | null {
  const safeSvg = sanitizeSvg(rawSvg);
  if (!safeSvg) return null;
  return `data:image/svg+xml;base64,${utf8ToBase64(safeSvg)}`;
}

export { DOMPurify };
