import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  normalizeWordImageAlign,
  normalizeWordImageWidth,
  WORD_IMAGE_MIN_WIDTH_PX,
} from '../src/components/editor/lexical/nodes/ImageNode';

const readWorkspaceFile = (relPath: string): string =>
  fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf-8');

test('Vibe Canvas Step 2 Part 2 — Lexical Word-Grade ImageNode Helpers & Print Rules', async (t) => {
  await t.test('Lexical ImageNode normalizes alignment/width and legacy ResizableImageNodeView is removed', () => {
    assert.equal(
      fs.existsSync(path.resolve(process.cwd(), 'src/components/editor/ResizableImageNodeView.tsx')),
      false,
      'Legacy ResizableImageNodeView.tsx must be removed'
    );

    assert.equal(normalizeWordImageAlign('center'), 'center');
    assert.equal(normalizeWordImageAlign('invalid'), 'center');
    assert.equal(normalizeWordImageWidth('50%'), '50%');
    assert.equal(normalizeWordImageWidth('40px'), `${WORD_IMAGE_MIN_WIDTH_PX}px`);
    assert.equal(normalizeWordImageWidth('auto'), null);
  });

  await t.test('LexicalEditorEngine, UnifiedEditor, and index.css wire image picker and print rules', () => {
    const lexicalSrc = readWorkspaceFile('src/components/editor/LexicalEditorEngine.tsx');
    assert.ok(lexicalSrc.includes('openImagePicker'));
    const unifiedSrc = readWorkspaceFile('src/components/editor/UnifiedEditor.tsx');
    assert.ok(unifiedSrc.includes('id="vibe-insert-image-btn"'));
    const cssSrc = readWorkspaceFile('src/index.css');
    assert.ok(cssSrc.includes('[data-lexical-word-image]'));
    assert.ok(cssSrc.includes('[data-lexical-page-break]'));
  });
});
