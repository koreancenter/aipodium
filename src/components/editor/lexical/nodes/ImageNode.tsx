import React, { useState, useRef, useCallback, useEffect } from 'react';
import {
  DecoratorNode,
  type DOMConversionMap,
  type DOMExportOutput,
  type EditorConfig,
  type LexicalEditor,
  type LexicalNode,
  type NodeKey,
  type SerializedLexicalNode,
  type Spread,
  $getNodeByKey,
} from 'lexical';
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import {
  AlignLeft,
  AlignCenter,
  AlignRight,
  Maximize2,
  Trash2,
  Type,
  WrapText,
  PanelLeft,
  PanelRight,
  Copy,
  Scissors,
  X,
} from 'lucide-react';
import { sanitizeUrl } from '../../../../utils/securitySanitizer';

export type WordImageAlign = 'left' | 'center' | 'right';
export type WordImageWrap = 'block' | 'float-left' | 'float-right';

export const WORD_IMAGE_WIDTH_PRESETS = ['25%', '50%', '75%', '100%'] as const;
export const WORD_IMAGE_MIN_WIDTH_PX = 96;

export type SerializedImageNode = Spread<
  {
    src: string;
    alt: string;
    width: string | null;
    align: WordImageAlign;
    wrap: WordImageWrap;
    caption: string;
  },
  SerializedLexicalNode
>;

export function normalizeWordImageAlign(raw: unknown): WordImageAlign {
  if (raw === 'center' || raw === 'right' || raw === 'left') return raw;
  return 'center';
}

export function normalizeWordImageWrap(raw: unknown): WordImageWrap {
  if (raw === 'float-left' || raw === 'float-right' || raw === 'block') return raw;
  return 'block';
}

export function normalizeWordImageWidth(raw: unknown): string | null {
  if (raw === null || raw === undefined || raw === '' || raw === 'auto') return null;
  const str = String(raw).trim().toLowerCase();
  const pct = str.match(/^(\d+(?:\.\d+)?)%$/);
  if (pct) {
    const clamped = Math.max(10, Math.min(100, Math.round(Number(pct[1]))));
    return `${clamped}%`;
  }
  const px = str.match(/^(\d+(?:\.\d+)?)(?:px)?$/);
  if (px) {
    const clamped = Math.max(WORD_IMAGE_MIN_WIDTH_PX, Math.round(Number(px[1])));
    return `${clamped}px`;
  }
  return null;
}

const WordImageComponent: React.FC<{
  nodeKey: NodeKey;
  src: string;
  alt: string;
  width: string | null;
  align: WordImageAlign;
  wrap: WordImageWrap;
  caption: string;
}> = ({ nodeKey, src, alt, width, align, wrap, caption }) => {
  const [editor] = useLexicalComposerContext();
  const safeSrc = sanitizeUrl(src);
  const [isSelected, setIsSelected] = useState(false);
  const [isEditingAlt, setIsEditingAlt] = useState(false);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [localCaption, setLocalCaption] = useState(caption);
  const [localAlt, setLocalAlt] = useState(alt);
  const [dragWidthPx, setDragWidthPx] = useState<number | null>(null);
  const [dimensionBadge, setDimensionBadge] = useState<string | null>(null);

  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{
    direction: 'e' | 'w' | 'se' | 'sw' | 'ne' | 'nw';
    startClientX: number;
    startWidthPx: number;
    containerWidthPx: number;
    latestWidthCss: string | null;
  } | null>(null);

  useEffect(() => {
    setLocalCaption(caption);
  }, [caption]);

  useEffect(() => {
    setLocalAlt(alt);
  }, [alt]);

  const updateNode = useCallback(
    (patch: Partial<{ alt: string; width: string | null; align: WordImageAlign; wrap: WordImageWrap; caption: string }>) => {
      editor.update(() => {
        const node = $getNodeByKey(nodeKey);
        if ($isImageNode(node)) {
          if (patch.alt !== undefined) node.setAlt(patch.alt);
          if (patch.width !== undefined) node.setWidth(patch.width);
          if (patch.align !== undefined) node.setAlign(patch.align);
          if (patch.wrap !== undefined) node.setWrap(patch.wrap);
          if (patch.caption !== undefined) node.setCaption(patch.caption);
        }
      });
    },
    [editor, nodeKey]
  );

  const handleDelete = useCallback(() => {
    editor.update(() => {
      const node = $getNodeByKey(nodeKey);
      if (node) node.remove();
    });
  }, [editor, nodeKey]);

  const handleCopyObject = useCallback(
    (cut = false) => {
      const serializedNode: SerializedImageNode = {
        type: 'word-image',
        version: 1,
        src,
        alt: localAlt,
        width,
        align,
        wrap,
        caption: localCaption,
      };
      try {
        window.dispatchEvent(
          new CustomEvent('lexical:object-clipboard-write', {
            detail: { node: serializedNode, cut, nodeKey },
          })
        );
      } catch {}
      if (cut) {
        handleDelete();
      }
    },
    [align, handleDelete, localAlt, localCaption, nodeKey, src, width, wrap]
  );

  // Deselect when clicking outside
  useEffect(() => {
    if (!isSelected) return;
    const handleOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setIsSelected(false);
        setIsEditingAlt(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [isSelected]);

  // Escape closes lightbox
  useEffect(() => {
    if (!isLightboxOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsLightboxOpen(false);
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [isLightboxOpen]);

  // Pointer resize tracking (aspect-ratio locked via width)
  useEffect(() => {
    const handleMove = (e: PointerEvent) => {
      const drag = dragStateRef.current;
      if (!drag) return;
      const dx = e.clientX - drag.startClientX;
      const isLeftSide = drag.direction === 'w' || drag.direction === 'nw' || drag.direction === 'sw';
      let delta = isLeftSide ? -dx : dx;
      if (wrap === 'block' && align === 'center') {
        delta *= 2;
      }
      const maxPx = Math.max(WORD_IMAGE_MIN_WIDTH_PX, drag.containerWidthPx);
      const nextPx = Math.max(WORD_IMAGE_MIN_WIDTH_PX, Math.min(maxPx, Math.round(drag.startWidthPx + delta)));
      const pct = Math.min(100, Math.round((nextPx / maxPx) * 100));
      setDragWidthPx(nextPx);
      if (nextPx >= maxPx - 4) {
        drag.latestWidthCss = '100%';
        setDimensionBadge('100%');
      } else {
        drag.latestWidthCss = `${nextPx}px`;
        setDimensionBadge(`${nextPx}px · ${pct}%`);
      }
    };

    const handleUp = () => {
      const drag = dragStateRef.current;
      if (!drag) return;
      const finalWidth = drag.latestWidthCss;
      dragStateRef.current = null;
      setDragWidthPx(null);
      setDimensionBadge(null);
      if (finalWidth) {
        updateNode({ width: finalWidth });
      }
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
    };
  }, [align, wrap, updateNode]);

  const startResize = (direction: 'e' | 'w' | 'se' | 'sw' | 'ne' | 'nw') => (e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const frameEl = frameRef.current;
    const containerEl = wrapperRef.current?.parentElement || wrapperRef.current;
    if (!frameEl || !containerEl) return;
    const startWidthPx = frameEl.getBoundingClientRect().width;
    const containerWidthPx = containerEl.getBoundingClientRect().width || 720;
    dragStateRef.current = {
      direction,
      startClientX: e.clientX,
      startWidthPx,
      containerWidthPx,
      latestWidthCss: width,
    };
    setDragWidthPx(Math.round(startWidthPx));
    setDimensionBadge(`${Math.round(startWidthPx)}px`);
    setIsSelected(true);
  };

  if (!safeSrc) return null;

  const wrapperLayoutClass =
    wrap === 'float-left'
      ? 'float-left mr-4 mb-2 max-w-[60%]'
      : wrap === 'float-right'
      ? 'float-right ml-4 mb-2 max-w-[60%]'
      : align === 'center'
      ? 'flex flex-col items-center w-full my-4 clear-both'
      : align === 'right'
      ? 'flex flex-col items-end w-full my-4 clear-both'
      : 'flex flex-col items-start w-full my-4 clear-both';

  const activeWidth = dragWidthPx !== null ? `${dragWidthPx}px` : width || undefined;

  return (
    <>
      <figure
        ref={wrapperRef}
        data-lexical-word-image="true"
        data-lexical-object-key={nodeKey}
        data-align={align}
        data-wrap={wrap}
        contentEditable={false}
        draggable
        onDragStart={(e) => {
          e.dataTransfer.effectAllowed = 'move';
          try {
            e.dataTransfer.setData('application/x-aipodium-node-key', nodeKey);
            e.dataTransfer.setData('text/plain', nodeKey);
          } catch {}
        }}
        onClick={(e) => {
          e.stopPropagation();
          setIsSelected(true);
        }}
        className={`relative select-none ${wrapperLayoutClass}`}
      >
        {/* Floating Word-Grade Object Toolbar (Icon-Only) */}
        {isSelected && (
          <div
            id="lexical-image-object-toolbar"
            onMouseDown={(e) => e.stopPropagation()}
            className="mb-2 z-30 flex items-center gap-0.5 rounded-xl bg-[var(--bg-elevated)]/95 backdrop-blur-xl border border-white/[0.1] p-1 shadow-[0_12px_28px_-8px_rgba(0,0,0,0.85)] print:hidden"
          >
            {/* Alignment */}
            {(
              [
                { id: 'left', label: '왼쪽 정렬', Icon: AlignLeft },
                { id: 'center', label: '가운데 정렬', Icon: AlignCenter },
                { id: 'right', label: '오른쪽 정렬', Icon: AlignRight },
              ] as const
            ).map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => updateNode({ align: id, wrap: 'block' })}
                className={`w-6 h-6 rounded flex items-center justify-center transition cursor-pointer ${
                  wrap === 'block' && align === id
                    ? 'bg-[var(--accent-primary)]/20 text-[var(--accent-primary)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.06]'
                }`}
                title={label}
                aria-label={label}
              >
                <Icon className="w-3.5 h-3.5" />
              </button>
            ))}

            <div className="w-px h-3.5 bg-white/[0.08] mx-0.5" />

            {/* Text Wrap (Icon-Only) */}
            {(
              [
                { id: 'block', label: '줄 바꿈', Icon: WrapText },
                { id: 'float-left', label: '왼쪽 감싸기', Icon: PanelLeft },
                { id: 'float-right', label: '오른쪽 감싸기', Icon: PanelRight },
              ] as const
            ).map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() =>
                  updateNode({
                    wrap: id,
                    width: id !== 'block' && !width ? '45%' : width,
                  })
                }
                className={`w-6 h-6 rounded flex items-center justify-center transition cursor-pointer ${
                  wrap === id
                    ? 'bg-[var(--accent-primary)]/20 text-[var(--accent-primary)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.06]'
                }`}
                title={label}
                aria-label={label}
              >
                <Icon className="w-3.5 h-3.5" />
              </button>
            ))}

            <div className="w-px h-3.5 bg-white/[0.08] mx-0.5" />

            {/* Alt text, Zoom Lightbox, Copy, Cut, Delete (Icon-Only) */}
            <button
              type="button"
              onClick={() => setIsEditingAlt((v) => !v)}
              className={`w-6 h-6 rounded flex items-center justify-center transition cursor-pointer ${
                isEditingAlt
                  ? 'bg-white/[0.1] text-[var(--text-main)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.06]'
              }`}
              title="대체 텍스트 편집"
              aria-label="대체 텍스트 편집"
            >
              <Type className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setIsLightboxOpen(true)}
              className="w-6 h-6 rounded flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.06] transition cursor-pointer"
              title="원본 크게 보기"
              aria-label="원본 크게 보기"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => handleCopyObject(false)}
              className="w-6 h-6 rounded flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.06] transition cursor-pointer"
              title="이미지 복사"
              aria-label="이미지 복사"
            >
              <Copy className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => handleCopyObject(true)}
              className="w-6 h-6 rounded flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.06] transition cursor-pointer"
              title="이미지 잘라내기"
              aria-label="이미지 잘라내기"
            >
              <Scissors className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleDelete}
              className="w-6 h-6 rounded flex items-center justify-center text-[var(--text-muted)] hover:text-rose-400 hover:bg-rose-500/10 transition cursor-pointer"
              title="이미지 삭제"
              aria-label="이미지 삭제"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Optional Alt-Text Inline Input */}
        {isSelected && isEditingAlt && (
          <div className="mb-2 flex items-center gap-1.5 rounded-md bg-[var(--bg-surface)] border border-[var(--border-color)] px-2 py-1 text-xs print:hidden">
            <span className="text-[10px] text-[var(--text-tertiary)] shrink-0">대체 텍스트</span>
            <input
              type="text"
              value={localAlt}
              onChange={(e) => {
                setLocalAlt(e.target.value);
                updateNode({ alt: e.target.value });
              }}
              placeholder="이미지 설명 입력..."
              className="w-48 bg-transparent text-[var(--text-main)] text-xs focus:outline-none"
            />
          </div>
        )}

        {/* Resizable Image + Caption Lock Container (keeps caption width 1:1 synced during and after resize) */}
        <div
          style={{ width: activeWidth, maxWidth: '100%' }}
          className="inline-flex flex-col items-center"
        >
          <div
            ref={frameRef}
            className={`relative w-full rounded-lg transition-shadow ${
              isSelected
                ? 'ring-2 ring-[var(--accent-primary)]/75'
                : 'hover:ring-1 hover:ring-white/[0.18]'
            }`}
          >
            <img
              src={safeSrc}
              alt={localAlt}
              draggable={false}
              onDoubleClick={() => setIsLightboxOpen(true)}
              className="block w-full h-auto rounded-lg border border-white/[0.08] bg-white/[0.02]"
            />

            {/* Live Dimension Badge during resize */}
            {dimensionBadge && (
              <div className="absolute bottom-2 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-md bg-black/80 text-white text-[10px] font-mono tabular-nums pointer-events-none">
                {dimensionBadge}
              </div>
            )}

            {/* 4 Corner + 2 Side Aspect-Ratio-Locked Handles */}
            {isSelected && (
              <>
                <div
                  onPointerDown={startResize('nw')}
                  className="absolute -top-1.5 -left-1.5 w-3 h-3 rounded-full bg-[var(--accent-primary)] border-2 border-[var(--bg-editor)] cursor-nwse-resize print:hidden"
                  title="크기 조절"
                />
                <div
                  onPointerDown={startResize('ne')}
                  className="absolute -top-1.5 -right-1.5 w-3 h-3 rounded-full bg-[var(--accent-primary)] border-2 border-[var(--bg-editor)] cursor-nesw-resize print:hidden"
                  title="크기 조절"
                />
                <div
                  onPointerDown={startResize('sw')}
                  className="absolute -bottom-1.5 -left-1.5 w-3 h-3 rounded-full bg-[var(--accent-primary)] border-2 border-[var(--bg-editor)] cursor-nesw-resize print:hidden"
                  title="크기 조절"
                />
                <div
                  onPointerDown={startResize('se')}
                  className="absolute -bottom-1.5 -right-1.5 w-3 h-3 rounded-full bg-[var(--accent-primary)] border-2 border-[var(--bg-editor)] cursor-nwse-resize print:hidden"
                  title="크기 조절"
                />
                <div
                  onPointerDown={startResize('w')}
                  className="absolute top-1/2 -left-1.5 -translate-y-1/2 w-2 h-8 rounded-full bg-[var(--accent-primary)]/90 border border-[var(--bg-editor)] cursor-ew-resize print:hidden"
                  title="너비 조절"
                />
                <div
                  onPointerDown={startResize('e')}
                  className="absolute top-1/2 -right-1.5 -translate-y-1/2 w-2 h-8 rounded-full bg-[var(--accent-primary)]/90 border border-[var(--bg-editor)] cursor-ew-resize print:hidden"
                  title="너비 조절"
                />
              </>
            )}
          </div>

          {/* Editable Image Caption (exact width match to image) */}
          {(isSelected || localCaption.trim().length > 0) && (
            <figcaption
              data-lexical-image-caption="true"
              className="mt-1.5 w-full"
            >
              <input
                type="text"
                value={localCaption}
                onChange={(e) => {
                  setLocalCaption(e.target.value);
                  updateNode({ caption: e.target.value });
                }}
                placeholder="이미지 캡션 입력..."
                className="w-full bg-transparent text-center text-[11px] text-[var(--text-muted)] focus:text-[var(--text-main)] focus:outline-none placeholder:text-[var(--text-tertiary)]/70"
              />
            </figcaption>
          )}
        </div>
      </figure>

      {/* Lightbox Overlay */}
      {isLightboxOpen && (
        <div
          id="lexical-image-lightbox"
          onClick={() => setIsLightboxOpen(false)}
          className="fixed inset-0 z-[200] bg-black/85 backdrop-blur-sm flex items-center justify-center p-6"
        >
          <button
            type="button"
            onClick={() => setIsLightboxOpen(false)}
            className="absolute top-4 right-4 p-2 rounded-lg bg-white/10 text-white hover:bg-white/20 transition cursor-pointer"
            aria-label="닫기"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={safeSrc}
            alt={localAlt}
            onClick={(e) => e.stopPropagation()}
            className="max-w-[92vw] max-h-[88vh] object-contain rounded-lg border border-white/15 shadow-2xl"
          />
        </div>
      )}
    </>
  );
};

export class ImageNode extends DecoratorNode<React.ReactElement> {
  __src: string;
  __alt: string;
  __width: string | null;
  __align: WordImageAlign;
  __wrap: WordImageWrap;
  __caption: string;

  static getType(): string {
    return 'word-image';
  }

  static clone(node: ImageNode): ImageNode {
    return new ImageNode(
      node.__src,
      node.__alt,
      node.__width,
      node.__align,
      node.__wrap,
      node.__caption,
      node.__key
    );
  }

  static importJSON(serializedNode: SerializedImageNode): ImageNode {
    return $createImageNode({
      src: serializedNode.src,
      alt: serializedNode.alt,
      width: serializedNode.width,
      align: serializedNode.align,
      wrap: serializedNode.wrap,
      caption: serializedNode.caption,
    });
  }

  static importDOM(): DOMConversionMap | null {
    return {
      img: (domNode: HTMLElement) => {
        const src = domNode.getAttribute('src');
        if (!src) return null;
        return {
          conversion: () => ({
            node: $createImageNode({
              src,
              alt: domNode.getAttribute('alt') || '',
              width: normalizeWordImageWidth(domNode.getAttribute('width') || domNode.style.width),
              align: normalizeWordImageAlign(domNode.getAttribute('align') || domNode.getAttribute('data-align')),
              wrap: normalizeWordImageWrap(domNode.getAttribute('data-wrap')),
              caption: domNode.getAttribute('data-caption') || '',
            }),
          }),
          priority: 2,
        };
      },
    };
  }

  constructor(
    src: string,
    alt = '',
    width: string | null = null,
    align: WordImageAlign = 'center',
    wrap: WordImageWrap = 'block',
    caption = '',
    key?: NodeKey
  ) {
    super(key);
    this.__src = src;
    this.__alt = alt;
    this.__width = normalizeWordImageWidth(width);
    this.__align = normalizeWordImageAlign(align);
    this.__wrap = normalizeWordImageWrap(wrap);
    this.__caption = caption;
  }

  exportJSON(): SerializedImageNode {
    return {
      type: 'word-image',
      version: 1,
      src: this.__src,
      alt: this.__alt,
      width: this.__width,
      align: this.__align,
      wrap: this.__wrap,
      caption: this.__caption,
    };
  }

  exportDOM(): DOMExportOutput {
    const img = document.createElement('img');
    img.setAttribute('src', this.__src);
    img.setAttribute('alt', this.__alt);
    if (this.__width) img.setAttribute('width', this.__width);
    img.setAttribute('data-align', this.__align);
    img.setAttribute('data-wrap', this.__wrap);
    if (this.__caption) img.setAttribute('data-caption', this.__caption);
    return { element: img };
  }

  createDOM(_config: EditorConfig): HTMLElement {
    const div = document.createElement('div');
    div.className = 'lexical-word-image-host';
    return div;
  }

  updateDOM(): false {
    return false;
  }

  getSrc(): string {
    return this.__src;
  }

  getAlt(): string {
    return this.__alt;
  }

  setAlt(alt: string): void {
    this.getWritable().__alt = alt;
  }

  getWidth(): string | null {
    return this.__width;
  }

  setWidth(width: string | null): void {
    this.getWritable().__width = normalizeWordImageWidth(width);
  }

  getAlign(): WordImageAlign {
    return this.__align;
  }

  setAlign(align: WordImageAlign): void {
    this.getWritable().__align = normalizeWordImageAlign(align);
  }

  getWrap(): WordImageWrap {
    return this.__wrap;
  }

  setWrap(wrap: WordImageWrap): void {
    this.getWritable().__wrap = normalizeWordImageWrap(wrap);
  }

  getCaption(): string {
    return this.__caption;
  }

  setCaption(caption: string): void {
    this.getWritable().__caption = caption;
  }

  isInline(): false {
    return false;
  }

  decorate(_editor: LexicalEditor, _config: EditorConfig): React.ReactElement {
    return (
      <WordImageComponent
        nodeKey={this.__key}
        src={this.__src}
        alt={this.__alt}
        width={this.__width}
        align={this.__align}
        wrap={this.__wrap}
        caption={this.__caption}
      />
    );
  }
}

export function $createImageNode(params: {
  src: string;
  alt?: string;
  width?: string | null;
  align?: WordImageAlign;
  wrap?: WordImageWrap;
  caption?: string;
}): ImageNode {
  return new ImageNode(
    params.src,
    params.alt || '',
    params.width ?? null,
    params.align || 'center',
    params.wrap || 'block',
    params.caption || ''
  );
}

export function $isImageNode(node: LexicalNode | null | undefined): node is ImageNode {
  return node instanceof ImageNode;
}
