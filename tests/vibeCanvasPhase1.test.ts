import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const readWorkspaceFile = (relPath: string): string =>
  fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf-8');

test('1. LexicalEditorEngine replaces Tiptap with memo and vibe-canvas modes', () => {
  const content = readWorkspaceFile('src/components/editor/LexicalEditorEngine.tsx');
  assert.ok(content.includes("editorMode?: 'memo' | 'vibe-canvas'"));
  assert.ok(content.includes('LexicalComposer'));
  assert.ok(content.includes('RichTextPlugin'));
  assert.ok(content.includes('TablePlugin'));
  assert.ok(content.includes('MarkdownShortcutPlugin'));
  assert.ok(content.includes('TextFloatingBubbleMenu'));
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
  assert.match(unifiedContent, /import\s*\{[^}]*Undo2[^}]*Redo2[^}]*Minus[^}]*Bot[^}]*\}\s*from\s*'lucide-react'/);
  assert.ok(unifiedContent.includes("handleApplyFormat('undo')"));
  assert.ok(unifiedContent.includes("handleApplyFormat('redo')"));
  assert.ok(unifiedContent.includes("handleApplyFormat('rule')"));
  assert.ok(unifiedContent.includes('onClick={handleRequestAiDraft}'));
  assert.ok(unifiedContent.includes('activeFormats.h1'));
  assert.ok(unifiedContent.includes('activeFormats.bold'));
  assert.ok(unifiedContent.includes('activeFormats.table'));
  assert.ok(unifiedContent.includes('onActiveFormatsChange={setActiveFormats}'));
});

test('4. Part 2 editorial measure toggle (max-w-3xl / max-w-5xl) and strike active tracking', () => {
  const lexicalContent = readWorkspaceFile('src/components/editor/LexicalEditorEngine.tsx');
  assert.ok(lexicalContent.includes("const strike = selection.hasFormat('strikethrough')"));
  assert.ok(lexicalContent.includes("canvasWidth === 'full'"));
  assert.ok(lexicalContent.includes("'max-w-5xl'"));
  assert.ok(lexicalContent.includes("'max-w-3xl'"));
  assert.ok(lexicalContent.includes('px-10 py-8'));

  const optimizedContent = readWorkspaceFile('src/components/editor/OptimizedEditor.tsx');
  assert.ok(optimizedContent.includes('canvasWidth={canvasWidth}'));

  const unifiedContent = readWorkspaceFile('src/components/editor/UnifiedEditor.tsx');
  assert.ok(unifiedContent.includes('activeFormats.strike'));
  assert.ok(unifiedContent.includes('text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.05]'));
  assert.ok(unifiedContent.includes('bg-white/[0.08] text-[var(--accent-primary)]'));
});

test('5. Part 3 selection sync hardens { text, from, to, blockType } across types, LexicalEditorEngine, OptimizedEditor, and UnifiedEditor', () => {
  const typesContent = readWorkspaceFile('src/types.ts');
  assert.match(typesContent, /export\s+type\s+EditorSelectionBlockType\s*=\s*'table'\s*\|\s*'heading'\s*\|\s*'codeBlock'\s*\|\s*'paragraph';/);
  assert.match(typesContent, /from\?:\s*number;/);
  assert.match(typesContent, /to\?:\s*number;/);
  assert.match(typesContent, /blockType\?:\s*EditorSelectionBlockType;/);

  const lexicalContent = readWorkspaceFile('src/components/editor/LexicalEditorEngine.tsx');
  assert.ok(lexicalContent.includes('blockType'));

  const unifiedContent = readWorkspaceFile('src/components/editor/UnifiedEditor.tsx');
  assert.ok(unifiedContent.includes("blockType: rawSel.blockType || 'paragraph'"));
  assert.ok(unifiedContent.includes('eventBus?.publishSelection(sel)'));
});
