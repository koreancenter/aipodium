import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { computeStrokesBoundingBox, type Stroke } from '../src/components/editor/FreeformDrawingOverlay.tsx';

test('FreeformDrawingOverlay unit tests', async (t) => {
  await t.test('stroke point recording and interpolation math', () => {
    interface StrokePoint {
      x: number;
      y: number;
    }
    const points: StrokePoint[] = [
      { x: 10, y: 10 },
      { x: 20, y: 20 },
      { x: 30, y: 30 },
    ];
    assert.equal(points.length, 3);
    const midX = (points[0].x + points[1].x) / 2;
    const midY = (points[0].y + points[1].y) / 2;
    assert.equal(midX, 15);
    assert.equal(midY, 15);
  });

  await t.test('undo and redo stack operations on drawing strokes', () => {
    let strokes: Stroke[] = [];
    let redoStack: Stroke[] = [];

    const stroke1: Stroke = { tool: 'pen', color: '#6366f1', size: 3, points: [{ x: 5, y: 5 }] };
    const stroke2: Stroke = { tool: 'highlighter', color: '#fbbf24', size: 8, points: [{ x: 15, y: 15 }] };

    // Draw 2 strokes
    strokes.push(stroke1);
    strokes.push(stroke2);
    assert.equal(strokes.length, 2);

    // Undo once
    const last = strokes.pop()!;
    redoStack.push(last);
    assert.equal(strokes.length, 1);
    assert.equal(redoStack.length, 1);
    assert.equal(redoStack[0].tool, 'highlighter');

    // Redo once
    const restored = redoStack.pop()!;
    strokes.push(restored);
    assert.equal(strokes.length, 2);
    assert.equal(redoStack.length, 0);

    // Clear all
    strokes = [];
    redoStack = [];
    assert.equal(strokes.length, 0);
  });

  await t.test('computeStrokesBoundingBox crops tightly around pen and highlighter strokes with 20px padding', () => {
    const strokes: Stroke[] = [
      { tool: 'pen', color: '#38BDF8', size: 4, points: [{ x: 100, y: 120 }, { x: 200, y: 180 }] },
      { tool: 'highlighter', color: '#FACC15', size: 6, points: [{ x: 240, y: 150 }] },
      // Eraser strokes should not expand bounding box
      { tool: 'eraser', color: '#000000', size: 20, points: [{ x: 0, y: 0 }, { x: 999, y: 999 }] },
    ];

    const bounds = computeStrokesBoundingBox(strokes, 20);
    assert.ok(bounds !== null);
    // Pen radius = 4/2 = 2 => minX=98, minY=118; Highlighter radius = 6*2 = 12 => maxX=252, maxY=182
    assert.equal(bounds.minX, 98);
    assert.equal(bounds.minY, 118);
    assert.equal(bounds.maxX, 252);
    assert.equal(bounds.maxY, 182);
    assert.equal(bounds.width, 154 + 40);
    assert.equal(bounds.height, 64 + 40);
    assert.equal(bounds.offsetX, -98 + 20);
    assert.equal(bounds.offsetY, -118 + 20);
  });

  await t.test('computeStrokesBoundingBox returns null when only eraser or empty strokes exist', () => {
    assert.equal(computeStrokesBoundingBox([]), null);
    assert.equal(
      computeStrokesBoundingBox([{ tool: 'eraser', color: '#000', size: 10, points: [{ x: 10, y: 10 }] }]),
      null
    );
  });

  await t.test('markdown image insertion string generation', () => {
    const fakeDataUrl = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
    const markdownImage = `\n\n![자유 형식 메모](${fakeDataUrl})\n\n`;
    assert.ok(markdownImage.includes('![자유 형식 메모]('));
    assert.ok(markdownImage.includes(fakeDataUrl));
  });

  await t.test('null and undefined stroke safety in strokes array', () => {
    const strokes: any[] = [
      null,
      undefined,
      { tool: 'pen', color: '#6366f1', size: 3, points: null },
      { tool: 'pen', color: '#6366f1', size: 3, points: [] },
      { tool: 'pen', color: '#6366f1', size: 3, points: [{ x: 5, y: 5 }] },
    ];

    // Simulating replay filter
    const validStrokes = strokes.filter((s) => s && s.points && s.points.length > 0);
    assert.equal(validStrokes.length, 1);
    assert.equal(validStrokes[0].points[0].x, 5);

    // Simulating replay loop without crash
    for (const stroke of strokes) {
      if (!stroke || !stroke.points || stroke.points.length === 0) continue;
      assert.ok(stroke.points.length > 0);
    }
  });

  await t.test('FreeformDrawingOverlay uses auto-crop export, auto-closes on insert, and uses ultra-slim icon controls', () => {
    const src = fs.readFileSync(path.resolve('src/components/editor/FreeformDrawingOverlay.tsx'), 'utf8');
    assert.ok(src.includes('exportCroppedDrawingDataUrl'));
    assert.ok(src.includes('onInsertImageToEditor(dataUrl);'));
    assert.ok(src.includes('onClose();'));
    // Removed left title label inside #freeform-drawing-toolbar
    const toolbarSlice = src.slice(src.indexOf('id="freeform-drawing-toolbar"'), src.indexOf('<canvas'));
    assert.equal(toolbarSlice.includes('자유 형식 메모'), false);
    assert.equal(toolbarSlice.includes('>투명<'), false);
    assert.equal(toolbarSlice.includes('>모눈<'), false);
    assert.equal(toolbarSlice.includes('>칠판<'), false);
    assert.ok(src.includes('dotPx: 4'));
    assert.ok(src.includes('dotPx: 7'));
    assert.ok(src.includes('dotPx: 11'));
    assert.ok(toolbarSlice.includes('w-6 h-6'));
    assert.ok(toolbarSlice.includes('title={t.background}'));
    assert.ok(toolbarSlice.includes('flex-wrap'));
    assert.ok(toolbarSlice.includes('<span>{t.insert}</span>'));
    assert.ok(toolbarSlice.includes('title={t.close}'));
  });

  await t.test('TiptapWysiwygEditor supports Image nodes with sketch styling, markdown serialization, and unwraps figure/markdown-body wrappers', () => {
    const tiptapSrc = fs.readFileSync(path.resolve('src/components/editor/TiptapWysiwygEditor.tsx'), 'utf8');
    assert.ok(tiptapSrc.includes('TiptapImageNode'));
    assert.ok(tiptapSrc.includes("name: 'image'"));
    assert.ok(tiptapSrc.includes('max-w-full rounded-lg border border-white/[0.08] my-3 bg-white/[0.02]'));
    assert.ok(tiptapSrc.includes('addStorage()'));
    assert.ok(tiptapSrc.includes('renderMarkdownForTiptapHtml'));
    assert.ok(tiptapSrc.includes('markdown-body'));

    const unifiedSrc = fs.readFileSync(path.resolve('src/components/editor/UnifiedEditor.tsx'), 'utf8');
    assert.ok(unifiedSrc.includes('internalTiptapRef.current.insertFormattedMarkdown(imageMd)'));
  });
});

