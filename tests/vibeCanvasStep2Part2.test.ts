import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  normalizeImageAlign,
  normalizeImageWidth,
  IMAGE_MIN_WIDTH_PX,
} from '../src/components/editor/ResizableImageNodeView';

const readWorkspaceFile = (relPath: string): string =>
  fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf-8');

test('Vibe Canvas Step 2 Part 2 — Image Helpers & Tiptap-free ResizableImageNodeView', async (t) => {
  await t.test('ResizableImageNodeView has no @tiptap/react imports and normalizes alignment/width', () => {
    const src = readWorkspaceFile('src/components/editor/ResizableImageNodeView.tsx');
    assert.ok(!src.includes('@tiptap/react'));

    assert.equal(normalizeImageAlign('center'), 'center');
    assert.equal(normalizeImageAlign('invalid'), 'left');
    assert.equal(normalizeImageWidth('50%'), '50%');
    assert.equal(normalizeImageWidth('40px'), `${IMAGE_MIN_WIDTH_PX}px`);
    assert.equal(normalizeImageWidth('auto'), null);
  });

  await t.test('LexicalEditorEngine and UnifiedEditor wire image picker button', () => {
    const lexicalSrc = readWorkspaceFile('src/components/editor/LexicalEditorEngine.tsx');
    assert.ok(lexicalSrc.includes('openImagePicker'));
    const unifiedSrc = readWorkspaceFile('src/components/editor/UnifiedEditor.tsx');
    assert.ok(unifiedSrc.includes('id="vibe-insert-image-btn"'));
  });
});
