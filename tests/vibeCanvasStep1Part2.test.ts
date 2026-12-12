import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { Editor } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import { Markdown } from 'tiptap-markdown';
import { JSDOM } from 'jsdom';
import { renderMarkdownToHtml } from '../src/utils/markdownParser';
import { DOCUMENT_SKY_COLOR } from '../src/config/documentColors';

const readWorkspaceFile = (relPath: string): string =>
  fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf-8');

test('Vibe Canvas Step 1 Part 2 — Paragraph Alignment, Text Color & Highlight', async (t) => {
  await t.test('TiptapWysiwygEditor defines TiptapTextAlignExtension, TiptapTextColorMark, and TiptapTextHighlightMark', () => {
    const src = readWorkspaceFile('src/components/editor/TiptapWysiwygEditor.tsx');
    assert.ok(src.includes('TiptapTextAlignExtension'));
    assert.ok(src.includes("types: ['heading', 'paragraph']"));
    assert.ok(src.includes('setTextAlign'));
    assert.ok(src.includes('TiptapTextColorMark'));
    assert.ok(src.includes('setTextColor'));
    assert.ok(src.includes('TiptapTextHighlightMark'));
    assert.ok(src.includes('setTextHighlight'));
    assert.ok(src.includes("textAlign: activeAlign"));
    assert.ok(src.includes("textColor: (currentEditor.getAttributes('textColor')?.color as string) || null"));
    assert.ok(src.includes("textHighlight: (currentEditor.getAttributes('textHighlight')?.color as string) || null"));
  });

  await t.test('UnifiedEditor renders compact 3-icon alignment group and curated color/highlight popover', () => {
    const src = readWorkspaceFile('src/components/editor/UnifiedEditor.tsx');
    assert.match(src, /import\s*\{[^}]*AlignLeft[^}]*AlignCenter[^}]*AlignRight[^}]*Highlighter[^}]*\}\s*from\s*'lucide-react'/);
    assert.ok(src.includes('id="vibe-align-left-btn"'));
    assert.ok(src.includes('id="vibe-align-center-btn"'));
    assert.ok(src.includes('id="vibe-align-right-btn"'));
    assert.ok(src.includes("activeFormats.textAlign === 'left'"));
    assert.ok(src.includes("activeFormats.textAlign === 'center'"));
    assert.ok(src.includes("activeFormats.textAlign === 'right'"));

    assert.ok(src.includes('id="vibe-color-highlight-trigger"'));
    assert.ok(src.includes('id="vibe-color-highlight-popover"'));
    assert.ok(src.includes('bg-[var(--bg-elevated)]/95 backdrop-blur-xl border border-white/[0.08] rounded-xl p-2.5 shadow-2xl'));

    // 6 curated text colors
    assert.ok(src.includes("value: 'inherit'"));
    assert.ok(src.includes("value: '#94A3B8'"));
    assert.ok(src.includes('value: DOCUMENT_SKY_COLOR'));
    assert.equal(DOCUMENT_SKY_COLOR, '#38BDF8');
    assert.ok(src.includes("value: '#34D399'"));
    assert.ok(src.includes("value: '#FBBF24'"));
    assert.ok(src.includes("value: '#FB7185'"));

    // 5 subtle editorial highlights
    assert.ok(src.includes("value: 'none'"));
    assert.ok(src.includes("value: 'rgba(56, 189, 248, 0.18)'"));
    assert.ok(src.includes("value: 'rgba(52, 211, 153, 0.18)'"));
    assert.ok(src.includes("value: 'rgba(251, 191, 36, 0.20)'"));
    assert.ok(src.includes("value: 'rgba(251, 113, 133, 0.18)'"));
  });

  await t.test('markdownParser renders aligned HTML headings cleanly without wrapping in empty <p> tags', () => {
    const html = renderMarkdownToHtml('<h2 style="text-align: center;">가운데 제목</h2>');
    assert.ok(html.includes('<h2 style="text-align: center;">가운데 제목</h2>'));
    assert.equal(html.includes('<p></p>'), false);
  });

  await t.test('round-trip sanity: color span and highlight mark survive renderMarkdownToHtml and DOMPurify', () => {
    const md = '일반 문장 <span style="color: #38BDF8">스카이</span> 및 <mark style="background-color: rgba(52, 211, 153, 0.18)" class="vibe-highlight-mark">민트</mark>';
    const html = renderMarkdownToHtml(md);
    assert.ok(html.includes('#38BDF8') || html.includes('rgb(56, 189, 248)'));
    assert.ok(html.includes('rgba(52, 211, 153, 0.18)'));
    assert.ok(html.includes('<mark'));

    // Ensure JSDOM + Tiptap core smoke compatibility
    const dom = new JSDOM('<!DOCTYPE html><html><body></body></html>');
    (globalThis as any).window = dom.window;
    (globalThis as any).document = dom.window.document;
    (globalThis as any).Node = dom.window.Node;
    const editor = new Editor({
      extensions: [StarterKit, Markdown.configure({ html: true })],
      content: '<p>Test</p>',
    });
    assert.ok(editor.getHTML().includes('<p>Test</p>'));
    editor.destroy();
  });
});
