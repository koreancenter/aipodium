import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  DEFAULT_TOOLBAR_ORDER,
  TOOLBAR_GROUP_LABELS,
  createDefaultToolbarLayout,
  normalizeToolbarLayout,
  reorderToolbarGroups,
} from '../src/components/editor/ToolbarModuleManager';

const readWorkspaceFile = (relPath: string): string =>
  fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf-8');

test('Phase 1 — Expanded Editor Width, Aligned Toolbar Axis & Modular Floating Toolbar Groups', async (t) => {
  await t.test('ToolbarModuleManager defines 5 pure Korean groups, normalizes state, and reorders cleanly', () => {
    assert.deepEqual([...DEFAULT_TOOLBAR_ORDER], ['typography', 'history', 'formatting', 'paragraph', 'insert']);
    assert.equal(TOOLBAR_GROUP_LABELS.typography, '서체');
    assert.equal(TOOLBAR_GROUP_LABELS.history, '실행');
    assert.equal(TOOLBAR_GROUP_LABELS.formatting, '서식');
    assert.equal(TOOLBAR_GROUP_LABELS.paragraph, '문단');
    assert.equal(TOOLBAR_GROUP_LABELS.insert, '삽입');

    const def = createDefaultToolbarLayout();
    assert.deepEqual(def.order, [...DEFAULT_TOOLBAR_ORDER]);
    assert.deepEqual(def.floating, {});

    const reordered = reorderToolbarGroups(def.order, 'insert', 'history');
    assert.deepEqual(reordered, ['typography', 'insert', 'history', 'formatting', 'paragraph']);

    const normalized = normalizeToolbarLayout({
      order: ['formatting', 'invalid'],
      floating: { formatting: { x: 200, y: 120, collapsed: true } },
    });
    assert.equal(normalized.order[0], 'formatting');
    assert.equal(normalized.order.length, 5);
    assert.equal(normalized.floating.formatting?.x, 200);
    assert.equal(normalized.floating.formatting?.collapsed, true);
  });

  await t.test('LexicalEditorEngine and UnifiedEditor support standard/wide/full widths and aligned toolbar axis', () => {
    const lexicalSrc = readWorkspaceFile('src/components/editor/LexicalEditorEngine.tsx');
    assert.ok(lexicalSrc.includes("canvasWidth?: 'standard' | 'wide' | 'full'"));
    assert.ok(lexicalSrc.includes("canvasWidth === 'full'"));
    assert.ok(lexicalSrc.includes("'max-w-none'"));

    const unifiedSrc = readWorkspaceFile('src/components/editor/UnifiedEditor.tsx');
    assert.ok(unifiedSrc.includes("useState<'standard' | 'wide' | 'full'>('wide')"));
    assert.ok(unifiedSrc.includes('canvasMaxWidthClass'));
    assert.ok(unifiedSrc.includes('FloatingToolbarWindow'));
    assert.ok(unifiedSrc.includes('handleUndockGroup'));
    assert.ok(unifiedSrc.includes('handleDockGroup'));
    assert.ok(unifiedSrc.includes('handleResetToolbarLayout'));
  });
});
