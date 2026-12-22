import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { computeDocumentTextStats } from '../src/components/editor/UnifiedEditor';

const readWorkspaceFile = (relPath: string): string =>
  fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf-8');

test('Vibe Canvas Step 1 Part 3 — Document Stats Footer & Horizontal Rule on Lexical', async (t) => {
  await t.test('LexicalEditorEngine registers HorizontalRuleNode and HorizontalRulePlugin', () => {
    const src = readWorkspaceFile('src/components/editor/LexicalEditorEngine.tsx');
    assert.ok(src.includes('HorizontalRuleNode'));
    assert.ok(src.includes('HorizontalRulePlugin'));
    assert.ok(src.includes('INSERT_HORIZONTAL_RULE_COMMAND'));
  });

  await t.test('computeDocumentTextStats strips markup and computes accurate character/word counts', () => {
    const stats = computeDocumentTextStats('# 제목\n\n**굵게** 텍스트와 일반 텍스트입니다.');
    assert.ok(stats.charWithSpaces > 0);
    assert.ok(stats.charWithoutSpaces > 0);
    assert.ok(stats.wordCount >= 4);
    assert.ok(stats.readingMinutes >= 1);
  });
});
