import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { renderMarkdownToHtml } from '../src/utils/markdownParser';

test('1. Initial WYSIWYG mode parses "# 마크다운 노트" as Heading 1 node instead of plain text', () => {
  const md = '# 마크다운 노트';
  const html = renderMarkdownToHtml(md);

  // Must contain an <h1> tag wrapping the title
  assert.match(html, /<h1[^>]*>마크다운 노트<\/h1>/, 'Must render Heading 1 HTML tag for Tiptap parser');
  assert.doesNotMatch(html, /<p>[^<]*#\s*마크다운 노트/, 'Must not render raw # symbol inside paragraph');
});

test('2. TiptapWysiwygEditor exposes getEditor and implements requested commands', () => {
  const tiptapFilePath = path.resolve(process.cwd(), 'src/components/editor/TiptapWysiwygEditor.tsx');
  const content = fs.readFileSync(tiptapFilePath, 'utf-8');

  // Verify getEditor is exposed on imperative handle
  assert.match(content, /getEditor:\s*\(\)\s*=>\s*editor/, 'Must expose getEditor on ref');

  // Verify initial content uses getInitialContent
  assert.match(content, /content:\s*getInitialContent\(value\)/, 'useEditor must initialize with parsed markdown content');

  // Verify command execution for headings, lists, blockquote, codeblock
  assert.match(content, /toggleHeading\(\{\s*level:\s*1\s*\}\)/);
  assert.match(content, /toggleHeading\(\{\s*level:\s*2\s*\}\)/);
  assert.match(content, /toggleHeading\(\{\s*level:\s*3\s*\}\)/);
  assert.match(content, /toggleBold\(\)/);
  assert.match(content, /toggleItalic\(\)/);
  assert.match(content, /toggleBulletList\(\)/);
  assert.match(content, /toggleOrderedList\(\)/);
  assert.match(content, /toggleTaskList\(\)/);
  assert.match(content, /toggleBlockquote\(\)/);
  assert.match(content, /toggleCodeBlock\(\)/);
});

test('3. UnifiedEditor implements applyFormat with dual-mode support', () => {
  const unifiedEditorPath = path.resolve(process.cwd(), 'src/components/editor/UnifiedEditor.tsx');
  const content = fs.readFileSync(unifiedEditorPath, 'utf-8');

  // Verify applyFormat function is defined
  assert.match(content, /const\s+applyFormat\s*=\s*useCallback\s*\(/);

  // Verify wysiwyg mode executes Tiptap chain commands
  assert.match(content, /editor\.chain\(\)\.focus\(\)\.toggleBold\(\)\.run\(\)/);
  assert.match(content, /editor\.chain\(\)\.focus\(\)\.toggleItalic\(\)\.run\(\)/);
  assert.match(content, /editor\.chain\(\)\.focus\(\)\.toggleHeading\(\{ level: 1 \}\)\.run\(\)/);
  assert.match(content, /editor\.chain\(\)\.focus\(\)\.toggleHeading\(\{ level: 2 \}\)\.run\(\)/);
  assert.match(content, /editor\.chain\(\)\.focus\(\)\.toggleHeading\(\{ level: 3 \}\)\.run\(\)/);
  assert.match(content, /editor\.chain\(\)\.focus\(\)\.toggleBulletList\(\)\.run\(\)/);
  assert.match(content, /editor\.chain\(\)\.focus\(\)\.toggleOrderedList\(\)\.run\(\)/);
  assert.match(content, /editor\.chain\(\)\.focus\(\)\.toggleTaskList\(\)\.run\(\)/);
  assert.match(content, /editor\.chain\(\)\.focus\(\)\.toggleBlockquote\(\)\.run\(\)/);
  assert.match(content, /editor\.chain\(\)\.focus\(\)\.toggleCodeBlock\(\)\.run\(\)/);

  // Verify markdown mode syntax wrapping
  assert.match(content, /\*\*.*?\*\*/, 'Bold markdown wrap');
  assert.match(content, /\*.*?\*/, 'Italic markdown wrap');
  assert.match(content, /headingPrefixRegex/);
  assert.match(content, /quotePrefixRegex/);
  assert.match(content, /onChange\(newText\)/, 'Immediately triggers onChange');
});

test('4. UnifiedEditor top toolbar has segmented mode switcher, width toggle, curated icons, and onMouseDown preventDefault', () => {
  const unifiedEditorPath = path.resolve(process.cwd(), 'src/components/editor/UnifiedEditor.tsx');
  const content = fs.readFileSync(unifiedEditorPath, 'utf-8');

  // Verify imports from lucide-react for Part 2 curated icons
  assert.match(content, /import\s*\{[^}]*Undo2[^}]*Redo2[^}]*Strikethrough[^}]*MoveHorizontal[^}]*\}\s*from\s*'lucide-react'/);

  // Verify toolbar container
  assert.match(content, /id="unified-editor-top-toolbar"/);
  assert.ok(content.includes('h-9 px-3 bg-[var(--bg-editor)] season-shell border-b border-[var(--border-hairline)]'));
  assert.ok(content.includes('strokeWidth={1.75}'));

  // Verify compact icon-only segmented mode switcher & spellCheck disabled
  assert.match(content, /import\s*\{[^}]*PenLine[^}]*BookOpen[^}]*Code2[^}]*\}\s*from\s*'lucide-react'/);
  assert.match(content, /handleModeSelect\('wysiwyg'\)/);
  assert.match(content, /handleModeSelect\('vibe-canvas'\)/);
  assert.match(content, /handleModeSelect\('markdown'\)/);
  assert.ok(content.includes('title="위지윅 에디터"'));
  assert.ok(content.includes('title="바이브 캔버스"'));
  assert.ok(content.includes('title="마크다운 소스"'));
  assert.ok(content.includes('w-7 h-6 rounded-md transition flex items-center justify-center'));
  assert.ok(content.includes('bg-white/[0.09] text-[var(--text-main)] shadow-sm'));
  assert.ok(content.includes('spellCheck={false}'));
  assert.ok(content.includes('id="editor-canvas-width-toggle"'));

  // Verify onMouseDown preventDefault on toolbar buttons to avoid focus loss
  const preventDefaultMatches = content.match(/onMouseDown=\{\(e\)\s*=>\s*e\.preventDefault\(\)\}/g);
  assert.ok(preventDefaultMatches && preventDefaultMatches.length >= 14, 'All toolbar buttons must prevent mousedown blur');
});

test('5. Single horizontal toolbar exists at the top; redundant right-side vertical toolbar is removed', () => {
  const unifiedEditorPath = path.resolve(process.cwd(), 'src/components/editor/UnifiedEditor.tsx');
  const unifiedEditorContent = fs.readFileSync(unifiedEditorPath, 'utf-8');

  // Verify consolidated formatting actions in UnifiedEditor top toolbar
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

  // Verify onMouseDown preventDefault is present across all buttons
  const preventDefaultMatches = unifiedEditorContent.match(/onMouseDown=\{\(e\)\s*=>\s*e\.preventDefault\(\)\}/g);
  assert.ok(preventDefaultMatches && preventDefaultMatches.length >= 18, 'Every toolbar button must prevent mousedown blur');

  // Verify App.tsx has completely removed the redundant vertical toolbar drawer
  const appPath = path.resolve(process.cwd(), 'src/App.tsx');
  const appContent = fs.readFileSync(appPath, 'utf-8');

  assert.doesNotMatch(appContent, /id="editor-formatting-toolbar"/, 'Must not render vertical editor formatting toolbar');
  assert.doesNotMatch(appContent, /id="editor-toolbar-drawer-toggle"/, 'Must not render vertical toolbar drawer toggle');

  // Verify unifiedEditorRef is plugged in App.tsx
  assert.ok(appContent.includes('unifiedEditorRef.current?.applyFormat'));
  assert.ok(appContent.includes('ref={unifiedEditorRef}'));
});
