import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const readWorkspaceFile = (relPath: string): string =>
  fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf-8');

test('Vibe Canvas Indent & Line Height — Lexical engine & UnifiedEditor wiring', async (t) => {
  await t.test('LexicalEditorEngine dispatches INDENT_CONTENT_COMMAND and OUTDENT_CONTENT_COMMAND', () => {
    const src = readWorkspaceFile('src/components/editor/LexicalEditorEngine.tsx');
    assert.ok(src.includes('INDENT_CONTENT_COMMAND'));
    assert.ok(src.includes('OUTDENT_CONTENT_COMMAND'));
    assert.ok(src.includes("formatType === 'indent'"));
    assert.ok(src.includes("formatType === 'outdent'"));
  });

  await t.test('UnifiedEditor exposes indent, outdent, and line-height presets in Vibe Canvas mode', () => {
    const src = readWorkspaceFile('src/components/editor/UnifiedEditor.tsx');
    assert.ok(src.includes('id="vibe-indent-decrease-btn"'));
    assert.ok(src.includes('id="vibe-indent-increase-btn"'));
    assert.ok(src.includes('VIBE_LINE_HEIGHT_PRESETS'));
    assert.ok(src.includes('id="vibe-line-height-trigger"'));
  });
});
