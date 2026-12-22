import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  ChartNode,
  normalizeChartPayload,
  DEFAULT_CHART_PAYLOAD,
} from '../src/components/editor/lexical/nodes/ChartNode';
import { MAX_LIST_INDENT_LEVEL } from '../src/components/editor/lexical/ListIndentPlugin';
import {
  OBJECT_CLIPBOARD_MIME,
  deserializeCustomLexicalObject,
} from '../src/components/editor/lexical/ObjectClipboardPlugin';
import {
  VIBE_MARKDOWN_TRANSFORMERS,
  CHART_BLOCK_TRANSFORMER,
} from '../src/components/editor/lexical/transformers';

const readWorkspaceFile = (relPath: string): string =>
  fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf-8');

test('Editor 7-Point Optimization Verification', async (t) => {
  await t.test('1. Editor focus outline border is suppressed in src/index.css', () => {
    const css = readWorkspaceFile('src/index.css');
    assert.ok(css.includes(':not([contenteditable="true"]):focus-visible'));
    assert.ok(css.includes('#lexical-editor-canvas:focus'));
    assert.ok(css.includes('outline: none !important;'));
  });

  await t.test('2. SlashCommandPlugin detects "/" via Lexical update listener and renders fixed portal', () => {
    const src = readWorkspaceFile('src/components/editor/lexical/SlashCommandPlugin.tsx');
    assert.ok(src.includes('registerUpdateListener'));
    assert.ok(src.includes("position: 'fixed'"));
    assert.ok(src.includes('zIndex: 9999'));
    assert.ok(src.includes('createPortal('));
    assert.ok(src.includes('차트 삽입'));
  });

  await t.test('3 & 4. TableActionPlugin floats directly above active table via fixed portal and all inline bubble menus are icon-only', () => {
    const tableSrc = readWorkspaceFile('src/components/editor/lexical/TableActionPlugin.tsx');
    assert.ok(tableSrc.includes('createPortal('));
    assert.ok(tableSrc.includes("position: 'fixed'"));
    assert.ok(tableSrc.includes('tableRect.top - toolbarHeight - 8'));
    assert.ok(!tableSrc.includes('<span>행 추가</span>'));
    assert.ok(!tableSrc.includes('<span>셀 병합</span>'));

    const imageSrc = readWorkspaceFile('src/components/editor/lexical/nodes/ImageNode.tsx');
    assert.ok(!imageSrc.includes('<span>대체 텍스트</span>'));
    assert.ok(imageSrc.includes('title="이미지 복사"'));
    assert.ok(imageSrc.includes('title="이미지 잘라내기"'));
  });

  await t.test('5. ChartNode supports bar/line/area/pie charts and Markdown round-trip', () => {
    assert.equal(ChartNode.getType(), 'chart-block');
    assert.equal(DEFAULT_CHART_PAYLOAD.kind, 'bar');
    const normalized = normalizeChartPayload({ kind: 'pie', title: '매출 비중', data: [{ label: 'A', value: 60 }] });
    assert.equal(normalized.kind, 'pie');
    assert.equal(normalized.title, '매출 비중');
    assert.equal(normalized.data.length, 1);
    assert.ok(VIBE_MARKDOWN_TRANSFORMERS.includes(CHART_BLOCK_TRANSFORMER));

    const unifiedSrc = readWorkspaceFile('src/components/editor/UnifiedEditor.tsx');
    assert.ok(unifiedSrc.includes('id="vibe-insert-chart-btn"'));
  });

  await t.test('6. Global standard multi-level list indent/outdent markers and Tab/Shift+Tab plugin', () => {
    assert.equal(MAX_LIST_INDENT_LEVEL, 4);
    const css = readWorkspaceFile('src/index.css');
    assert.ok(css.includes('list-style-type: circle;'));
    assert.ok(css.includes('list-style-type: square;'));
    assert.ok(css.includes('list-style-type: lower-alpha;'));
    assert.ok(css.includes('list-style-type: lower-roman;'));
  });

  await t.test('7. Object drag-and-drop and copy/cut/paste plugin is wired', () => {
    assert.equal(OBJECT_CLIPBOARD_MIME, 'application/x-aipodium-lexical-node');
    assert.equal(typeof deserializeCustomLexicalObject, 'function');
    const clipSrc = readWorkspaceFile('src/components/editor/lexical/ObjectClipboardPlugin.tsx');
    assert.ok(clipSrc.includes('PASTE_COMMAND'));
    assert.ok(clipSrc.includes('DROP_COMMAND'));
    assert.ok(clipSrc.includes('lexical:object-clipboard-write'));
  });
});
