import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  computeMinimapViewportMetrics,
  computeScrollTopFromMinimapY,
} from '../src/components/editor/lexical/DocumentMinimapPlugin';

const readWorkspaceFile = (relPath: string): string =>
  fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf-8');

test('Phase 4 — VS Code-Style Document Minimap, Hand Panning, Typewriter Scroll & Paper Ruler', async (t) => {
  await t.test('Minimap viewport math calculates slider top/height and pointer scrub targets accurately', () => {
    const topMetrics = computeMinimapViewportMetrics({
      scrollTop: 0,
      scrollHeight: 2000,
      clientHeight: 500,
      railHeight: 400,
    });
    assert.equal(topMetrics.sliderTopPx, 0);
    assert.equal(topMetrics.sliderHeightPx, 100);

    const bottomMetrics = computeMinimapViewportMetrics({
      scrollTop: 1500,
      scrollHeight: 2000,
      clientHeight: 500,
      railHeight: 400,
    });
    assert.equal(bottomMetrics.sliderTopPx, 300);
    assert.equal(bottomMetrics.sliderHeightPx, 100);

    const midScroll = computeScrollTopFromMinimapY({
      pointerOffsetY: 200,
      railHeight: 400,
      sliderHeightPx: 100,
      scrollHeight: 2000,
      clientHeight: 500,
    });
    assert.equal(midScroll, 750);
  });

  await t.test('DocumentMinimapPlugin, PageNavigationPlugin, PaperRuler, and UnifiedEditor are wired cleanly', () => {
    const minimapSrc = readWorkspaceFile('src/components/editor/lexical/DocumentMinimapPlugin.tsx');
    assert.ok(minimapSrc.includes('id="lexical-document-minimap"'));
    assert.ok(minimapSrc.includes('id="lexical-minimap-viewport-slider"'));
    assert.ok(minimapSrc.includes('devicePixelRatio'));

    const navSrc = readWorkspaceFile('src/components/editor/lexical/PageNavigationPlugin.tsx');
    assert.ok(navSrc.includes("e.code === 'Space'"));
    assert.ok(navSrc.includes('typewriterScroll'));

    const rulerSrc = readWorkspaceFile('src/components/editor/PaperRuler.tsx');
    assert.ok(rulerSrc.includes('id="lexical-paper-ruler"'));

    const engineSrc = readWorkspaceFile('src/components/editor/LexicalEditorEngine.tsx');
    assert.ok(engineSrc.includes('<DocumentMinimapPlugin'));
    assert.ok(engineSrc.includes('<PageNavigationPlugin'));
    assert.ok(engineSrc.includes('<PaperRuler'));

    const unifiedSrc = readWorkspaceFile('src/components/editor/UnifiedEditor.tsx');
    assert.ok(unifiedSrc.includes('id="editor-minimap-toggle"'));
    assert.ok(unifiedSrc.includes('id="editor-typewriter-toggle"'));
  });
});
