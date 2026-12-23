import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { computeDocumentTextStats } from '../src/components/editor/UnifiedEditor';

const readWorkspaceFile = (relPath: string): string =>
  fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf-8');

test('Vibe Canvas Step 1 Part 4 — Subtle Live Character & Word Counter Footer', async (t) => {
  await t.test('UnifiedEditor renders whisper-quiet h-6 footer with required metrics and classes', () => {
    const src = readWorkspaceFile('src/components/editor/UnifiedEditor.tsx');
    assert.ok(src.includes('id="vibe-canvas-status-footer"'));
    assert.ok(
      src.includes(
        'h-6 px-4 border-t border-white/[0.05] flex items-center justify-between gap-4 text-[11px] font-mono text-[var(--text-tertiary)] select-none'
      )
    );
    assert.ok(src.includes('공백 포함'));
    assert.ok(src.includes('공백 제외'));
    assert.ok(src.includes('단어 수'));
    assert.ok(src.includes('예상 읽기 시간'));
    assert.ok(src.includes('docStats.charWithSpaces.toLocaleString()'));
    assert.ok(src.includes('docStats.charWithoutSpaces.toLocaleString()'));
    assert.ok(src.includes('docStats.wordCount.toLocaleString()'));
    assert.ok(src.includes('약 {docStats.readingMinutes}분'));
  });

  await t.test('computeDocumentTextStats calculates empty, plain prose, formatted markdown, and reading time accurately', () => {
    assert.deepEqual(computeDocumentTextStats(''), {
      charWithSpaces: 0,
      charWithoutSpaces: 0,
      wordCount: 0,
      readingMinutes: 1,
    });

    const plain = computeDocumentTextStats('안녕 하세요');
    assert.deepEqual(plain, {
      charWithSpaces: 6,
      charWithoutSpaces: 5,
      wordCount: 2,
      readingMinutes: 1,
    });

    const md = [
      '# 제목 테스트',
      '',
      '> [!NOTE]',
      '> **중요한** <span style="color: #38BDF8">내용</span>입니다.',
      '',
      '![스케치 메모](data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAAB)',
      '',
      '<div class="vibe-page-break"></div>',
    ].join('\n');

    const mdStats = computeDocumentTextStats(md);
    // Readable text: "제목 테스트\n중요한 내용입니다."
    assert.equal(mdStats.charWithSpaces, '제목 테스트중요한 내용입니다.'.length);
    assert.equal(mdStats.charWithoutSpaces, '제목테스트중요한내용입니다.'.length);
    assert.equal(mdStats.wordCount, 4);
    assert.equal(mdStats.readingMinutes, 1);

    const longText = '가'.repeat(1200);
    const longStats = computeDocumentTextStats(longText);
    assert.equal(longStats.charWithoutSpaces, 1200);
    assert.equal(longStats.readingMinutes, 3);
  });
});
