import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const readWorkspaceFile = (relPath: string): string =>
  fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf-8');

test('Vibe Canvas Step 1 Part 1 — Editorial Typography & Scale Controls', async (t) => {
  await t.test('index.html loads Noto Serif KR, JetBrains Mono, and Pretendard web fonts', () => {
    const html = readWorkspaceFile('index.html');
    assert.ok(html.includes('Noto+Serif+KR'), 'Missing Noto Serif KR font link');
    assert.ok(html.includes('JetBrains+Mono'), 'Missing JetBrains Mono font link');
    assert.ok(html.includes('pretendard'), 'Missing Pretendard font link');
  });

  await t.test('UnifiedEditor defines 3 curated font presets with exact stacks and localStorage persistence', () => {
    const src = readWorkspaceFile('src/components/editor/UnifiedEditor.tsx');
    assert.ok(src.includes("label: '산세리프'"));
    assert.ok(src.includes("'Pretendard', -apple-system, BlinkMacSystemFont, sans-serif"));
    assert.ok(src.includes("label: '명조'"));
    assert.ok(src.includes("'Noto Serif KR', 'Batang', Georgia, serif"));
    assert.ok(src.includes("label: '모노'"));
    assert.ok(src.includes("'JetBrains Mono', 'Fira Code', monospace"));
    assert.ok(src.includes("label: 'Merriweather'"));
    assert.ok(src.includes("label: 'Playfair Display'"));
    assert.ok(src.includes("label: '일본어 고딕'"));
    assert.ok(src.includes("label: '중국어 간체 고딕'"));
    assert.ok(src.includes("label: '중국어 번체 고딕'"));
    assert.ok(src.includes('VIBE_FONT_CATEGORIES'));
    assert.ok(src.includes('aipodium_vibe_font_family'));
    assert.ok(src.includes('id="vibe-font-family-dropdown"'));
    assert.ok(src.includes('id="vibe-font-family-trigger"'));
  });

  await t.test('UnifiedEditor provides base font size (13 default, 14, 16, 18, 20) and line-height controls', () => {
    const src = readWorkspaceFile('src/components/editor/UnifiedEditor.tsx');
    assert.ok(src.includes('VIBE_FONT_SIZES = [13, 14, 16, 18, 20]'));
    assert.ok(src.includes('id="vibe-font-size-control"'));
    assert.ok(src.includes('id="vibe-font-size-trigger"'));
    assert.ok(src.includes('VIBE_LINE_HEIGHT_PRESETS'));
    assert.ok(src.includes('--vibe-font-family'));
    assert.ok(src.includes('--vibe-line-height'));
    assert.ok(src.includes('fontSize={vibeFontSize}'));
    assert.ok(src.includes('fontFamily={activeFontPreset.stack}'));
    assert.ok(src.includes('lineHeight={vibeLineHeight}'));
  });

  await t.test('LexicalEditorEngine, OptimizedEditor, and index.css propagate typography CSS variables', () => {
    const lexicalSrc = readWorkspaceFile('src/components/editor/LexicalEditorEngine.tsx');
    assert.ok(lexicalSrc.includes('fontFamily?: string;'));
    assert.ok(lexicalSrc.includes('lineHeight?: number;'));
    assert.ok(lexicalSrc.includes('fontFamily: fontFamily || undefined'));
    assert.ok(lexicalSrc.includes('lineHeight: lineHeight || undefined'));

    const optimizedSrc = readWorkspaceFile('src/components/editor/OptimizedEditor.tsx');
    assert.ok(optimizedSrc.includes('fontFamily?: string;'));
    assert.ok(optimizedSrc.includes('lineHeight?: number;'));
    assert.ok(optimizedSrc.includes('fontFamily={fontFamily}'));
    assert.ok(optimizedSrc.includes('lineHeight={lineHeight}'));

    const cssSrc = readWorkspaceFile('src/index.css');
    assert.ok(cssSrc.includes('var(--vibe-font-family'));
    assert.ok(cssSrc.includes('var(--vibe-line-height'));
  });
});
