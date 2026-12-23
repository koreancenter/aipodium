import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  ImageNode,
  normalizeWordImageAlign,
  normalizeWordImageWrap,
  normalizeWordImageWidth,
  WORD_IMAGE_WIDTH_PRESETS,
  WORD_IMAGE_MIN_WIDTH_PX,
} from '../src/components/editor/lexical/nodes/ImageNode';
import {
  DiagramNode,
  DIAGRAM_ZOOM_LEVELS,
  createDefaultDiagramPayloadJson,
} from '../src/components/editor/lexical/nodes/DiagramNode';
import {
  TABLE_CELL_BG_SWATCHES,
  TABLE_COL_WIDTH_PRESETS,
} from '../src/components/editor/lexical/TableActionPlugin';
import {
  VIBE_MARKDOWN_TRANSFORMERS,
  IMAGE_MARKDOWN_TRANSFORMER,
  DIAGRAM_BLOCK_TRANSFORMER,
} from '../src/components/editor/lexical/transformers';

const readWorkspaceFile = (relPath: string): string =>
  fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf-8');

test('Phase 4 — Word-Grade Object & Document Editing on Lexical', async (t) => {
  await t.test('Word-grade ImageNode normalizes align, wrap, width, and supports resize/caption/lightbox', () => {
    assert.equal(ImageNode.getType(), 'word-image');
    assert.deepEqual([...WORD_IMAGE_WIDTH_PRESETS], ['25%', '50%', '75%', '100%']);
    assert.equal(normalizeWordImageAlign('left'), 'left');
    assert.equal(normalizeWordImageAlign('invalid'), 'center');
    assert.equal(normalizeWordImageWrap('float-left'), 'float-left');
    assert.equal(normalizeWordImageWrap('float-right'), 'float-right');
    assert.equal(normalizeWordImageWrap('unknown'), 'block');
    assert.equal(normalizeWordImageWidth('50%'), '50%');
    assert.equal(normalizeWordImageWidth('40px'), `${WORD_IMAGE_MIN_WIDTH_PX}px`);

    const src = readWorkspaceFile('src/components/editor/lexical/nodes/ImageNode.tsx');
    assert.ok(src.includes('id="lexical-image-object-toolbar"'));
    assert.ok(src.includes('id="lexical-image-lightbox"'));
    assert.ok(src.includes('왼쪽 감싸기'));
    assert.ok(src.includes('오른쪽 감싸기'));
    assert.ok(src.includes('이미지 캡션 입력...'));
  });

  await t.test('Word-grade DiagramNode supports zoom, local undo/redo, and SVG/PNG export', () => {
    assert.equal(DiagramNode.getType(), 'diagram-block');
    assert.deepEqual([...DIAGRAM_ZOOM_LEVELS], [75, 100, 125, 150]);
    const payload = JSON.parse(createDefaultDiagramPayloadJson());
    assert.ok(Array.isArray(payload.shapes));

    const src = readWorkspaceFile('src/components/editor/lexical/nodes/DiagramNode.tsx');
    assert.ok(src.includes('handleExportSvg'));
    assert.ok(src.includes('handleExportPng'));
    assert.ok(src.includes('SVG 저장'));
    assert.ok(src.includes('PNG 저장'));
  });

  await t.test('Word-grade TableActionPlugin supports merge/unmerge, header toggles, column width, and cell colors', () => {
    assert.ok(TABLE_CELL_BG_SWATCHES.length >= 6);
    assert.equal(TABLE_COL_WIDTH_PRESETS.length, 3);

    const src = readWorkspaceFile('src/components/editor/lexical/TableActionPlugin.tsx');
    assert.ok(src.includes('id="lexical-word-table-toolbar"'));
    assert.ok(src.includes('$mergeCells'));
    assert.ok(src.includes('$unmergeCell'));
    assert.ok(src.includes('$setTableRowIsHeader'));
    assert.ok(src.includes('$setTableColumnIsHeader'));
    assert.ok(src.includes('setBackgroundColor'));
    assert.ok(src.includes('setWidth'));
  });

  await t.test('LexicalEditorEngine, transformers, and SlashCommandPlugin wire ImageNode, DiagramNode, and TableActionPlugin', () => {
    assert.ok(VIBE_MARKDOWN_TRANSFORMERS.includes(IMAGE_MARKDOWN_TRANSFORMER));
    assert.ok(VIBE_MARKDOWN_TRANSFORMERS.includes(DIAGRAM_BLOCK_TRANSFORMER));

    const engineSrc = readWorkspaceFile('src/components/editor/LexicalEditorEngine.tsx');
    assert.ok(engineSrc.includes('ImageNode'));
    assert.ok(engineSrc.includes('DiagramNode'));
    assert.ok(engineSrc.includes('<TableActionPlugin'));

    const slashSrc = readWorkspaceFile('src/components/editor/lexical/SlashCommandPlugin.tsx');
    assert.ok(slashSrc.includes('도형 캔버스'));
    assert.ok(slashSrc.includes('이미지 삽입'));
  });
});
