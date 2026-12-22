import React, { useState, useCallback } from 'react';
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
import { Info, Lightbulb, AlertTriangle, AlertCircle, Trash2 } from 'lucide-react';

export type CalloutVariant = 'info' | 'tip' | 'warning' | 'important';

export interface CalloutVariantMeta {
  id: CalloutVariant;
  label: string;
  marker: string;
  borderClass: string;
  bgClass: string;
  textClass: string;
}

export const CALLOUT_VARIANTS: CalloutVariantMeta[] = [
  {
    id: 'info',
    label: '안내',
    marker: 'NOTE',
    borderClass: 'border-sky-400/35',
    bgClass: 'bg-sky-500/[0.07]',
    textClass: 'text-sky-400',
  },
  {
    id: 'tip',
    label: '도움말',
    marker: 'TIP',
    borderClass: 'border-emerald-400/35',
    bgClass: 'bg-emerald-500/[0.07]',
    textClass: 'text-emerald-400',
  },
  {
    id: 'warning',
    label: '주의',
    marker: 'WARNING',
    borderClass: 'border-amber-400/35',
    bgClass: 'bg-amber-500/[0.07]',
    textClass: 'text-amber-400',
  },
  {
    id: 'important',
    label: '중요',
    marker: 'IMPORTANT',
    borderClass: 'border-rose-400/35',
    bgClass: 'bg-rose-500/[0.07]',
    textClass: 'text-rose-400',
  },
];

export type SerializedCalloutNode = Spread<
  {
    variant: CalloutVariant;
    text: string;
  },
  SerializedLexicalNode
>;

function CalloutIcon({ variant, className }: { variant: CalloutVariant; className?: string }) {
  switch (variant) {
    case 'tip':
      return <Lightbulb className={className} />;
    case 'warning':
      return <AlertTriangle className={className} />;
    case 'important':
      return <AlertCircle className={className} />;
    default:
      return <Info className={className} />;
  }
}

const CalloutComponent: React.FC<{
  nodeKey: NodeKey;
  variant: CalloutVariant;
  text: string;
}> = ({ nodeKey, variant, text }) => {
  const [editor] = useLexicalComposerContext();
  const [localText, setLocalText] = useState(text);
  const meta = CALLOUT_VARIANTS.find((v) => v.id === variant) || CALLOUT_VARIANTS[0];

  const handleTextChange = useCallback(
    (nextText: string) => {
      setLocalText(nextText);
      editor.update(() => {
        const node = $getNodeByKey(nodeKey);
        if ($isCalloutNode(node)) {
          node.setText(nextText);
        }
      });
    },
    [editor, nodeKey]
  );

  const handleVariantChange = useCallback(
    (nextVariant: CalloutVariant) => {
      editor.update(() => {
        const node = $getNodeByKey(nodeKey);
        if ($isCalloutNode(node)) {
          node.setVariant(nextVariant);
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

  return (
    <div
      data-lexical-callout={variant}
      contentEditable={false}
      className={`group relative my-3 rounded-lg border ${meta.borderClass} ${meta.bgClass} px-3.5 py-2.5 transition-colors`}
    >
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <div className={`flex items-center gap-1.5 text-xs font-semibold ${meta.textClass}`}>
          <CalloutIcon variant={variant} className="w-3.5 h-3.5 shrink-0" />
          <span>{meta.label}</span>
        </div>
        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
          {CALLOUT_VARIANTS.map((v) => (
            <button
              key={v.id}
              type="button"
              onClick={() => handleVariantChange(v.id)}
              className={`px-1.5 py-0.5 rounded text-[10px] font-medium transition cursor-pointer ${
                v.id === variant
                  ? 'bg-white/[0.12] text-[var(--text-main)]'
                  : 'text-[var(--text-muted)] hover:bg-white/[0.06] hover:text-[var(--text-main)]'
              }`}
              title={`${v.label} 스타일로 변경`}
            >
              {v.label}
            </button>
          ))}
          <button
            type="button"
            onClick={handleDelete}
            className="p-1 rounded text-[var(--text-muted)] hover:text-rose-400 hover:bg-rose-500/10 transition cursor-pointer"
            title="콜아웃 삭제"
            aria-label="콜아웃 삭제"
          >
            <Trash2 className="w-3 h-3" />
          </button>
        </div>
      </div>
      <textarea
        value={localText}
        onChange={(e) => handleTextChange(e.target.value)}
        placeholder="강조할 핵심 내용을 입력하세요..."
        rows={Math.max(1, localText.split('\n').length)}
        className="w-full bg-transparent text-[var(--text-main)] text-sm leading-relaxed resize-none border-none focus:outline-none placeholder:text-[var(--text-tertiary)]"
      />
    </div>
  );
};

export class CalloutNode extends DecoratorNode<React.ReactElement> {
  __variant: CalloutVariant;
  __text: string;

  static getType(): string {
    return 'callout';
  }

  static clone(node: CalloutNode): CalloutNode {
    return new CalloutNode(node.__variant, node.__text, node.__key);
  }

  static importJSON(serializedNode: SerializedCalloutNode): CalloutNode {
    return $createCalloutNode(serializedNode.variant, serializedNode.text);
  }

  static importDOM(): DOMConversionMap | null {
    return {
      div: (domNode: HTMLElement) => {
        const variantAttr = domNode.getAttribute('data-lexical-callout') as CalloutVariant | null;
        if (!variantAttr) return null;
        return {
          conversion: () => ({
            node: $createCalloutNode(variantAttr, domNode.textContent || ''),
          }),
          priority: 2,
        };
      },
    };
  }

  constructor(variant: CalloutVariant = 'info', text = '', key?: NodeKey) {
    super(key);
    this.__variant = variant;
    this.__text = text;
  }

  exportJSON(): SerializedCalloutNode {
    return {
      type: 'callout',
      version: 1,
      variant: this.__variant,
      text: this.__text,
    };
  }

  exportDOM(): DOMExportOutput {
    const el = document.createElement('div');
    el.setAttribute('data-lexical-callout', this.__variant);
    el.textContent = this.__text;
    return { element: el };
  }

  createDOM(_config: EditorConfig): HTMLElement {
    const div = document.createElement('div');
    div.className = 'lexical-callout-wrapper';
    return div;
  }

  updateDOM(): false {
    return false;
  }

  getVariant(): CalloutVariant {
    return this.__variant;
  }

  setVariant(variant: CalloutVariant): void {
    const writable = this.getWritable();
    writable.__variant = variant;
  }

  getText(): string {
    return this.__text;
  }

  setText(text: string): void {
    const writable = this.getWritable();
    writable.__text = text;
  }

  isInline(): false {
    return false;
  }

  decorate(_editor: LexicalEditor, _config: EditorConfig): React.ReactElement {
    return <CalloutComponent nodeKey={this.__key} variant={this.__variant} text={this.__text} />;
  }
}

export function $createCalloutNode(variant: CalloutVariant = 'info', text = ''): CalloutNode {
  return new CalloutNode(variant, text);
}

export function $isCalloutNode(node: LexicalNode | null | undefined): node is CalloutNode {
  return node instanceof CalloutNode;
}
