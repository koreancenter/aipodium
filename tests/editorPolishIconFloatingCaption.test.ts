import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { MAGNETIC_DOCK_THRESHOLD_PX } from '../src/components/editor/FloatingToolbarWindow';
import { findMatchesInText } from '../src/components/editor/lexical/FindReplacePlugin';

const readWorkspaceFile = (relPath: string): string =>
  fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf-8');

test('Editor Polish — Icon-Only Standardization, Floating Dock/Undock, Find & Replace, Caption Width Sync', async (t) => {
  await t.test('1. Top toolbar buttons are standardized to icon-only without inline text labels', () => {
    const unifiedSrc = readWorkspaceFile('src/components/editor/UnifiedEditor.tsx');
    assert.ok(unifiedSrc.includes('id="vibe-font-family-trigger"'));
    assert.ok(unifiedSrc.includes('<Type className="w-3.5 h-3.5"'));
    assert.ok(unifiedSrc.includes('<ALargeSmall className="w-3.5 h-3.5"'));
    assert.ok(!unifiedSrc.includes('<span>바이브 캔버스</span>'));
    assert.ok(!unifiedSrc.includes("<span>{paperLayout.viewMode === 'paper' ? '용지 화면' : '편집 화면'}</span>"));
  });

  await t.test('2. FloatingToolbarWindow supports magnetic top-bar snap-docking and UnifiedEditor provides group manager popover', () => {
    assert.ok(MAGNETIC_DOCK_THRESHOLD_PX >= 70);
    const floatSrc = readWorkspaceFile('src/components/editor/FloatingToolbarWindow.tsx');
    assert.ok(floatSrc.includes('isNearDockZone'));
    assert.ok(floatSrc.includes('shouldSnapDock'));
    assert.ok(floatSrc.includes('onDock(groupId)'));

    const unifiedSrc = readWorkspaceFile('src/components/editor/UnifiedEditor.tsx');
    assert.ok(unifiedSrc.includes('id="toolbar-modules-trigger"'));
    assert.ok(unifiedSrc.includes('id="toolbar-modules-popover"'));
    assert.ok(unifiedSrc.includes('모두 도킹'));
  });

  await t.test('3. FindReplacePlugin matches text accurately and Scroll-to-Top is wired in LexicalEditorEngine', () => {
    const ciMatches = findMatchesInText('Hello hello HELLO', 'hello', false);
    assert.equal(ciMatches.length, 3);
    const csMatches = findMatchesInText('Hello hello HELLO', 'hello', true);
    assert.equal(csMatches.length, 1);
    assert.deepEqual(csMatches[0], { start: 6, end: 11 });

    const engineSrc = readWorkspaceFile('src/components/editor/LexicalEditorEngine.tsx');
    assert.ok(engineSrc.includes('<FindReplacePlugin'));
    assert.ok(engineSrc.includes('id="lexical-scroll-to-top-btn"'));

    const unifiedSrc = readWorkspaceFile('src/components/editor/UnifiedEditor.tsx');
    assert.ok(unifiedSrc.includes('id="editor-find-replace-toggle"'));
  });

  await t.test('4. ImageNode locks caption width 1:1 with the resizable image container', () => {
    const imgSrc = readWorkspaceFile('src/components/editor/lexical/nodes/ImageNode.tsx');
    assert.ok(imgSrc.includes('data-lexical-image-caption="true"'));
    assert.ok(!imgSrc.includes('figcaption className="mt-1.5 w-full max-w-md"'));
    assert.ok(imgSrc.includes('className="inline-flex flex-col items-center"'));
  });
});
