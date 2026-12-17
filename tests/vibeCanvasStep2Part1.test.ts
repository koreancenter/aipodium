import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { JSDOM } from 'jsdom';
import { Editor } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import { Markdown } from 'tiptap-markdown';
import { renderMarkdownToHtml } from '../src/utils/markdownParser';
import { TiptapDiagramNode } from '../src/components/editor/TiptapWysiwygEditor';
import {
  normalizeDiagramPayload,
  DEFAULT_DIAGRAM_SHAPES,
  DiagramShape,
} from '../src/components/editor/InteractiveDiagramBlock';
import { computeDocumentTextStats } from '../src/components/editor/UnifiedEditor';

const readWorkspaceFile = (relPath: string): string =>
  fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf-8');

const setupJsdom = () => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>');
  (globalThis as any).window = dom.window;
  (globalThis as any).document = dom.window.document;
  (globalThis as any).HTMLElement = dom.window.HTMLElement;
  (globalThis as any).Node = dom.window.Node;
  (globalThis as any).requestAnimationFrame = (cb: () => void) => setTimeout(cb, 0);
  (globalThis as any).cancelAnimationFrame = (id: any) => clearTimeout(id);
  return dom;
};

test('Vibe Canvas Step 2 Part 1 — Interactive Vector Shape & Diagram Canvas Node', async (t) => {
  await t.test('InteractiveDiagramBlock supports box, circle, diamond, text, and arrow shapes with manipulation UI', () => {
    const src = readWorkspaceFile('src/components/editor/InteractiveDiagramBlock.tsx');
    assert.ok(src.includes("'box' | 'circle' | 'diamond' | 'text' | 'arrow'"));
    assert.ok(src.includes('NodeViewWrapper'));
    assert.ok(src.includes("handleAddShape('box')"));
    assert.ok(src.includes("handleAddShape('circle')"));
    assert.ok(src.includes("handleAddShape('diamond')"));
    assert.ok(src.includes("handleAddShape('text')"));
    assert.ok(src.includes("handleAddShape('arrow')"));
    assert.ok(src.includes("kind: 'resize'"));
    assert.ok(src.includes("kind: 'endpoint'"));
    assert.ok(src.includes("kind: 'canvas-height'"));
    assert.ok(src.includes('beginLabelEdit'));
    assert.ok(src.includes('BringToFront'));
    assert.ok(src.includes('handleBringForward'));
    assert.ok(src.includes('w-2 h-2 bg-white border border-[var(--accent-primary)]'));
    assert.ok(src.includes('min-h-[220px]'));
  });

  await t.test('TiptapWysiwygEditor registers TiptapDiagramNode (diagramBlock) and Slash command', () => {
    const src = readWorkspaceFile('src/components/editor/TiptapWysiwygEditor.tsx');
    const diagramSrc = readWorkspaceFile('src/components/editor/extensions/diagramBlockNode.ts');
    assert.ok(diagramSrc.includes("name: 'diagramBlock'"));
    assert.ok(diagramSrc.includes('ReactNodeViewRenderer(InteractiveDiagramBlock)'));
    assert.ok(src.includes("id: 'diagram'"));
    assert.ok(src.includes("label: '도형 캔버스'"));
    assert.ok(src.includes("'도형'"));
    assert.ok(src.includes("'diagram'"));
    assert.ok(src.includes("'shape'"));
    assert.ok(src.includes('TiptapDiagramNode'));
    assert.ok(diagramSrc.includes('language-diagram'));
  });

  await t.test('normalizeDiagramPayload sanitizes shapes, clamps height 220..600, and supports w/h shorthand', () => {
    const customShapes: DiagramShape[] = [
      { id: 's1', type: 'box', x: 20, y: 20, width: 120, height: 56, label: '카드', color: '#38BDF8' },
      { id: 's2', type: 'circle', x: 180, y: 30, width: 90, height: 60, label: '원형', color: '#34D399' },
      { id: 's3', type: 'diamond', x: 300, y: 30, width: 110, height: 70, label: '분기', color: '#FBBF24' },
      { id: 's4', type: 'text', x: 440, y: 40, width: 100, height: 32, label: '메모', color: '#FB7185' },
      { id: 's5', type: 'arrow', x: 140, y: 48, width: 40, height: 1, x2: 180, y2: 60, label: '연결', color: '#94A3B8' },
    ];
    const normalized = normalizeDiagramPayload({ height: 360, showGrid: false, shapes: customShapes });
    assert.equal(normalized.height, 360);
    assert.equal(normalized.showGrid, false);
    assert.equal(normalized.shapes.length, 5);
    assert.equal(normalized.shapes[4].x2, 180);
    assert.equal(normalized.shapes[4].y2, 60);

    const clampedLow = normalizeDiagramPayload({ height: 120, shapes: [{ id: 'x', type: 'box', x: 10, y: 10, w: 150, h: 64 }] });
    assert.equal(clampedLow.height, 220);
    assert.equal(clampedLow.shapes[0].width, 150);
    assert.equal(clampedLow.shapes[0].height, 64);

    const clampedHigh = normalizeDiagramPayload({ height: 900, shapes: customShapes });
    assert.equal(clampedHigh.height, 600);
  });

  await t.test('markdownParser renders both diagram and legacy vibe-diagram fences safely, and stats ignore JSON noise', () => {
    const payload = JSON.stringify({
      height: 300,
      showGrid: true,
      shapes: DEFAULT_DIAGRAM_SHAPES,
    });
    const md = `앞 문단\n\n\`\`\`diagram\n${payload}\n\`\`\`\n\n뒤 문단`;
    const html = renderMarkdownToHtml(md);

    assert.ok(html.includes('vibe-diagram-block'));
    assert.ok(html.includes('vibe-diagram-payload'));
    assert.ok(html.includes('<svg'));
    assert.ok(html.includes('<path'));
    assert.ok(html.includes('아이디어 구상'));
    assert.ok(html.includes('핵심 실행 단계'));

    const legacyMd = `앞 문단\n\n\`\`\`vibe-diagram\n${payload}\n\`\`\`\n\n뒤 문단`;
    const legacyHtml = renderMarkdownToHtml(legacyMd);
    assert.ok(legacyHtml.includes('vibe-diagram-block'));

    const stats = computeDocumentTextStats(md);
    assert.equal(stats.wordCount, 4); // 앞, 문단, 뒤, 문단
    const legacyStats = computeDocumentTextStats(legacyMd);
    assert.equal(legacyStats.wordCount, 4);
  });

  await t.test('Tiptap diagramBlock round-trips all 5 shapes cleanly across Markdown <-> HTML <-> JSON', () => {
    setupJsdom();
    const allShapes: DiagramShape[] = [
      { id: 'b1', type: 'box', x: 40, y: 40, width: 140, height: 60, label: '사각 노드', color: '#38BDF8' },
      { id: 'c1', type: 'circle', x: 220, y: 40, width: 100, height: 70, label: '원형 노드', color: '#34D399' },
      { id: 'd1', type: 'diamond', x: 360, y: 40, width: 120, height: 72, label: '조건', color: '#FBBF24' },
      { id: 't1', type: 'text', x: 520, y: 50, width: 100, height: 32, label: '라벨', color: '#FB7185' },
      { id: 'a1', type: 'arrow', x: 180, y: 70, width: 40, height: 1, x2: 220, y2: 75, label: '흐름', color: '#94A3B8' },
    ];

    const editor = new Editor({
      extensions: [StarterKit, TiptapDiagramNode, Markdown.configure({ html: true })],
      content: '<p>상단 텍스트</p>',
    });

    editor.commands.focus('end');
    const inserted = (editor.chain().focus() as any)
      .setDiagramBlock({ height: 340, showGrid: true, shapes: allShapes })
      .run();
    assert.equal(inserted, true);

    const md = (editor.storage as any).markdown.getMarkdown();
    assert.ok(md.includes('```diagram\n'));
    assert.ok(!md.includes('```vibe-diagram\n'));
    assert.ok(md.includes('"type":"diamond"'));
    assert.ok(md.includes('"type":"arrow"'));

    // Re-parse rendered HTML into a fresh Editor instance
    const html = renderMarkdownToHtml(md)
      .replace(/^<div class="markdown-body[^"]*">([\s\S]*)<\/div>$/i, '$1')
      .replace(/<p\b[^>]*>\s*<\/p>/gi, '');

    const editor2 = new Editor({
      extensions: [StarterKit, TiptapDiagramNode, Markdown.configure({ html: true })],
      content: html,
    });

    const diagramNode = (editor2.getJSON().content || []).find((n: any) => n.type === 'diagramBlock');
    assert.ok(diagramNode);
    assert.equal(diagramNode?.attrs?.height, 340);
    assert.equal(diagramNode?.attrs?.shapes?.length, 5);
    assert.deepEqual(
      diagramNode?.attrs?.shapes?.map((s: DiagramShape) => s.type),
      ['box', 'circle', 'diamond', 'text', 'arrow']
    );

    editor.destroy();
    editor2.destroy();
  });
});
