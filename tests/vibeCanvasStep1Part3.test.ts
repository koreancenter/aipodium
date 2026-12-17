import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { JSDOM } from 'jsdom';
import { Editor } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import { Markdown } from 'tiptap-markdown';
import { renderMarkdownToHtml } from '../src/utils/markdownParser';
import { TiptapCalloutNode, TiptapPageBreakNode } from '../src/components/editor/TiptapWysiwygEditor';

const readWorkspaceFile = (relPath: string): string =>
  fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf-8');

const setupJsdom = () => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>');
  (globalThis as any).window = dom.window;
  (globalThis as any).document = dom.window.document;
  (globalThis as any).HTMLElement = dom.window.HTMLElement;
  (globalThis as any).Node = dom.window.Node;
  (globalThis as any).NodeFilter = dom.window.NodeFilter;
  (globalThis as any).requestAnimationFrame = (cb: () => void) => setTimeout(cb, 0);
  (globalThis as any).cancelAnimationFrame = (id: any) => clearTimeout(id);
  return dom;
};

test('Vibe Canvas Step 1 Part 3 — Editorial Callout Box & Page Break', async (t) => {
  await t.test('TiptapWysiwygEditor registers Callout & PageBreak Slash commands and custom nodes', () => {
    const src = readWorkspaceFile('src/components/editor/TiptapWysiwygEditor.tsx');
    const pageBreakSrc = readWorkspaceFile('src/components/editor/extensions/pageBreakNode.ts');
    assert.ok(src.includes('TiptapCalloutNode'));
    assert.ok(src.includes("name: 'callout'"));
    assert.ok(src.includes("label: '콜아웃 박스'"));
    assert.ok(src.includes("'콜아웃'"));
    assert.ok(src.includes("'callout'"));
    assert.ok(src.includes('my-3 px-4 py-3 rounded-xl border border-white/[0.08] bg-white/[0.03] flex gap-3 items-start'));
    assert.ok(src.includes('border-l-[var(--accent-primary)]'));

    assert.ok(src.includes('TiptapPageBreakNode'));
    assert.ok(pageBreakSrc.includes("name: 'pageBreak'"));
    assert.ok(src.includes("label: '페이지 나누기'"));
    assert.ok(src.includes("'페이지'"));
    assert.ok(src.includes("'pagebreak'"));
    assert.ok(pageBreakSrc.includes('--- 다음 페이지 ---'));
  });

  await t.test('index.css defines @media print { page-break-after: always } for .vibe-page-break', () => {
    const css = readWorkspaceFile('src/index.css');
    assert.match(css, /@media\s+print\s*\{[\s\S]*?\.vibe-page-break[\s\S]*?page-break-after:\s*always/);
  });

  await t.test('markdownParser renders [!NOTE], [!TIP], [!WARNING] and page-break cleanly through DOMPurify', () => {
    const md = [
      '> [!NOTE]',
      '> 중요한 **안내** 문장입니다.',
      '',
      '> [!TIP]',
      '> 유용한 팁입니다.',
      '',
      '> [!WARNING]',
      '> 주의가 필요합니다.',
      '',
      '<div class="vibe-page-break"></div>',
    ].join('\n');

    const html = renderMarkdownToHtml(md);
    assert.ok(html.includes('vibe-callout-info'));
    assert.ok(html.includes('vibe-callout-tip'));
    assert.ok(html.includes('vibe-callout-warning'));
    assert.ok(html.includes('vibe-callout-body'));
    assert.ok(html.includes('중요한'));
    assert.ok(html.includes('vibe-page-break'));
    assert.ok(html.includes('--- 다음 페이지 ---'));
  });

  await t.test('Tiptap Callout & PageBreak round-trip cleanly between HTML, ProseMirror JSON, and Markdown', () => {
    setupJsdom();
    const mdInput = [
      '도입 문단입니다.',
      '',
      '> [!NOTE]',
      '> 첫 번째 **강조** 문단입니다.',
      '>',
      '> 두 번째 문단입니다.',
      '',
      '> [!TIP]',
      '> 유용한 팁 내용입니다.',
      '',
      '> [!WARNING]',
      '> 주의 사항 내용입니다.',
      '',
      '<div class="vibe-page-break"></div>',
      '',
      '다음 페이지 본문입니다.',
    ].join('\n');

    const html = renderMarkdownToHtml(mdInput)
      .replace(/^<div class="markdown-body[^"]*">([\s\S]*)<\/div>$/i, '$1')
      .replace(/<p\b[^>]*>\s*<\/p>/gi, '');

    const editor = new Editor({
      extensions: [
        StarterKit,
        TiptapCalloutNode,
        TiptapPageBreakNode,
        Markdown.configure({ html: true }),
      ],
      content: html,
    });

    const json = editor.getJSON();
    const callouts = (json.content || []).filter((n: any) => n.type === 'callout');
    assert.equal(callouts.length, 3);
    assert.equal(callouts[0].attrs?.variant, 'info');
    assert.equal(callouts[1].attrs?.variant, 'tip');
    assert.equal(callouts[2].attrs?.variant, 'warning');
    assert.equal(callouts[0].content?.length, 2);

    const pageBreaks = (json.content || []).filter((n: any) => n.type === 'pageBreak');
    assert.equal(pageBreaks.length, 1);

    const serializedMd = (editor.storage as any).markdown.getMarkdown();
    assert.ok(serializedMd.includes('> [!NOTE]\n> 첫 번째 **강조** 문단입니다.\n>\n> 두 번째 문단입니다.'));
    assert.ok(serializedMd.includes('> [!TIP]\n> 유용한 팁 내용입니다.'));
    assert.ok(serializedMd.includes('> [!WARNING]\n> 주의 사항 내용입니다.'));
    assert.ok(serializedMd.includes('<div class="vibe-page-break"></div>'));
    assert.ok(serializedMd.includes('다음 페이지 본문입니다.'));

    editor.destroy();
  });

  await t.test('Tiptap setCallout, setPageBreak commands and raw pasted Markdown alert updateDOM work cleanly', () => {
    setupJsdom();
    const editor = new Editor({
      extensions: [
        StarterKit,
        TiptapCalloutNode,
        TiptapPageBreakNode,
        Markdown.configure({ html: true, transformPastedText: true }),
      ],
      content: '<p></p>',
    });

    const okCallout = (editor.chain().focus() as any).setCallout({ variant: 'info' }).run();
    assert.equal(okCallout, true);
    editor.commands.insertContent('콜아웃 본문');
    assert.ok((editor.storage as any).markdown.getMarkdown().includes('> [!NOTE]\n> 콜아웃 본문'));

    // Exit callout cleanly and insert pageBreak
    editor.commands.focus('end');
    editor.commands.setContent('<p>페이지 1</p>', { emitUpdate: false });
    editor.commands.focus('end');
    const okPageBreak = (editor.chain().focus() as any).setPageBreak().run();
    assert.equal(okPageBreak, true);
    editor.commands.insertContent('페이지 2');
    const mdAfterBreak = (editor.storage as any).markdown.getMarkdown();
    assert.ok(mdAfterBreak.includes('페이지 1'));
    assert.ok(mdAfterBreak.includes('<div class="vibe-page-break"></div>'));
    assert.ok(mdAfterBreak.includes('페이지 2'));

    // Test raw Markdown parsing via tiptap-markdown's updateDOM hook
    editor.commands.setContent('> [!TIP]\n> 붙여넣은 **팁**입니다.');
    const pastedJson = editor.getJSON();
    const tipCallout = (pastedJson.content || []).find((n: any) => n.type === 'callout');
    assert.ok(tipCallout);
    assert.equal(tipCallout?.attrs?.variant, 'tip');
    assert.ok((editor.storage as any).markdown.getMarkdown().includes('> [!TIP]\n> 붙여넣은 **팁**입니다.'));

    editor.destroy();
  });

  await t.test('callout prefix removal preserves nested formatting and removes a following break', () => {
    const dom = setupJsdom();
    const editor = new Editor({
      extensions: [StarterKit, TiptapCalloutNode, Markdown.configure({ html: true })],
      content: '<p></p>',
    });
    const storage = editor.storage as typeof editor.storage & {
      callout: { markdown: { parse: { updateDOM: (element: HTMLElement) => void } } };
    };
    const container = dom.window.document.createElement('div');
    const blockquote = dom.window.document.createElement('blockquote');
    const paragraph = dom.window.document.createElement('p');
    const prefix = dom.window.document.createElement('span');
    const inner = dom.window.document.createElement('strong');
    prefix.append(' [!T');
    inner.textContent = 'IP] ';
    prefix.append(inner);
    const body = dom.window.document.createElement('em');
    body.textContent = 'formatted content';
    paragraph.append(prefix, dom.window.document.createElement('br'), body);
    blockquote.append(paragraph);
    container.append(blockquote);

    storage.callout.markdown.parse.updateDOM(container);
    assert.equal(container.querySelector('[data-callout]')?.getAttribute('data-callout'), 'tip');
    assert.equal(container.textContent, 'formatted content');
    assert.equal(container.querySelector('em')?.textContent, 'formatted content');
    assert.equal(container.querySelector('br'), null);

    const sameLine = dom.window.document.createElement('blockquote');
    const sameLineParagraph = dom.window.document.createElement('p');
    sameLineParagraph.append('[!NOTE] ', dom.window.document.createElement('strong'));
    sameLineParagraph.lastElementChild!.textContent = 'same-line content';
    sameLine.append(sameLineParagraph);
    const ordinary = dom.window.document.createElement('blockquote');
    ordinary.append(dom.window.document.createElement('p'));
    ordinary.firstElementChild!.textContent = 'ordinary quote';
    container.append(sameLine, ordinary);
    storage.callout.markdown.parse.updateDOM(container);
    assert.equal(container.querySelector('[data-callout="info"] strong')?.textContent, 'same-line content');
    assert.equal(container.querySelector('blockquote')?.textContent, 'ordinary quote');
    editor.destroy();
    dom.window.close();
  });
});
