import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { parseQuickJumpInput } from '../src/components/editor/lexical/QuickJumpPlugin';

const readWorkspaceFile = (relPath: string) =>
  fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf-8');

test('Phases 1 & 2 — Line Gutter, Active-Line Highlight, View Menu Toggle & Quick Jump (Line/Page)', async (t) => {
  await t.test('1. parseQuickJumpInput handles line numbers, page prefixes, and invalid inputs', () => {
    assert.deepEqual(parseQuickJumpInput('42', 'line'), { mode: 'line', target: 42 });
    assert.deepEqual(parseQuickJumpInput(':15', 'page'), { mode: 'line', target: 15 });
    assert.deepEqual(parseQuickJumpInput('3', 'page'), { mode: 'page', target: 3 });
    assert.deepEqual(parseQuickJumpInput('p4', 'line'), { mode: 'page', target: 4 });
    assert.deepEqual(parseQuickJumpInput('page 7', 'line'), { mode: 'page', target: 7 });
    assert.deepEqual(parseQuickJumpInput('#2', 'line'), { mode: 'page', target: 2 });

    assert.equal(parseQuickJumpInput('', 'line'), null);
    assert.equal(parseQuickJumpInput('0', 'line'), null);
    assert.equal(parseQuickJumpInput('abc', 'line'), null);
    assert.equal(parseQuickJumpInput('p0', 'page'), null);
  });

  await t.test('2. LineGutterPlugin renders active-line highlight and far-left line numbers with print:hidden', () => {
    const src = readWorkspaceFile('src/components/editor/lexical/LineGutterPlugin.tsx');
    assert.ok(src.includes('id="lexical-active-line-highlight"'));
    assert.ok(src.includes('id="lexical-line-number-gutter"'));
    assert.ok(src.includes('collectNumberedBlockElements'));
    assert.ok(src.includes('computePageStartOffsets'));
    assert.ok(src.includes('print:hidden'));
  });

  await t.test('3. TopMenuBar [View] menu exposes line numbers toggle and line/page jump actions', () => {
    const menuSrc = readWorkspaceFile('src/components/TopMenuBar.tsx');
    assert.ok(menuSrc.includes('id="view-menu-toggle-line-numbers"'));
    assert.ok(menuSrc.includes('id="view-menu-jump-line"'));
    assert.ok(menuSrc.includes('id="view-menu-jump-page"'));
    assert.ok(menuSrc.includes('줄 번호 표시'));
    assert.ok(menuSrc.includes('줄 번호로 이동'));
    assert.ok(menuSrc.includes('페이지로 이동'));
  });

  await t.test('4. UnifiedEditor & LexicalEditorEngine wire LineGutterPlugin, QuickJumpPlugin, and clickable status bar jumps', () => {
    const lexicalSrc = readWorkspaceFile('src/components/editor/LexicalEditorEngine.tsx');
    assert.ok(lexicalSrc.includes('<LineGutterPlugin'));
    assert.ok(lexicalSrc.includes('<QuickJumpPlugin'));

    const unifiedSrc = readWorkspaceFile('src/components/editor/UnifiedEditor.tsx');
    assert.ok(unifiedSrc.includes('id="editor-jump-line-btn"'));
    assert.ok(unifiedSrc.includes('id="editor-jump-page-btn"'));
  });
});
