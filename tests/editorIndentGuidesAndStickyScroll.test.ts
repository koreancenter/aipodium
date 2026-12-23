import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { buildIndentGuideSegments } from '../src/components/editor/lexical/IndentGuidesPlugin';
import {
  computeStickyHeadingStack,
  type StickyHeadingEntry,
} from '../src/components/editor/lexical/StickyScrollPlugin';

const readWorkspaceFile = (relPath: string) =>
  fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf-8');

test('Phases 3 & 4 — Indent Guides & Sticky Scroll', async (t) => {
  await t.test('1. buildIndentGuideSegments merges adjacent indent columns and highlights active scope', () => {
    const segments = buildIndentGuideSegments([
      { top: 10, height: 24, level: 1, baseLeft: 48, stepPx: 24, isActive: false },
      { top: 38, height: 24, level: 2, baseLeft: 48, stepPx: 24, isActive: true },
      { top: 66, height: 24, level: 2, baseLeft: 48, stepPx: 24, isActive: false },
    ]);

    const lvl1 = segments.find((s) => s.level === 1);
    const lvl2 = segments.find((s) => s.level === 2);

    assert.ok(lvl1, 'Expected merged level-1 guide segment');
    assert.ok(lvl2, 'Expected merged level-2 guide segment');
    assert.equal(lvl1.top, 10);
    assert.equal(lvl1.height, 80); // 66 + 24 - 10
    assert.equal(lvl1.isActive, false);

    assert.equal(lvl2.top, 38);
    assert.equal(lvl2.height, 52); // 66 + 24 - 38
    assert.equal(lvl2.isActive, true);
  });

  await t.test('2. computeStickyHeadingStack builds H1 -> H2 -> H3 hierarchy and pops siblings', () => {
    const headings: StickyHeadingEntry[] = [
      { nodeKey: 'k1', level: 1, text: '1. Overview', top: 40, lineNumber: 1 },
      { nodeKey: 'k2', level: 2, text: '1.1 Scope', top: 160, lineNumber: 8 },
      { nodeKey: 'k3', level: 3, text: '1.1.1 Goals', top: 280, lineNumber: 15 },
      { nodeKey: 'k4', level: 2, text: '1.2 Architecture', top: 520, lineNumber: 30 },
      { nodeKey: 'k5', level: 1, text: '2. Implementation', top: 900, lineNumber: 55 },
    ];

    assert.deepEqual(computeStickyHeadingStack(headings, 0), []);
    assert.deepEqual(
      computeStickyHeadingStack(headings, 340).map((h) => h.nodeKey),
      ['k1', 'k2', 'k3']
    );
    assert.deepEqual(
      computeStickyHeadingStack(headings, 600).map((h) => h.nodeKey),
      ['k1', 'k4']
    );
    assert.deepEqual(
      computeStickyHeadingStack(headings, 950).map((h) => h.nodeKey),
      ['k5']
    );
  });

  await t.test('3. TopMenuBar [View] menu and LexicalEditorEngine wire Indent Guides & Sticky Scroll', () => {
    const menuSrc = readWorkspaceFile('src/components/TopMenuBar.tsx');
    assert.ok(menuSrc.includes('id="view-menu-toggle-indent-guides"'));
    assert.ok(menuSrc.includes('id="view-menu-toggle-sticky-scroll"'));
    assert.ok(menuSrc.includes('들여쓰기 안내선'));
    assert.ok(menuSrc.includes('고정 스크롤'));

    const lexicalSrc = readWorkspaceFile('src/components/editor/LexicalEditorEngine.tsx');
    assert.ok(lexicalSrc.includes('<IndentGuidesPlugin'));
    assert.ok(lexicalSrc.includes('<StickyScrollPlugin'));
  });
});
