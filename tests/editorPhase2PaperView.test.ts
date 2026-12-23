import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  PAPER_SIZE_SPECS,
  PAPER_MARGIN_SPECS,
  createDefaultPaperLayout,
  normalizePaperLayout,
  getEffectivePaperDimensionsMm,
  mmToPx,
  buildDynamicPrintPageCss,
} from '../src/components/editor/PaperLayoutConfig';

const readWorkspaceFile = (relPath: string): string =>
  fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf-8');

test('Phase 2 — Continuous vs. Paper View Toggle & Multi-Size Print Paper Support', async (t) => {
  await t.test('PaperLayoutConfig defines all 6 print paper sizes, margins, orientation swap, and dynamic @page CSS', () => {
    assert.deepEqual(
      PAPER_SIZE_SPECS.map((s) => s.id),
      ['a4', 'a3', 'a5', 'b5', 'letter', 'legal']
    );
    assert.deepEqual(
      PAPER_MARGIN_SPECS.map((m) => m.id),
      ['narrow', 'normal', 'wide']
    );

    const def = createDefaultPaperLayout();
    assert.equal(def.viewMode, 'continuous');
    assert.equal(def.paperSize, 'a4');
    assert.equal(def.orientation, 'portrait');
    assert.equal(def.zoom, 100);

    const portraitDims = getEffectivePaperDimensionsMm(def);
    assert.equal(portraitDims.widthMm, 210);
    assert.equal(portraitDims.heightMm, 297);
    assert.equal(mmToPx(210), 794);

    const landscapeDims = getEffectivePaperDimensionsMm({ ...def, orientation: 'landscape' });
    assert.equal(landscapeDims.widthMm, 297);
    assert.equal(landscapeDims.heightMm, 210);

    const css = buildDynamicPrintPageCss({ ...def, paperSize: 'letter', orientation: 'landscape', margin: 'narrow' });
    assert.equal(css, '@media print { @page { size: letter landscape; margin: 12mm; } }');

    const normalized = normalizePaperLayout({ viewMode: 'paper', paperSize: 'b5', zoom: 999 });
    assert.equal(normalized.viewMode, 'paper');
    assert.equal(normalized.paperSize, 'b5');
    assert.equal(normalized.zoom, 200);
  });

  await t.test('UnifiedEditor and LexicalEditorEngine wire Paper View toggle, Paper Settings popover, and Zoom controls', () => {
    const unifiedSrc = readWorkspaceFile('src/components/editor/UnifiedEditor.tsx');
    assert.ok(unifiedSrc.includes('id="editor-paper-view-toggle"'));
    assert.ok(unifiedSrc.includes('id="vibe-paper-settings-trigger"'));
    assert.ok(unifiedSrc.includes('id="vibe-paper-settings-popover"'));
    assert.ok(unifiedSrc.includes('id="editor-zoom-out-btn"'));
    assert.ok(unifiedSrc.includes('id="editor-zoom-in-btn"'));
    assert.ok(unifiedSrc.includes('vibe-dynamic-page-style'));

    const lexicalSrc = readWorkspaceFile('src/components/editor/LexicalEditorEngine.tsx');
    assert.ok(lexicalSrc.includes('data-editor-surface-mode='));
    assert.ok(lexicalSrc.includes('data-lexical-paper-sheet='));
    assert.ok(lexicalSrc.includes('paperLayout?: PaperLayoutSettings'));
  });
});
