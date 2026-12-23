import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { normalizeDiagramPayload, DIAGRAM_DEFAULT_HEIGHT } from '../src/components/editor/InteractiveDiagramBlock';

const readWorkspaceFile = (relPath: string): string =>
  fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf-8');

test('Vibe Canvas Step 2 Part 1 — Interactive Diagram Payload & Tiptap-free Component', async (t) => {
  await t.test('InteractiveDiagramBlock no longer imports @tiptap/react and normalizes payloads', () => {
    const src = readWorkspaceFile('src/components/editor/InteractiveDiagramBlock.tsx');
    assert.ok(!src.includes('@tiptap/react'));

    const normalized = normalizeDiagramPayload({ height: 9999, shapes: [{ type: 'box', x: 10, y: 20, label: 'Node' }] });
    assert.ok(normalized.height <= 900);
    assert.equal(normalized.shapes.length, 1);
    assert.equal(normalized.shapes[0].label, 'Node');
    assert.ok(DIAGRAM_DEFAULT_HEIGHT > 0);
  });

  await t.test('UnifiedEditor exposes diagram insertion trigger in Vibe Canvas mode', () => {
    const src = readWorkspaceFile('src/components/editor/UnifiedEditor.tsx');
    assert.ok(src.includes('id="vibe-insert-diagram-btn"'));
  });
});
