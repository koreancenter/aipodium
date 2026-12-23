import React, { useState, useCallback, useRef } from 'react';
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
import { ZoomIn, ZoomOut, Undo2, Redo2, Download, Image as ImageIcon, Copy, Scissors } from 'lucide-react';
import {
  InteractiveDiagramBlock,
  DEFAULT_DIAGRAM_SHAPES,
  DIAGRAM_DEFAULT_HEIGHT,
  normalizeDiagramPayload,
} from '../../InteractiveDiagramBlock';

export type SerializedDiagramNode = Spread<
  {
    payload: string;
  },
  SerializedLexicalNode
>;

export const DIAGRAM_ZOOM_LEVELS = [75, 100, 125, 150] as const;

export function createDefaultDiagramPayloadJson(): string {
  return JSON.stringify({
    height: DIAGRAM_DEFAULT_HEIGHT,
    showGrid: true,
    shapes: DEFAULT_DIAGRAM_SHAPES,
  });
}

const LexicalDiagramComponent: React.FC<{
  nodeKey: NodeKey;
  payload: string;
}> = ({ nodeKey, payload }) => {
  const [editor] = useLexicalComposerContext();
  const [zoom, setZoom] = useState<number>(100);
  const [history, setHistory] = useState<string[]>([payload]);
  const [historyIdx, setHistoryIdx] = useState<number>(0);
  const hostRef = useRef<HTMLDivElement | null>(null);

  const commitPayload = useCallback(
    (nextPayload: string, recordHistory = true) => {
      editor.update(() => {
        const node = $getNodeByKey(nodeKey);
        if ($isDiagramNode(node)) {
          node.setPayload(nextPayload);
        }
      });
      if (recordHistory) {
        setHistory((prev) => {
          const sliced = prev.slice(0, historyIdx + 1);
          if (sliced[sliced.length - 1] === nextPayload) return sliced;
          const next = [...sliced, nextPayload].slice(-30);
          setHistoryIdx(next.length - 1);
          return next;
        });
      }
    },
    [editor, nodeKey, historyIdx]
  );

  const handleUndo = useCallback(() => {
    if (historyIdx <= 0) return;
    const prevIdx = historyIdx - 1;
    setHistoryIdx(prevIdx);
    commitPayload(history[prevIdx], false);
  }, [commitPayload, history, historyIdx]);

  const handleRedo = useCallback(() => {
    if (historyIdx >= history.length - 1) return;
    const nextIdx = historyIdx + 1;
    setHistoryIdx(nextIdx);
    commitPayload(history[nextIdx], false);
  }, [commitPayload, history, historyIdx]);

  const handleDeleteNode = useCallback(() => {
    editor.update(() => {
      const node = $getNodeByKey(nodeKey);
      if (node) node.remove();
    });
  }, [editor, nodeKey]);

  const handleExportSvg = useCallback(() => {
    const svgEl = hostRef.current?.querySelector('svg');
    if (!svgEl) return;
    const serializer = new XMLSerializer();
    const svgString = serializer.serializeToString(svgEl);
    const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `diagram-${Date.now()}.svg`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, []);

  const handleExportPng = useCallback(() => {
    const svgEl = hostRef.current?.querySelector('svg');
    if (!svgEl) return;
    const rect = svgEl.getBoundingClientRect();
    const width = Math.max(600, Math.round(rect.width * 2));
    const height = Math.max(300, Math.round(rect.height * 2));
    const serializer = new XMLSerializer();
    const svgString = serializer.serializeToString(svgEl);
    const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    const img = new window.Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#0c0c0e';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        const pngUrl = canvas.toDataURL('image/png');
        const a = document.createElement('a');
        a.href = pngUrl;
        a.download = `diagram-${Date.now()}.png`;
        a.click();
      }
      URL.revokeObjectURL(url);
    };
    img.src = url;
  }, []);

  const handleCopyObject = useCallback(
    (cut = false) => {
      const serializedNode: SerializedDiagramNode = {
        type: 'diagram-block',
        version: 1,
        payload,
      };
      try {
        window.dispatchEvent(
          new CustomEvent('lexical:object-clipboard-write', {
            detail: { node: serializedNode, cut, nodeKey },
          })
        );
      } catch {}
      if (cut) {
        handleDeleteNode();
      }
    },
    [handleDeleteNode, nodeKey, payload]
  );

  const stepZoom = (delta: number) => {
    const idx = DIAGRAM_ZOOM_LEVELS.indexOf(zoom as any);
    const nextIdx = Math.max(0, Math.min(DIAGRAM_ZOOM_LEVELS.length - 1, (idx === -1 ? 1 : idx) + delta));
    setZoom(DIAGRAM_ZOOM_LEVELS[nextIdx]);
  };

  return (
    <div
      ref={hostRef}
      data-lexical-diagram-node="true"
      data-lexical-object-key={nodeKey}
      contentEditable={false}
      draggable
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = 'move';
        try {
          e.dataTransfer.setData('application/x-aipodium-node-key', nodeKey);
          e.dataTransfer.setData('text/plain', nodeKey);
        } catch {}
      }}
      className="my-4 rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] overflow-hidden"
    >
      {/* Word-Grade Diagram Utility Strip: Undo/Redo, Zoom, SVG/PNG Export */}
      <div className="h-7 px-2.5 bg-[var(--bg-elevated)] border-b border-[var(--border-hairline)] flex items-center justify-between text-[11px] select-none print:hidden">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handleUndo}
            disabled={historyIdx <= 0}
            className="w-5 h-5 rounded flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.06] disabled:opacity-35 transition cursor-pointer"
            title="도형 실행 취소"
            aria-label="도형 실행 취소"
          >
            <Undo2 className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={handleRedo}
            disabled={historyIdx >= history.length - 1}
            className="w-5 h-5 rounded flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.06] disabled:opacity-35 transition cursor-pointer"
            title="도형 다시 실행"
            aria-label="도형 다시 실행"
          >
            <Redo2 className="w-3 h-3" />
          </button>
          <div className="w-px h-3 bg-white/[0.08] mx-1" />
          <button
            type="button"
            onClick={() => stepZoom(-1)}
            disabled={zoom <= DIAGRAM_ZOOM_LEVELS[0]}
            className="w-5 h-5 rounded flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.06] disabled:opacity-35 transition cursor-pointer"
            title="축소"
            aria-label="축소"
          >
            <ZoomOut className="w-3 h-3" />
          </button>
          <span className="font-mono text-[10px] text-[var(--text-secondary)] w-9 text-center tabular-nums">
            {zoom}%
          </span>
          <button
            type="button"
            onClick={() => stepZoom(1)}
            disabled={zoom >= DIAGRAM_ZOOM_LEVELS[DIAGRAM_ZOOM_LEVELS.length - 1]}
            className="w-5 h-5 rounded flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.06] disabled:opacity-35 transition cursor-pointer"
            title="확대"
            aria-label="확대"
          >
            <ZoomIn className="w-3 h-3" />
          </button>
        </div>

        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={handleExportSvg}
            className="w-6 h-6 rounded flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-main)] hover:bg-white/[0.06] transition cursor-pointer"
            title="SVG 저장"
            aria-label="SVG 저장"
          >
            <Download className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={handleExportPng}
            className="w-6 h-6 rounded flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-main)] hover:bg-white/[0.06] transition cursor-pointer"
            title="PNG 저장"
            aria-label="PNG 저장"
          >
            <ImageIcon className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={() => handleCopyObject(false)}
            className="w-6 h-6 rounded flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-main)] hover:bg-white/[0.06] transition cursor-pointer"
            title="도형 복사"
            aria-label="도형 복사"
          >
            <Copy className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={() => handleCopyObject(true)}
            className="w-6 h-6 rounded flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-main)] hover:bg-white/[0.06] transition cursor-pointer"
            title="도형 잘라내기"
            aria-label="도형 잘라내기"
          >
            <Scissors className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Interactive Diagram Canvas */}
      <div
        className="overflow-auto"
        style={{
          transform: zoom === 100 ? undefined : `scale(${zoom / 100})`,
          transformOrigin: 'top left',
        }}
      >
        <InteractiveDiagramBlock
          node={{ attrs: { payload } }}
          updateAttributes={(attrs: { payload?: string }) => {
            if (typeof attrs.payload === 'string') {
              commitPayload(attrs.payload, true);
            }
          }}
          deleteNode={handleDeleteNode}
          selected={false}
        />
      </div>
    </div>
  );
};

export class DiagramNode extends DecoratorNode<React.ReactElement> {
  __payload: string;

  static getType(): string {
    return 'diagram-block';
  }

  static clone(node: DiagramNode): DiagramNode {
    return new DiagramNode(node.__payload, node.__key);
  }

  static importJSON(serializedNode: SerializedDiagramNode): DiagramNode {
    return $createDiagramNode(serializedNode.payload);
  }

  static importDOM(): DOMConversionMap | null {
    return {
      div: (domNode: HTMLElement) => {
        const raw = domNode.getAttribute('data-diagram-payload');
        if (!raw) return null;
        return {
          conversion: () => ({
            node: $createDiagramNode(raw),
          }),
          priority: 2,
        };
      },
    };
  }

  constructor(payload?: string, key?: NodeKey) {
    super(key);
    if (payload) {
      try {
        const parsed = JSON.parse(payload);
        this.__payload = JSON.stringify(normalizeDiagramPayload(parsed));
      } catch {
        this.__payload = createDefaultDiagramPayloadJson();
      }
    } else {
      this.__payload = createDefaultDiagramPayloadJson();
    }
  }

  exportJSON(): SerializedDiagramNode {
    return {
      type: 'diagram-block',
      version: 1,
      payload: this.__payload,
    };
  }

  exportDOM(): DOMExportOutput {
    const div = document.createElement('div');
    div.setAttribute('data-diagram-payload', this.__payload);
    return { element: div };
  }

  createDOM(_config: EditorConfig): HTMLElement {
    const div = document.createElement('div');
    div.className = 'lexical-diagram-host';
    return div;
  }

  updateDOM(): false {
    return false;
  }

  getPayload(): string {
    return this.__payload;
  }

  setPayload(payload: string): void {
    this.getWritable().__payload = payload;
  }

  isInline(): false {
    return false;
  }

  decorate(_editor: LexicalEditor, _config: EditorConfig): React.ReactElement {
    return <LexicalDiagramComponent nodeKey={this.__key} payload={this.__payload} />;
  }
}

export function $createDiagramNode(payload?: string): DiagramNode {
  return new DiagramNode(payload);
}

export function $isDiagramNode(node: LexicalNode | null | undefined): node is DiagramNode {
  return node instanceof DiagramNode;
}
