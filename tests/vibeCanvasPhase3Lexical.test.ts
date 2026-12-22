import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { CalloutNode, CALLOUT_VARIANTS } from '../src/components/editor/lexical/nodes/CalloutNode';
import { CollapsibleNode } from '../src/components/editor/lexical/nodes/CollapsibleNode';
import { EquationNode } from '../src/components/editor/lexical/nodes/EquationNode';
import { PageBreakNode } from '../src/components/editor/lexical/nodes/PageBreakNode';
import {
  VIBE_MARKDOWN_TRANSFORMERS,
  PAGE_BREAK_TRANSFORMER,
  EQUATION_BLOCK_TRANSFORMER,
  CALLOUT_TRANSFORMER,
  COLLAPSIBLE_TRANSFORMER,
} from '../src/components/editor/lexical/transformers';
import { CODE_BLOCK_LANGUAGES } from '../src/components/editor/lexical/CodeBlockHeaderPlugin';

const readWorkspaceFile = (relPath: string): string =>
  fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf-8');

test('Phase 3 — Vibe Canvas Rich Authoring Suite on Lexical', async (t) => {
  await t.test('Custom Lexical DecoratorNodes define static types and metadata', () => {
    assert.equal(CalloutNode.getType(), 'callout');
    assert.equal(CollapsibleNode.getType(), 'collapsible');
    assert.equal(EquationNode.getType(), 'equation');
    assert.equal(PageBreakNode.getType(), 'page-break');
    assert.equal(CALLOUT_VARIANTS.length, 4);
    assert.deepEqual(
      CALLOUT_VARIANTS.map((v) => v.id),
      ['info', 'tip', 'warning', 'important']
    );
  });

  await t.test('VIBE_MARKDOWN_TRANSFORMERS registers all 4 custom Phase 3 transformers', () => {
    assert.ok(VIBE_MARKDOWN_TRANSFORMERS.includes(PAGE_BREAK_TRANSFORMER));
    assert.ok(VIBE_MARKDOWN_TRANSFORMERS.includes(EQUATION_BLOCK_TRANSFORMER));
    assert.ok(VIBE_MARKDOWN_TRANSFORMERS.includes(CALLOUT_TRANSFORMER));
    assert.ok(VIBE_MARKDOWN_TRANSFORMERS.includes(COLLAPSIBLE_TRANSFORMER));
  });

  await t.test('SlashCommandPlugin uses LexicalTypeaheadMenuPlugin with Korean commands and AI Draft trigger', () => {
    const src = readWorkspaceFile('src/components/editor/lexical/SlashCommandPlugin.tsx');
    assert.ok(src.includes('LexicalTypeaheadMenuPlugin'));
    assert.ok(src.includes('useBasicTypeaheadTriggerMatch'));
    assert.ok(src.includes('id="lexical-slash-command-menu"'));
    assert.ok(src.includes('AI 초안 작성'));
    assert.ok(src.includes('콜아웃 박스'));
    assert.ok(src.includes('접기 / 펼치기'));
    assert.ok(src.includes('수식 블록'));
    assert.ok(src.includes('페이지 나누기'));
    assert.ok(src.includes("new CustomEvent('editor:request-ai-draft'"));
  });

  await t.test('DraggableBlockPlugin provides hover handle, quick add, and drag reordering', () => {
    const src = readWorkspaceFile('src/components/editor/lexical/DraggableBlockPlugin.tsx');
    assert.ok(src.includes('id="lexical-draggable-block-handle"'));
    assert.ok(src.includes('id="lexical-draggable-drop-indicator"'));
    assert.ok(src.includes('targetNode.insertBefore(sourceNode)'));
    assert.ok(src.includes('targetNode.insertAfter(sourceNode)'));
  });

  await t.test('CodeBlockHeaderPlugin exposes language selector and copy action', () => {
    assert.ok(CODE_BLOCK_LANGUAGES.length >= 8);
    assert.ok(CODE_BLOCK_LANGUAGES.some((l) => l.id === 'typescript'));
    assert.ok(CODE_BLOCK_LANGUAGES.some((l) => l.id === 'python'));
    const src = readWorkspaceFile('src/components/editor/lexical/CodeBlockHeaderPlugin.tsx');
    assert.ok(src.includes('id="lexical-code-block-toolbar"'));
    assert.ok(src.includes('node.setLanguage(nextLang)'));
  });

  await t.test('LexicalEditorEngine and UnifiedEditor wire all Phase 3 nodes, plugins, and toolbar triggers', () => {
    const engineSrc = readWorkspaceFile('src/components/editor/LexicalEditorEngine.tsx');
    assert.ok(engineSrc.includes('CalloutNode'));
    assert.ok(engineSrc.includes('CollapsibleNode'));
    assert.ok(engineSrc.includes('EquationNode'));
    assert.ok(engineSrc.includes('PageBreakNode'));
    assert.ok(engineSrc.includes('<SlashCommandPlugin'));
    assert.ok(engineSrc.includes('<DraggableBlockPlugin'));
    assert.ok(engineSrc.includes('<CodeBlockHeaderPlugin'));

    const unifiedSrc = readWorkspaceFile('src/components/editor/UnifiedEditor.tsx');
    assert.ok(unifiedSrc.includes('id="vibe-insert-callout-btn"'));
    assert.ok(unifiedSrc.includes('id="vibe-insert-equation-btn"'));
    assert.ok(unifiedSrc.includes('id="vibe-insert-pagebreak-btn"'));
  });
});
