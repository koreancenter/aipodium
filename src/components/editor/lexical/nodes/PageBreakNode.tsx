import React, { useCallback } from 'react';
import {
  DecoratorNode,
  type DOMConversionMap,
  type DOMExportOutput,
  type EditorConfig,
  type LexicalEditor,
  type LexicalNode,
  type NodeKey,
  type SerializedLexicalNode,
  $getNodeByKey,
} from 'lexical';
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { Scissors, Trash2 } from 'lucide-react';

export type SerializedPageBreakNode = SerializedLexicalNode;

const PageBreakComponent: React.FC<{ nodeKey: NodeKey }> = ({ nodeKey }) => {
  const [editor] = useLexicalComposerContext();

  const handleDelete = useCallback(() => {
    editor.update(() => {
      const node = $getNodeByKey(nodeKey);
      if (node) node.remove();
    });
  }, [editor, nodeKey]);

  return (
    <div
      data-lexical-page-break="true"
      contentEditable={false}
      className="vibe-page-break group relative my-6 flex items-center gap-3 select-none"
      role="separator"
      aria-label="페이지 나누기"
    >
      <div className="flex-1 border-t border-dashed border-white/[0.16] group-hover:border-[var(--accent-primary)]/50 transition-colors print:hidden" />
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[var(--bg-surface)] border border-[var(--border-color)] text-[10px] font-medium text-[var(--text-muted)] print:hidden">
        <Scissors className="w-3 h-3 text-[var(--accent-primary)]" />
        <span>페이지 나누기</span>
        <button
          type="button"
          onClick={handleDelete}
          className="ml-1 p-0.5 rounded hover:text-rose-400 hover:bg-rose-500/10 transition cursor-pointer"
          title="페이지 나누기 삭제"
          aria-label="페이지 나누기 삭제"
        >
          <Trash2 className="w-2.5 h-2.5" />
        </button>
      </span>
      <div className="flex-1 border-t border-dashed border-white/[0.16] group-hover:border-[var(--accent-primary)]/50 transition-colors print:hidden" />
    </div>
  );
};

export class PageBreakNode extends DecoratorNode<React.ReactElement> {
  static getType(): string {
    return 'page-break';
  }

  static clone(node: PageBreakNode): PageBreakNode {
    return new PageBreakNode(node.__key);
  }

  static importJSON(_serializedNode: SerializedPageBreakNode): PageBreakNode {
    return $createPageBreakNode();
  }

  static importDOM(): DOMConversionMap | null {
    return {
      div: (domNode: HTMLElement) => {
        if (
          !domNode.classList.contains('vibe-page-break') &&
          !domNode.hasAttribute('data-lexical-page-break')
        ) {
          return null;
        }
        return {
          conversion: () => ({ node: $createPageBreakNode() }),
          priority: 2,
        };
      },
    };
  }

  constructor(key?: NodeKey) {
    super(key);
  }

  exportJSON(): SerializedPageBreakNode {
    return {
      type: 'page-break',
      version: 1,
    };
  }

  exportDOM(): DOMExportOutput {
    const div = document.createElement('div');
    div.className = 'vibe-page-break';
    div.setAttribute('data-lexical-page-break', 'true');
    return { element: div };
  }

  createDOM(_config: EditorConfig): HTMLElement {
    const div = document.createElement('div');
    div.className = 'vibe-page-break-host';
    return div;
  }

  updateDOM(): false {
    return false;
  }

  isInline(): false {
    return false;
  }

  decorate(_editor: LexicalEditor, _config: EditorConfig): React.ReactElement {
    return <PageBreakComponent nodeKey={this.__key} />;
  }
}

export function $createPageBreakNode(): PageBreakNode {
  return new PageBreakNode();
}

export function $isPageBreakNode(node: LexicalNode | null | undefined): node is PageBreakNode {
  return node instanceof PageBreakNode;
}
