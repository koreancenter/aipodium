import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  headingTagToLevel,
  levelToHeadingTag,
  computeHeadingLevelChange,
  computeSectionSliceRange,
  computeReorderedSectionPlan,
  type OutlineBlockDescriptor,
} from '../src/components/editor/lexical/outlineHelpers';

const readWorkspaceFile = (relPath: string): string =>
  fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf-8');

test('Phase 3 — Interactive Document Outline (TOC) Navigator', async (t) => {
  await t.test('Heading level helpers clamp H1..H6 promote/demote accurately', () => {
    assert.equal(headingTagToLevel('h1'), 1);
    assert.equal(headingTagToLevel('h3'), 3);
    assert.equal(levelToHeadingTag(0), 'h1');
    assert.equal(levelToHeadingTag(9), 'h6');
    assert.equal(computeHeadingLevelChange(2, -1), 'h1');
    assert.equal(computeHeadingLevelChange(2, 1), 'h3');
    assert.equal(computeHeadingLevelChange(1, -1), 'h1');
    assert.equal(computeHeadingLevelChange(6, 1), 'h6');
  });

  await t.test('computeSectionSliceRange and computeReorderedSectionPlan move entire sections atomically and guard self-drop', () => {
    const blocks: OutlineBlockDescriptor[] = [
      { key: 'h1-a', headingLevel: 1 },
      { key: 'p-a1', headingLevel: null },
      { key: 'h2-a1', headingLevel: 2 },
      { key: 'p-a2', headingLevel: null },
      { key: 'h1-b', headingLevel: 1 },
      { key: 'p-b1', headingLevel: null },
    ];

    // Section h1-a includes p-a1, h2-a1, p-a2 (indices 0..3)
    assert.deepEqual(computeSectionSliceRange(blocks, 0), [0, 3]);
    // Section h2-a1 includes p-a2 (indices 2..3)
    assert.deepEqual(computeSectionSliceRange(blocks, 2), [2, 3]);
    // Section h1-b includes p-b1 (indices 4..5)
    assert.deepEqual(computeSectionSliceRange(blocks, 4), [4, 5]);

    // Prevent dropping h1-a inside its own child h2-a1
    assert.equal(computeReorderedSectionPlan(blocks, 'h1-a', 'h2-a1', 'after'), null);

    // Move h1-b before h1-a
    const moveBefore = computeReorderedSectionPlan(blocks, 'h1-b', 'h1-a', 'before');
    assert.deepEqual(moveBefore, {
      sliceKeys: ['h1-b', 'p-b1'],
      anchorKey: 'h1-a',
      insertPosition: 'before',
    });

    // Move h1-a after h1-b (anchors after last block of h1-b, which is p-b1)
    const moveAfter = computeReorderedSectionPlan(blocks, 'h1-a', 'h1-b', 'after');
    assert.deepEqual(moveAfter, {
      sliceKeys: ['h1-a', 'p-a1', 'h2-a1', 'p-a2'],
      anchorKey: 'p-b1',
      insertPosition: 'after',
    });
  });

  await t.test('DocumentOutlinePlugin, LexicalEditorEngine, and UnifiedEditor wire outline panel & toggle', () => {
    const pluginSrc = readWorkspaceFile('src/components/editor/lexical/DocumentOutlinePlugin.tsx');
    assert.ok(pluginSrc.includes('id="lexical-document-outline-panel"'));
    assert.ok(pluginSrc.includes('수준 올리기'));
    assert.ok(pluginSrc.includes('수준 내리기'));
    assert.ok(pluginSrc.includes('handleReorderSection'));

    const engineSrc = readWorkspaceFile('src/components/editor/LexicalEditorEngine.tsx');
    assert.ok(engineSrc.includes('<DocumentOutlinePlugin'));

    const unifiedSrc = readWorkspaceFile('src/components/editor/UnifiedEditor.tsx');
    assert.ok(unifiedSrc.includes('id="editor-outline-toggle"'));
  });
});
