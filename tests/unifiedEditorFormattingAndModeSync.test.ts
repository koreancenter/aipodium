import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

test('1. LexicalEditorEngine exposes getEditor and implements requested commands', () => {
  const lexicalFilePath = path.resolve(process.cwd(), 'src/components/editor/LexicalEditorEngine.tsx');
  const content = fs.readFileSync(lexicalFilePath, 'utf-8');

  assert.match(content, /getEditor:\s*\(\)\s*=>\s*editor/);
  assert.match(content, /executeCommand/);
  assert.match(content, /FORMAT_TEXT_COMMAND/);
  assert.match(content, /INSERT_UNORDERED_LIST_COMMAND/);
  assert.match(content, /INSERT_ORDERED_LIST_COMMAND/);
  assert.match(content, /INSERT_CHECK_LIST_COMMAND/);
  assert.match(content, /INSERT_TABLE_COMMAND/);
  assert.match(content, /INSERT_HORIZONTAL_RULE_COMMAND/);
});

test('2. UnifiedEditor delegates rich formatting to LexicalEditorRef', () => {
  const unifiedEditorPath = path.resolve(process.cwd(), 'src/components/editor/UnifiedEditor.tsx');
  const content = fs.readFileSync(unifiedEditorPath, 'utf-8');

  assert.match(content, /const\s+applyFormat\s*=\s*useCallback\s*\(/);
  assert.ok(content.includes('lexical.executeCommand(action)'));
  assert.ok(content.includes('lexical.insertTable?.('));
  assert.ok(content.includes('lexical.undo?.()'));
  assert.ok(content.includes('lexical.redo?.()'));
});

test('3. UnifiedEditor top toolbar exposes 2 document modes (대화 에디터 & 바이브 캔버스) without Markdown viewer', () => {
  const unifiedEditorPath = path.resolve(process.cwd(), 'src/components/editor/UnifiedEditor.tsx');
  const content = fs.readFileSync(unifiedEditorPath, 'utf-8');

  assert.match(content, /id="unified-editor-top-toolbar"/);
  assert.ok(content.includes('h-9 px-3 bg-[var(--bg-editor)] season-shell border-b border-[var(--border-hairline)]'));
  assert.match(content, /handleModeSelect\('wysiwyg'\)/);
  assert.match(content, /handleModeSelect\('vibe-canvas'\)/);
  assert.ok(!content.includes('title="마크다운 소스"'), 'Markdown source viewer button must be removed');
  assert.ok(content.includes('title="바이브 캔버스"'));
  assert.ok(content.includes('spellCheck={false}'));
  assert.ok(content.includes('id="editor-canvas-width-toggle"'));

  const preventDefaultMatches = content.match(/onMouseDown=\{\(e\)\s*=>\s*e\.preventDefault\(\)\}/g);
  assert.ok(preventDefaultMatches && preventDefaultMatches.length >= 14, 'All toolbar buttons must prevent mousedown blur');
});

test('4. UnifiedEditor top toolbar consolidates formatting actions', () => {
  const unifiedEditorPath = path.resolve(process.cwd(), 'src/components/editor/UnifiedEditor.tsx');
  const unifiedEditorContent = fs.readFileSync(unifiedEditorPath, 'utf-8');

  assert.match(unifiedEditorContent, /handleApplyFormat\('h1'\)/);
  assert.match(unifiedEditorContent, /handleApplyFormat\('h2'\)/);
  assert.match(unifiedEditorContent, /handleApplyFormat\('h3'\)/);
  assert.match(unifiedEditorContent, /handleApplyFormat\('bold'\)/);
  assert.match(unifiedEditorContent, /handleApplyFormat\('italic'\)/);
  assert.match(unifiedEditorContent, /handleApplyFormat\('strike'\)/);
  assert.match(unifiedEditorContent, /handleApplyFormat\('code'\)/);
  assert.match(unifiedEditorContent, /handleApplyFormat\('bullet'\)/);
  assert.match(unifiedEditorContent, /handleApplyFormat\('number'\)/);
  assert.match(unifiedEditorContent, /handleApplyFormat\('task'\)/);
  assert.match(unifiedEditorContent, /handleApplyFormat\('quote'\)/);
  assert.match(unifiedEditorContent, /handleApplyFormat\('table'\)/);
  assert.match(unifiedEditorContent, /handleToggleCanvasWidth/);
  assert.match(unifiedEditorContent, /handleToggleDrawing/);
  assert.match(unifiedEditorContent, /handleToggleFullscreen/);
});
