import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const readWorkspaceFile = (relPath: string): string =>
  fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf-8');

test('1. TiptapWysiwygEditor implements all 11 Vibe Canvas slash commands with matte glass popover & keyboard controls', () => {
  const content = readWorkspaceFile('src/components/editor/TiptapWysiwygEditor.tsx');

  const expectedCommands = [
    { id: 'ai-draft', label: 'AI 초안 작성', hint: 'AI' },
    { id: 'h1', label: '제목 1', hint: '#' },
    { id: 'h2', label: '제목 2', hint: '##' },
    { id: 'h3', label: '제목 3', hint: '###' },
    { id: 'bullet', label: '글머리 기호 목록', hint: '-' },
    { id: 'number', label: '번호 매기기 목록', hint: '1.' },
    { id: 'task', label: '체크리스트', hint: '[]' },
    { id: 'table', label: '표 삽입', hint: '3×3' },
    { id: 'quote', label: '인용구', hint: '>' },
    { id: 'codeblock', label: '코드 블록', hint: '```' },
    { id: 'rule', label: '구분선', hint: '---' },
  ];

  for (const cmd of expectedCommands) {
    assert.ok(content.includes(`id: '${cmd.id}'`), `Missing slash command id: ${cmd.id}`);
    assert.ok(content.includes(`label: '${cmd.label}'`), `Missing slash command label: ${cmd.label}`);
    assert.ok(content.includes(`hint: '${cmd.hint}'`), `Missing slash command hint: ${cmd.hint}`);
  }

  // Slash trigger regex & keyboard handlers
  assert.ok(content.includes('/(?:^|\\s)\\/([^\\s/]*)$/'), 'Missing slash trigger regex');
  assert.match(content, /event\.key === 'ArrowDown'/);
  assert.match(content, /event\.key === 'ArrowUp'/);
  assert.match(content, /event\.key === 'Enter'/);
  assert.match(content, /event\.key === 'Escape'/);
  assert.match(content, /event\.isComposing/);

  // Matte glass command palette UI classes & element ID
  assert.ok(content.includes('id="tiptap-slash-command-menu"'));
  assert.ok(content.includes('w-[240px]'));
  assert.ok(content.includes('bg-[var(--bg-elevated)]/95 backdrop-blur-xl border border-white/[0.08] rounded-xl'));
  assert.ok(content.includes('shadow-[0_20px_40px_-15px_rgba(0,0,0,0.85)]'));
  assert.ok(content.includes('h-8 px-2.5 rounded-lg flex items-center justify-between text-xs'));

  // Emits editor:request-ai-draft when AI Draft command is executed
  assert.ok(content.includes("'editor:request-ai-draft'"));
  assert.ok(content.includes("new CustomEvent('editor:request-ai-draft'"));
});

test('2. EditorEventBusContext and App.tsx wire editor:request-ai-draft to expand and focus Omnibar', () => {
  const busContent = readWorkspaceFile('src/context/EditorEventBusContext.tsx');
  assert.ok(busContent.includes('export interface EditorRequestAiDraftPayload'));
  assert.ok(busContent.includes("'editor:request-ai-draft': EditorRequestAiDraftPayload;"));

  const appContent = readWorkspaceFile('src/App.tsx');
  assert.ok(appContent.includes("useEditorEventSubscription('editor:request-ai-draft'"));
  assert.ok(appContent.includes('setIsSection1Collapsed(false)'));
  assert.ok(appContent.includes('chatInputRef.current?.focus()'));
});

test('3. UnifiedEditor and OptimizedEditor support Undo/Redo, active format tracking, Horizontal Rule, and AI Draft trigger', () => {
  const optimizedContent = readWorkspaceFile('src/components/editor/OptimizedEditor.tsx');
  assert.ok(optimizedContent.includes('onActiveFormatsChange?: (formats: ActiveEditorFormats) => void'));
  assert.ok(optimizedContent.includes('onActiveFormatsChange={onActiveFormatsChange}'));

  const unifiedContent = readWorkspaceFile('src/components/editor/UnifiedEditor.tsx');
  assert.match(unifiedContent, /import\s*\{[^}]*Undo2[^}]*Redo2[^}]*Minus[^}]*Sparkles[^}]*\}\s*from\s*'lucide-react'/);
  assert.ok(unifiedContent.includes("handleApplyFormat('undo')"));
  assert.ok(unifiedContent.includes("handleApplyFormat('redo')"));
  assert.ok(unifiedContent.includes("handleApplyFormat('rule')"));
  assert.ok(unifiedContent.includes('onClick={handleRequestAiDraft}'));
  assert.ok(unifiedContent.includes('activeFormats.h1'));
  assert.ok(unifiedContent.includes('activeFormats.bold'));
  assert.ok(unifiedContent.includes('activeFormats.table'));
  assert.ok(unifiedContent.includes('onActiveFormatsChange={setActiveFormats}'));
  assert.ok(unifiedContent.includes('setHorizontalRule().run()'));
});

test('4. src/index.css restores proportional editorial hierarchy for Tiptap headings', () => {
  const cssContent = readWorkspaceFile('src/index.css');
  assert.match(cssContent, /\.tiptap-prosemirror-body\.ProseMirror h1\s*\{[^}]*calc\(var\(--editor-font-size,\s*13px\)\s*\*\s*1\.65\)/s);
  assert.match(cssContent, /\.tiptap-prosemirror-body\.ProseMirror h2\s*\{[^}]*calc\(var\(--editor-font-size,\s*13px\)\s*\*\s*1\.32\)/s);
  assert.match(cssContent, /\.tiptap-prosemirror-body\.ProseMirror h3\s*\{[^}]*calc\(var\(--editor-font-size,\s*13px\)\s*\*\s*1\.12\)/s);
  assert.match(cssContent, /\.tiptap-prosemirror-body\.ProseMirror h4\s*\{[^}]*calc\(var\(--editor-font-size,\s*13px\)\s*\*\s*1\.02\)/s);
});

test('5. Part 2 editorial measure toggle (max-w-3xl / max-w-5xl), px-10 py-8 breathing room, and strike active tracking', () => {
  const tiptapContent = readWorkspaceFile('src/components/editor/TiptapWysiwygEditor.tsx');
  assert.ok(tiptapContent.includes("strike: currentEditor.isActive('strike')"));
  assert.ok(tiptapContent.includes("canvasWidth === 'wide' ? 'max-w-5xl' : 'max-w-3xl'"));
  assert.ok(tiptapContent.includes('px-10 py-8'));

  const optimizedContent = readWorkspaceFile('src/components/editor/OptimizedEditor.tsx');
  assert.ok(optimizedContent.includes('canvasWidth={canvasWidth}'));
  assert.ok(optimizedContent.includes("canvasWidth === 'wide' ? 'max-w-5xl' : 'max-w-3xl'"));
  assert.ok(optimizedContent.includes('px-10 py-8'));

  const unifiedContent = readWorkspaceFile('src/components/editor/UnifiedEditor.tsx');
  assert.ok(unifiedContent.includes('activeFormats.strike'));
  assert.ok(unifiedContent.includes('text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.05]'));
  assert.ok(unifiedContent.includes('bg-white/[0.08] text-[var(--accent-primary)]'));
});

test('6. Part 3 selection sync hardens { text, from, to, blockType } across types, TiptapWysiwygEditor, OptimizedEditor, and UnifiedEditor', () => {
  const typesContent = readWorkspaceFile('src/types.ts');
  assert.match(typesContent, /export\s+type\s+EditorSelectionBlockType\s*=\s*'table'\s*\|\s*'heading'\s*\|\s*'codeBlock'\s*\|\s*'paragraph';/);
  assert.match(typesContent, /from\?:\s*number;/);
  assert.match(typesContent, /to\?:\s*number;/);
  assert.match(typesContent, /blockType\?:\s*EditorSelectionBlockType;/);

  const tiptapContent = readWorkspaceFile('src/components/editor/TiptapWysiwygEditor.tsx');
  assert.ok(tiptapContent.includes('detectTiptapBlockType'));
  assert.ok(tiptapContent.includes('onSelectionChangeRef.current?.({ text, from, to, blockType })'));

  const optimizedContent = readWorkspaceFile('src/components/editor/OptimizedEditor.tsx');
  assert.ok(optimizedContent.includes('detectMarkdownBlockType'));
  assert.ok(optimizedContent.includes('detectDomSelectionBlockType'));
  assert.ok(optimizedContent.includes('blockType,'));

  const unifiedContent = readWorkspaceFile('src/components/editor/UnifiedEditor.tsx');
  assert.ok(unifiedContent.includes("blockType: rawSel.blockType || 'paragraph'"));
  assert.ok(unifiedContent.includes('eventBus?.publishSelection(sel)'));
});
