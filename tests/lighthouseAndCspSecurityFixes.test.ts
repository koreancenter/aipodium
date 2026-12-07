import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { JSDOM } from 'jsdom';
import {
  SANITIZER_FORBIDDEN_TAGS,
  SANITIZER_FORBIDDEN_ATTR,
  sanitizeHtml,
  sanitizeSvg,
} from '../src/utils/securitySanitizer';

const readWorkspaceFile = (relPath: string): string =>
  fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf-8');

const setupJsdom = () => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>');
  (globalThis as any).window = dom.window;
  (globalThis as any).document = dom.window.document;
  (globalThis as any).DOMParser = dom.window.DOMParser;
  (globalThis as any).XMLSerializer = dom.window.XMLSerializer;
  return dom;
};

test('Lighthouse Font Loading, CSP Pretendard CDN, & SVG Sanitizer Hardening', async (t) => {
  await t.test('index.html loads Google Fonts and Pretendard non-blockingly with no duplicate synchronous stylesheet tags', () => {
    const html = readWorkspaceFile('index.html');
    const outsideNoscript = html.replace(/<noscript>[\s\S]*?<\/noscript>/gi, '');

    const stylesheetTags = outsideNoscript.match(/<link\b[^>]*rel=["']stylesheet["'][^>]*>/gi) ?? [];
    assert.equal(stylesheetTags.length, 2, 'Should contain exactly 2 non-blocking font stylesheet links outside <noscript>');

    for (const tag of stylesheetTags) {
      assert.match(tag, /media=["']print["']/i, `Expected non-blocking media="print" on: ${tag}`);
      assert.match(tag, /onload=["']this\.media='all'["']/i, `Expected onload media swap on: ${tag}`);
    }

    assert.ok(
      stylesheetTags.some((tag) => tag.includes('fonts.googleapis.com')),
      'Google Fonts stylesheet should be loaded non-blockingly'
    );
    assert.ok(
      stylesheetTags.some((tag) => tag.includes('cdn.jsdelivr.net/gh/orioncactus/pretendard')),
      'Pretendard CDN stylesheet should be loaded non-blockingly'
    );
  });

  await t.test('public/_headers and server.ts allow https://cdn.jsdelivr.net in both style-src and font-src CSP directives', () => {
    const headers = readWorkspaceFile('public/_headers');
    const serverTs = readWorkspaceFile('server.ts');

    const headersStyleSrc = headers.match(/style-src\s+[^;]+/)?.[0] ?? '';
    const headersFontSrc = headers.match(/font-src\s+[^;]+/)?.[0] ?? '';
    assert.ok(headersStyleSrc.includes('https://cdn.jsdelivr.net'), 'public/_headers style-src must include https://cdn.jsdelivr.net');
    assert.ok(headersFontSrc.includes('https://cdn.jsdelivr.net'), 'public/_headers font-src must include https://cdn.jsdelivr.net');

    const serverStyleSrc = serverTs.match(/"style-src\s+[^"]+"/)?.[0] ?? '';
    const serverFontSrc = serverTs.match(/"font-src\s+[^"]+"/)?.[0] ?? '';
    assert.ok(serverStyleSrc.includes('https://cdn.jsdelivr.net'), 'server.ts style-src must include https://cdn.jsdelivr.net');
    assert.ok(serverFontSrc.includes('https://cdn.jsdelivr.net'), 'server.ts font-src must include https://cdn.jsdelivr.net');
  });

  await t.test('SANITIZER_FORBIDDEN_TAGS and SANITIZER_FORBIDDEN_ATTR block SVG SMIL, foreignObject, and xlink:href vectors', () => {
    for (const tag of ['animate', 'animateMotion', 'animateTransform', 'set', 'foreignObject']) {
      assert.ok(
        SANITIZER_FORBIDDEN_TAGS.includes(tag),
        `SANITIZER_FORBIDDEN_TAGS must include ${tag}`
      );
    }
    assert.ok(
      SANITIZER_FORBIDDEN_ATTR.includes('xlink:href'),
      'SANITIZER_FORBIDDEN_ATTR must include xlink:href'
    );

    setupJsdom();
    const dirtyHtml =
      '<div><p>Safe</p><foreignObject><span>bad</span></foreignObject><animate attributeName="x" /><animateMotion /><animateTransform /><set /><a xlink:href="javascript:alert(1)">link</a></div>';
    const cleanHtml = sanitizeHtml(dirtyHtml);
    assert.ok(cleanHtml.includes('<p>Safe</p>'));
    assert.ok(!/foreignobject|animate|animatemotion|animatetransform|<set\b|xlink:href/i.test(cleanHtml));

    const dirtySvg =
      '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 100 100">' +
      '<foreignObject width="50" height="50"><div>xss</div></foreignObject>' +
      '<animate attributeName="href" to="javascript:alert(1)" />' +
      '<animateMotion path="M0,0 L10,10" />' +
      '<animateTransform type="rotate" />' +
      '<set attributeName="fill" to="red" />' +
      '<use xlink:href="javascript:alert(2)" />' +
      '<rect x="5" y="5" width="40" height="40" />' +
      '</svg>';
    const cleanSvg = sanitizeSvg(dirtySvg);
    assert.ok(cleanSvg.includes('<rect'));
    assert.ok(!/foreignobject|animate|animatemotion|animatetransform|<set\b|xlink:href|javascript:/i.test(cleanSvg));
  });
});
