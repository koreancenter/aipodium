import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { Editor } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import { TaskList } from '@tiptap/extension-task-list';
import { TaskItem } from '@tiptap/extension-task-item';
import { Markdown } from 'tiptap-markdown';
import { JSDOM } from 'jsdom';
import { renderMarkdownToHtml } from '../src/utils/markdownParser';
import {
  TiptapIndentExtension,
  TiptapTextAlignExtension,
} from '../src/components/editor/TiptapWysiwygEditor';
import {
  VIBE_LINE_HEIGHT_PRESETS,
  VIBE_LINE_HEIGHT_STORAGE_KEY,
} from '../src/components/editor/UnifiedEditor';

const readWorkspaceFile = (relPath: string): string =>
  fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf-8');

function ensureDom() {
  const dom = new JSDOM('<!DOCTYPE html><html><body></body></html>');
  (globalThis as any).window = dom.window;
  (globalThis as any).document = dom.window.document;
  (globalThis as any).Node = dom.window.Node;
  (globalThis as any).HTMLElement = dom.window.HTMLElement;
}

test('Word Processor Enhancements — Indentation (0..6, Tab/Shift-Tab) & Line-Height Selector', async (t) => {
  await t.test('TiptapIndentExtension indents/outdents paragraphs & headings (0..6, 2rem step) and round-trips Markdown', () => {
    ensureDom();
    const editor = new Editor({
      extensions: [
        StarterKit,
        TaskList,
        TaskItem.configure({ nested: true }),
        TiptapTextAlignExtension,
        TiptapIndentExtension,
        Markdown.configure({ html: true }),
      ],
      content: '<h2>소제목</h2><p>본문 문단</p>',
    });

    // Cursor in paragraph
    editor.commands.setTextSelection(8);
    assert.equal((editor.commands as any).increaseIndent(), true);
    assert.equal(editor.getAttributes('paragraph').indent, 1);
    assert.ok(editor.getHTML().includes('margin-left: 2rem'));

    // Increase up to max level 6, clamping thereafter
    for (let i = 0; i < 8; i++) {
      (editor.commands as any).increaseIndent();
    }
    assert.equal(editor.getAttributes('paragraph').indent, 6);
    assert.ok(editor.getHTML().includes('margin-left: 12rem'));

    // Outdent down by 4 -> level 2 (4rem)
    for (let i = 0; i < 4; i++) {
      (editor.commands as any).decreaseIndent();
    }
    assert.equal(editor.getAttributes('paragraph').indent, 2);
    assert.ok(editor.getHTML().includes('margin-left: 4rem'));

    // Also indent & center-align heading cleanly together
    editor.commands.setTextSelection(2);
    (editor.commands as any).setTextAlign('center');
    (editor.commands as any).increaseIndent();
    assert.equal(editor.getAttributes('heading').textAlign, 'center');
    assert.equal(editor.getAttributes('heading').indent, 1);

    const md = (editor.storage as any).markdown.getMarkdown();
    assert.ok(md.includes('text-align: center'), 'Markdown preserves text-align');
    assert.ok(md.includes('margin-left: 2rem'), 'Markdown preserves heading indent');
    assert.ok(md.includes('margin-left: 4rem'), 'Markdown preserves paragraph indent');

    // Round-trip back through renderMarkdownToHtml (DOMPurify strips data-* and keeps style)
    const sanitizedHtml = renderMarkdownToHtml(md);
    const reloaded = new Editor({
      extensions: [
        StarterKit,
        TiptapTextAlignExtension,
        TiptapIndentExtension,
        Markdown.configure({ html: true }),
      ],
      content: sanitizedHtml,
    });
    reloaded.commands.setTextSelection(2);
    assert.equal(reloaded.getAttributes('heading').textAlign, 'center');
    assert.equal(reloaded.getAttributes('heading').indent, 1);
    reloaded.commands.setTextSelection(8);
    assert.equal(reloaded.getAttributes('paragraph').indent, 2);

    editor.destroy();
    reloaded.destroy();
  });

  await t.test('TiptapIndentExtension guards Tab / Shift-Tab inside lists and when slash menu is open', () => {
    ensureDom();
    let slashOpen = false;
    const editor = new Editor({
      extensions: [
        StarterKit,
        TaskList,
        TaskItem.configure({ nested: true }),
        TiptapIndentExtension.configure({
          isSlashMenuOpen: () => slashOpen,
        }),
      ],
      content: '<p>일반 문단</p><ul><li><p>목록 항목</p></li></ul>',
    });

    const shortcuts = TiptapIndentExtension.config.addKeyboardShortcuts!.call({
      editor,
      options: { isSlashMenuOpen: () => slashOpen },
    } as any);

    // Regular paragraph -> Tab indents, Shift-Tab outdents
    editor.commands.setTextSelection(2);
    assert.equal(shortcuts.Tab(), true);
    assert.equal(editor.getAttributes('paragraph').indent, 1);
    assert.equal(shortcuts['Shift-Tab'](), true);
    assert.equal(editor.getAttributes('paragraph').indent, 0);

    // Slash menu open -> Tab / Shift-Tab returns false and does not indent
    slashOpen = true;
    assert.equal(shortcuts.Tab(), false);
    assert.equal(editor.getAttributes('paragraph').indent, 0);
    slashOpen = false;

    // Inside bullet list -> Tab / Shift-Tab returns false (lets list nesting handle it) and command skips list paragraphs
    editor.commands.setTextSelection(11);
    assert.equal(shortcuts.Tab(), false);
    assert.equal((editor.commands as any).increaseIndent(), false);
    assert.equal(editor.getAttributes('paragraph').indent, 0);

    editor.destroy();
  });

  await t.test('UnifiedEditor exposes IndentIncrease/IndentDecrease and Line-Height dropdown (1.45/1.7/1.95)', () => {
    assert.deepEqual(
      VIBE_LINE_HEIGHT_PRESETS.map((p) => ({ value: p.value, label: p.label })),
      [
        { value: 1.45, label: '조밀' },
        { value: 1.7, label: '표준' },
        { value: 1.95, label: '여유' },
      ]
    );
    assert.equal(VIBE_LINE_HEIGHT_STORAGE_KEY, 'aipodium_vibe_line_height');

    const unifiedSrc = readWorkspaceFile('src/components/editor/UnifiedEditor.tsx');
    assert.match(unifiedSrc, /import\s*\{[^}]*IndentIncrease[^}]*IndentDecrease[^}]*\}\s*from\s*'lucide-react'/);
    assert.ok(unifiedSrc.includes('id="vibe-line-height-control"'));
    assert.ok(unifiedSrc.includes('id="vibe-line-height-trigger"'));
    assert.ok(unifiedSrc.includes('id="vibe-indent-decrease-btn"'));
    assert.ok(unifiedSrc.includes('id="vibe-indent-increase-btn"'));
    assert.ok(unifiedSrc.includes("handleApplyFormat('outdent')"));
    assert.ok(unifiedSrc.includes("handleApplyFormat('indent')"));
    assert.ok(unifiedSrc.includes('increaseIndent().run()'));
    assert.ok(unifiedSrc.includes('decreaseIndent().run()'));

    const tiptapSrc = readWorkspaceFile('src/components/editor/TiptapWysiwygEditor.tsx');
    assert.ok(tiptapSrc.includes('margin-left: ${level * 2}rem'));
    assert.ok(tiptapSrc.includes("case 'indent':"));
    assert.ok(tiptapSrc.includes("case 'outdent':"));
  });
});
