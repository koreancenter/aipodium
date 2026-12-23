import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const readWorkspaceFile = (relPath: string): string =>
  fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf-8');

test('Vibe Canvas Step 1 Part 2 — Alignment, Text Color & Highlight on Lexical', async (t) => {
  await t.test('LexicalEditorEngine supports alignment and $patchStyleText for textColor and textHighlight', () => {
    const src = readWorkspaceFile('src/components/editor/LexicalEditorEngine.tsx');
    assert.ok(src.includes('FORMAT_ELEMENT_COMMAND'));
    assert.ok(src.includes('$patchStyleText'));
    assert.ok(src.includes("formatType === 'alignLeft'"));
    assert.ok(src.includes("formatType === 'alignCenter'"));
    assert.ok(src.includes("formatType === 'alignRight'"));
    assert.ok(src.includes("formatType.startsWith('textColor:')"));
    assert.ok(src.includes("formatType.startsWith('textHighlight:')"));
  });

  await t.test('UnifiedEditor provides alignment buttons and color/highlight popover in Vibe Canvas mode', () => {
    const src = readWorkspaceFile('src/components/editor/UnifiedEditor.tsx');
    assert.ok(src.includes('id="vibe-color-highlight-trigger"'));
    assert.ok(src.includes('id="vibe-align-left-btn"'));
    assert.ok(src.includes('id="vibe-align-center-btn"'));
    assert.ok(src.includes('id="vibe-align-right-btn"'));
    assert.ok(src.includes('VIBE_TEXT_COLORS'));
    assert.ok(src.includes('VIBE_TEXT_HIGHLIGHTS'));
  });
});
