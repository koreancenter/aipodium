import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { normalizeUnifiedEditorMode } from '../src/components/editor/UnifiedEditor';

const readWorkspaceFile = (relPath: string): string =>
  fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf-8');

test('Editor Mode Differentiation — Mode A (위지윅 에디터) vs. Mode B (바이브 캔버스)', async (t) => {
  await t.test('normalizeUnifiedEditorMode normalizes legacy and current view modes cleanly', () => {
    assert.equal(normalizeUnifiedEditorMode(undefined), 'wysiwyg');
    assert.equal(normalizeUnifiedEditorMode('wysiwyg'), 'wysiwyg');
    assert.equal(normalizeUnifiedEditorMode('vibe'), 'vibe-canvas');
    assert.equal(normalizeUnifiedEditorMode('vibe-canvas'), 'vibe-canvas');
    assert.equal(normalizeUnifiedEditorMode('edit'), 'edit');
    assert.equal(normalizeUnifiedEditorMode('markdown'), 'wysiwyg');
    assert.equal(normalizeUnifiedEditorMode('split'), 'wysiwyg');
    assert.equal(normalizeUnifiedEditorMode('preview'), 'preview');
  });

  await t.test('types.ts defines EditorViewMode and supports vibe-canvas and markdown in ChatSession.editorTab', () => {
    const typesSrc = readWorkspaceFile('src/types.ts');
    assert.ok(typesSrc.includes("export type EditorViewMode = 'wysiwyg' | 'vibe-canvas' | 'markdown';"));
    assert.ok(typesSrc.includes("'wysiwyg' | 'vibe-canvas' | 'markdown' | 'edit' | 'split' | 'preview'"));
  });

  await t.test('UnifiedEditor gates heavy word-processor controls and status footer behind isVibeCanvasMode', () => {
    const src = readWorkspaceFile('src/components/editor/UnifiedEditor.tsx');

    // Mode flags
    assert.ok(src.includes("const isRichTextMode = internalMode === 'wysiwyg' || internalMode === 'vibe-canvas';"));
    assert.ok(src.includes("const isVibeCanvasMode = internalMode === 'vibe-canvas';"));

    // Controlled fullscreen does not apply fixed inset-0 overlay so side rails & TopMenuBar remain clickable
    assert.ok(src.includes('const shouldUseOverlayFullscreen = !onToggleFullscreen && internalFullscreen;'));
    assert.ok(!src.includes('activeFullscreen\n          ? \'fixed inset-0 z-50'));

    // Mode B controls gated by isVibeCanvasMode
    const typographyBlockStart = src.indexOf('{isVibeCanvasMode && (');
    assert.ok(typographyBlockStart > -1, 'Expected isVibeCanvasMode gating for typography controls');
    assert.ok(src.indexOf('id="vibe-font-family-dropdown"') > typographyBlockStart);
    assert.ok(src.indexOf('id="vibe-font-size-control"') > typographyBlockStart);

    // Essential Mode A note controls remain available without isVibeCanvasMode gate
    for (const action of ["'undo'", "'redo'", "'h1'", "'h2'", "'h3'", "'bold'", "'italic'", "'strike'", "'code'", "'bullet'", "'number'", "'task'", "'quote'", "'table'"]) {
      assert.ok(src.includes(`handleApplyFormat(${action})`), `Missing quick-note control: ${action}`);
    }

    // Heavy controls explicitly sit inside isVibeCanvasMode conditional blocks
    assert.match(src, /\{isVibeCanvasMode && \([\s\S]*?id="vibe-color-highlight-trigger"[\s\S]*?id="vibe-align-left-btn"[\s\S]*?id="vibe-align-center-btn"[\s\S]*?id="vibe-align-right-btn"/);
    assert.match(src, /\{isVibeCanvasMode && \([\s\S]*?id="vibe-insert-diagram-btn"[\s\S]*?id="vibe-insert-image-btn"/);
    assert.match(src, /\{isVibeCanvasMode && \(\s*<button\s+id="editor-canvas-width-toggle"/);
    assert.match(src, /\{isVibeCanvasMode && colorPopoverOpen && \(/);
    assert.match(src, /\{isVibeCanvasMode && \(\s*<footer\s+id="vibe-canvas-status-footer"/);

    // Two-way pure Korean mode switcher ('대화 에디터' vs '바이브 캔버스', no Markdown viewer)
    assert.ok(src.includes('title={et.wysiwyg}'));
    assert.ok(src.includes('title="바이브 캔버스"'));
    assert.ok(!src.includes('title="마크다운 소스"'));
  });

  await t.test('TopMenuBar View menu maps wysiwyg, vibe-canvas, markdown, and split cleanly', () => {
    const menuSrc = readWorkspaceFile('src/components/TopMenuBar.tsx');
    assert.ok(menuSrc.includes("{ id: 'wysiwyg', label: t.wysiwygEditor }"));
    assert.ok(menuSrc.includes("{ id: 'vibe-canvas', label: t.vibeCanvas }"));
    assert.ok(menuSrc.includes("{ id: 'markdown', label: t.markdownEditor }"));
    assert.ok(menuSrc.includes("{ id: 'split', label: t.splitEditor }"));
    assert.ok(menuSrc.includes("editorTab === 'vibe'"));
    assert.ok(menuSrc.includes("editorTab === 'edit'"));
  });

  await t.test('App.tsx auto-collapses both sidebars on entering vibe-canvas, preserves manual override, and routes rich-text commands', () => {
    const appSrc = readWorkspaceFile('src/App.tsx');

    // Handler exists and collapses left + right panels on vibe-canvas only
    assert.match(
      appSrc,
      /const handleSelectEditorViewMode = useCallback\([\s\S]*?if \(normalizedMode === 'vibe-canvas'\) \{\s*setIsSection1Collapsed\(true\);\s*setIsSection3Collapsed\(true\);\s*\}/
    );

    // Wired to both TopMenuBar and UnifiedEditor
    assert.ok(appSrc.includes('onUpdateSessionEditorTab={handleSelectEditorViewMode}'));
    assert.ok(appSrc.includes('onModeChange={handleSelectEditorViewMode}'));

    // All Tiptap rich-text command checks include vibe-canvas
    const legacyWysiwygOnlyChecks = appSrc.match(/editorTab === 'wysiwyg'\s*&&\s*tiptapEditorRef\.current/g);
    assert.equal(legacyWysiwygOnlyChecks, null, 'All tiptapEditorRef checks must accept both wysiwyg and vibe-canvas');

    const dualRichTextChecks = appSrc.match(/\(editorTab === 'wysiwyg' \|\| editorTab === 'vibe-canvas'\)\s*&&\s*tiptapEditorRef\.current/g);
    assert.ok(dualRichTextChecks && dualRichTextChecks.length >= 6, 'Expected all 6 rich-text actions to support vibe-canvas');

    // Manual left/right panel toggles do NOT reset editorTab
    const toggleLeftMatch = appSrc.match(/const toggleLeftPanel = useCallback\(([\s\S]*?)\}, \[\]\);/);
    assert.ok(toggleLeftMatch && !toggleLeftMatch[1].includes('setEditorTab'));
    const toggleRightMatch = appSrc.match(/const toggleRightPanel = useCallback\(([\s\S]*?)\}, \[\]\);/);
    assert.ok(toggleRightMatch && !toggleRightMatch[1].includes('setEditorTab'));
  });
});
