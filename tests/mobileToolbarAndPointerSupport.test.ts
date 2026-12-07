import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const readWorkspaceFile = (relPath: string): string =>
  fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf-8');

test('Mobile Responsive Toolbar & Unified Pointer Support', async (t) => {
  await t.test('UnifiedEditor top toolbar is horizontally scrollable with shrink-0 groups and unclipped popovers', () => {
    const src = readWorkspaceFile('src/components/editor/UnifiedEditor.tsx');

    const toolbarMatch = src.match(/id="unified-editor-top-toolbar"[\s\S]*?className="([^"]+)"/);
    assert.ok(toolbarMatch, 'Expected #unified-editor-top-toolbar className');
    const toolbarClasses = toolbarMatch[1];
    assert.ok(toolbarClasses.includes('overflow-x-auto'), 'Top toolbar must include overflow-x-auto');
    assert.ok(toolbarClasses.includes('scrollbar-none'), 'Top toolbar must include scrollbar-none');
    assert.ok(toolbarClasses.includes('flex-nowrap'), 'Top toolbar must include flex-nowrap');

    // Typography dropdown popovers sit outside the overflow-x-auto toolbar strip
    const toolbarEndIdx = src.indexOf('id="vibe-font-family-popover"');
    const toolbarStartIdx = src.indexOf('id="unified-editor-top-toolbar"');
    assert.ok(toolbarEndIdx > toolbarStartIdx, 'Typography popovers must render outside the scrollable toolbar strip');
    assert.ok(src.includes('id="vibe-font-size-popover"'));
    assert.ok(src.includes('id="vibe-line-height-popover"'));
    assert.ok(src.includes('id="vibe-color-highlight-popover"'));

    // Right controls and mode switcher retain shrink-0
    assert.match(src, /className="flex items-center gap-1\.5 shrink-0 flex-nowrap"/);
    assert.match(src, /id="editor-mode-switcher"[\s\S]*?shrink-0/);
  });

  await t.test('InteractiveDiagramBlock uses unified Pointer Events (onPointerDown/Move/Up) and touch-none on shapes & handles', () => {
    const src = readWorkspaceFile('src/components/editor/InteractiveDiagramBlock.tsx');

    assert.ok(src.includes('onPointerDown='), 'Must handle onPointerDown');
    assert.ok(src.includes('onPointerMove='), 'Must handle onPointerMove');
    assert.ok(src.includes('onPointerUp='), 'Must handle onPointerUp');
    assert.ok(src.includes('onPointerCancel='), 'Must handle onPointerCancel');
    assert.ok(src.includes('setPointerCapture'), 'Must support pointer capture for smooth touch dragging');

    assert.ok(src.includes('className="relative w-full min-h-[220px] focus:outline-none touch-none"'));
    assert.ok(src.includes('className="w-full h-full block touch-none"'));
    assert.ok(src.includes('className="cursor-move touch-none"'));
    assert.ok(src.includes('className="cursor-crosshair touch-none"'));
    assert.ok(src.includes('w-2 h-2 bg-white border border-[var(--accent-primary)] rounded-[1px] shadow-xs touch-none'));
    assert.ok(src.includes('cursor-ns-resize hover:bg-white/[0.04] transition touch-none'));
  });
});
