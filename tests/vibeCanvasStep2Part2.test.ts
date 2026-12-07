import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { JSDOM } from 'jsdom';
import { Editor } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import { Markdown } from 'tiptap-markdown';
import { sanitizeSvg, svgToSafeDataUrl, sanitizeHtml } from '../src/utils/securitySanitizer';
import {
  isSupportedImageFile,
  processImageOrSvgFile,
  processRawSvgMarkup,
} from '../src/utils/imageUploadHelper';
import { renderMarkdownToHtml } from '../src/utils/markdownParser';
import { TiptapImageNode } from '../src/components/editor/TiptapWysiwygEditor';
import {
  IMAGE_MIN_WIDTH_PX,
  IMAGE_WIDTH_PRESETS,
  normalizeImageAlign,
  normalizeImageWidth,
} from '../src/components/editor/ResizableImageNodeView';
import { computeDocumentTextStats } from '../src/components/editor/UnifiedEditor';

const readWorkspaceFile = (relPath: string): string =>
  fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf-8');

const setupJsdom = () => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>');
  (globalThis as any).window = dom.window;
  (globalThis as any).document = dom.window.document;
  (globalThis as any).HTMLElement = dom.window.HTMLElement;
  (globalThis as any).Node = dom.window.Node;
  (globalThis as any).DOMParser = dom.window.DOMParser;
  (globalThis as any).XMLSerializer = dom.window.XMLSerializer;
  (globalThis as any).requestAnimationFrame = (cb: () => void) => setTimeout(cb, 0);
  (globalThis as any).cancelAnimationFrame = (id: any) => clearTimeout(id);
  return dom;
};

test('Vibe Canvas Step 2 Part 2 — External SVG / Image Insertion & Interactive Resizing', async (t) => {
  await t.test('sanitizeSvg strips scripts, event handlers, foreignObject, SMIL, and unsafe URIs while keeping vector geometry', () => {
    setupJsdom();
    const dirtySvg = `<?xml version="1.0"?>
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 80" onload="alert(1)">
        <defs>
          <linearGradient id="g1"><stop offset="0%" stop-color="#38BDF8"/></linearGradient>
        </defs>
        <script>alert("xss")</script>
        <foreignObject width="100" height="50"><body xmlns="http://www.w3.org/1999/xhtml"><iframe src="https://evil.test"></iframe></body></foreignObject>
        <style>@import url("https://evil.test/a.css");</style>
        <animate attributeName="href" to="javascript:alert(1)" />
        <rect x="10" y="10" width="100" height="60" fill="url(#g1)" onclick="alert(2)" />
        <circle cx="60" cy="40" r="15" style="fill: url(https://evil.test/x); stroke: #fff;" />
        <use href="javascript:alert(3)" />
        <use href="#g1" />
      </svg>`;

    const clean = sanitizeSvg(dirtySvg);
    assert.ok(clean.includes('<svg'));
    assert.ok(clean.includes('<rect'));
    assert.ok(clean.includes('<circle'));
    assert.ok(clean.includes('url(#g1)'));
    assert.equal(clean.includes('<script'), false);
    assert.equal(clean.includes('foreignObject'), false);
    assert.equal(clean.includes('foreignobject'), false);
    assert.equal(clean.includes('<iframe'), false);
    assert.equal(clean.includes('<style'), false);
    assert.equal(clean.includes('<animate'), false);
    assert.equal(clean.includes('onload'), false);
    assert.equal(clean.includes('onclick'), false);
    assert.equal(clean.includes('javascript:'), false);
    assert.equal(clean.includes('evil.test'), false);

    const dataUrl = svgToSafeDataUrl(dirtySvg);
    assert.ok(dataUrl?.startsWith('data:image/svg+xml;base64,'));

    assert.equal(sanitizeSvg('<div>not an svg</div>'), '');
  });

  await t.test('imageUploadHelper validates extensions, processes SVG files safely, and converts clipboard SVG markup', async () => {
    setupJsdom();
    const pngFile = new File([new Uint8Array([137, 80, 78, 71])], 'photo.png', { type: 'image/png' });
    const jpgFile = new File([new Uint8Array([255, 216, 255])], 'shot.jpg', { type: 'image/jpeg' });
    const webpFile = new File([new Uint8Array([82, 73, 70, 70])], 'pic.webp', { type: 'image/webp' });
    const svgFile = new File(
      ['<svg viewBox="0 0 100 100"><script>evil()</script><circle cx="50" cy="50" r="40" fill="#38BDF8"/></svg>'],
      'icon.svg',
      { type: 'image/svg+xml' }
    );
    const badFile = new File(['<html></html>'], 'malicious.html', { type: 'text/html' });

    assert.equal(isSupportedImageFile(pngFile), true);
    assert.equal(isSupportedImageFile(jpgFile), true);
    assert.equal(isSupportedImageFile(webpFile), true);
    assert.equal(isSupportedImageFile(svgFile), true);
    assert.equal(isSupportedImageFile(badFile), false);

    const processedSvg = await processImageOrSvgFile(svgFile);
    assert.equal(processedSvg.isSvg, true);
    assert.equal(processedSvg.alt, 'icon');
    assert.equal(processedSvg.defaultWidth, '320px');
    assert.ok(processedSvg.src.startsWith('data:image/svg+xml;base64,'));
    const decodedSvg = Buffer.from(
      processedSvg.src.replace('data:image/svg+xml;base64,', ''),
      'base64'
    ).toString('utf-8');
    assert.equal(decodedSvg.includes('<script'), false);
    assert.ok(decodedSvg.includes('<circle'));

    const rawSvgAsset = processRawSvgMarkup(
      '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="100"><rect width="200" height="100" /></svg>'
    );
    assert.ok(rawSvgAsset);
    assert.equal(rawSvgAsset?.defaultWidth, null);

    await assert.rejects(() => processImageOrSvgFile(badFile));
  });

  await t.test('ResizableImageNodeView exposes selection outline, left/right resize handles (120px to 100%), and floating micro-bar controls', () => {
    const src = readWorkspaceFile('src/components/editor/ResizableImageNodeView.tsx');
    assert.ok(src.includes('ring-1 ring-[var(--accent-primary)]/60'));
    assert.ok(src.includes('resizable-image-micro-bar'));
    assert.ok(src.includes('<span>좌측</span>'));
    assert.ok(src.includes('<span>가운데</span>'));
    assert.ok(src.includes('<span>우측</span>'));
    assert.deepEqual([...IMAGE_WIDTH_PRESETS], ['25%', '50%', '75%', '100%']);
    assert.equal(IMAGE_MIN_WIDTH_PX, 120);
    assert.ok(src.includes("startResize('left'"));
    assert.ok(src.includes("startResize('right'"));
    assert.ok(src.includes('deleteNode?.()'));

    assert.equal(normalizeImageWidth('80px'), '120px');
    assert.equal(normalizeImageWidth('420'), '420px');
    assert.equal(normalizeImageWidth('50%'), '50%');
    assert.equal(normalizeImageWidth('120%'), '100%');
    assert.equal(normalizeImageAlign('center'), 'center');
    assert.equal(normalizeImageAlign('right'), 'right');
    assert.equal(normalizeImageAlign('invalid'), 'left');
  });

  await t.test('TiptapWysiwygEditor and UnifiedEditor wire Slash commands, toolbar icons, clipboard paste, and text stats exclusion', () => {
    const tiptapSrc = readWorkspaceFile('src/components/editor/TiptapWysiwygEditor.tsx');
    assert.ok(tiptapSrc.includes("label: '도형 캔버스'"));
    assert.ok(tiptapSrc.includes("label: '이미지 / SVG 삽입'"));
    assert.ok(tiptapSrc.includes("'도형'"));
    assert.ok(tiptapSrc.includes("'diagram'"));
    assert.ok(tiptapSrc.includes("'shape'"));
    assert.ok(tiptapSrc.includes("'이미지'"));
    assert.ok(tiptapSrc.includes("'svg'"));
    assert.ok(tiptapSrc.includes("'image'"));
    assert.ok(tiptapSrc.includes('handlePaste:'));
    assert.ok(tiptapSrc.includes('handleDrop:'));
    assert.ok(tiptapSrc.includes('ReactNodeViewRenderer(ResizableImageNodeView)'));
    assert.ok(tiptapSrc.includes('openImagePicker'));

    const unifiedSrc = readWorkspaceFile('src/components/editor/UnifiedEditor.tsx');
    assert.ok(unifiedSrc.includes('id="vibe-insert-diagram-btn"'));
    assert.ok(unifiedSrc.includes('title="도형 캔버스 삽입"'));
    assert.ok(unifiedSrc.includes('<Shapes className="w-3.5 h-3.5" strokeWidth={1.75} />'));
    assert.ok(unifiedSrc.includes('id="vibe-insert-image-btn"'));
    assert.ok(unifiedSrc.includes('title="이미지 / 외부 SVG 삽입"'));
    assert.ok(unifiedSrc.includes('<ImagePlus className="w-3.5 h-3.5" strokeWidth={1.75} />'));

    const mdWithResizedImg =
      '본문 텍스트\n\n<img src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAAB" alt="테스트" width="50%" align="center" style="width: 50%; display: block; margin-left: auto; margin-right: auto;" />\n\n마무리';
    const stats = computeDocumentTextStats(mdWithResizedImg);
    assert.equal(stats.wordCount, 3); // 본문, 텍스트, 마무리
  });

  await t.test('Tiptap image node round-trips alignment, preset/custom widths, and SVG data URIs cleanly', () => {
    setupJsdom();
    const svgDataUrl = svgToSafeDataUrl(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 40"><rect width="80" height="40" fill="#34D399"/></svg>'
    );
    assert.ok(svgDataUrl);

    const editor = new Editor({
      extensions: [StarterKit, TiptapImageNode, Markdown.configure({ html: true })],
      content: '<p>상단</p>',
    });

    editor.commands.focus('end');
    const inserted = (editor.chain().focus() as any)
      .setResizableImage({
        src: svgDataUrl,
        alt: '벡터 다이어그램',
        width: '50%',
        align: 'center',
      })
      .run();
    assert.equal(inserted, true);

    const md = (editor.storage as any).markdown.getMarkdown();
    assert.ok(md.includes('<img '));
    assert.ok(md.includes('width="50%"'));
    assert.ok(md.includes('align="center"'));
    assert.ok(md.includes('data:image/svg+xml;base64,'));

    // Verify sanitizeHtml preserves width/align/style and data:image/svg+xml URI
    const sanitized = sanitizeHtml(md);
    assert.ok(sanitized.includes('data:image/svg+xml;base64,'));

    // Round-trip through renderMarkdownToHtml -> fresh Editor
    const html = renderMarkdownToHtml(md)
      .replace(/^<div class="markdown-body[^"]*">([\s\S]*)<\/div>$/i, '$1')
      .replace(/<p\b[^>]*>\s*<\/p>/gi, '');

    const editor2 = new Editor({
      extensions: [StarterKit, TiptapImageNode, Markdown.configure({ html: true })],
      content: html,
    });

    const imgNode = (editor2.getJSON().content || []).find((n: any) => n.type === 'image');
    assert.ok(imgNode);
    assert.equal(imgNode?.attrs?.alt, '벡터 다이어그램');
    assert.equal(imgNode?.attrs?.width, '50%');
    assert.equal(imgNode?.attrs?.align, 'center');
    assert.ok(String(imgNode?.attrs?.src || '').startsWith('data:image/svg+xml;base64,'));

    // Default left/auto image still serializes as clean Markdown ![alt](src)
    const editor3 = new Editor({
      extensions: [StarterKit, TiptapImageNode, Markdown.configure({ html: true })],
      content: '',
    });
    (editor3.chain().focus() as any)
      .setResizableImage({
        src: 'data:image/png;base64,AAAA',
        alt: '필기',
        width: null,
        align: 'left',
      })
      .run();
    const plainMd = (editor3.storage as any).markdown.getMarkdown();
    assert.ok(plainMd.includes('![필기](data:image/png;base64,AAAA)'));

    editor.destroy();
    editor2.destroy();
    editor3.destroy();
  });
});
