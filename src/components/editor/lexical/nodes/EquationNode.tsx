import React, { useState, useMemo, useCallback } from 'react';
import katex from 'katex';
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
import { Sigma, Check, Trash2 } from 'lucide-react';

export type SerializedEquationNode = Spread<
  {
    equation: string;
    inline: boolean;
  },
  SerializedLexicalNode
>;

const EquationComponent: React.FC<{
  nodeKey: NodeKey;
  equation: string;
  inline: boolean;
}> = ({ nodeKey, equation, inline }) => {
  const [editor] = useLexicalComposerContext();
  const [value, setValue] = useState(equation);
  const [isEditing, setIsEditing] = useState(!equation.trim());

  const renderedHtml = useMemo(() => {
    const expr = value.trim() || 'E = mc^2';
    try {
      return katex.renderToString(expr, {
        displayMode: !inline,
        throwOnError: false,
        strict: false,
      });
    } catch {
      return expr;
    }
  }, [value, inline]);

  const commitEquation = useCallback(
    (nextVal: string) => {
      setValue(nextVal);
      editor.update(() => {
        const node = $getNodeByKey(nodeKey);
        if ($isEquationNode(node)) {
          node.setEquation(nextVal);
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

  if (isEditing) {
    return (
      <div
        data-lexical-equation="true"
        contentEditable={false}
        className="my-3 rounded-lg border border-[var(--accent-primary)]/45 bg-[var(--bg-surface)] p-3 space-y-2.5"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--accent-primary)]">
            <Sigma className="w-3.5 h-3.5" />
            <span>수식 편집</span>
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setIsEditing(false)}
              className="h-6 px-2 rounded-md bg-[var(--accent-primary)] text-white text-[11px] font-medium flex items-center gap-1 cursor-pointer hover:opacity-90 transition"
            >
              <Check className="w-3 h-3" />
              <span>완료</span>
            </button>
            <button
              type="button"
              onClick={handleDelete}
              className="p-1 rounded-md text-[var(--text-muted)] hover:text-rose-400 hover:bg-rose-500/10 transition cursor-pointer"
              title="수식 삭제"
              aria-label="수식 삭제"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
        <textarea
          value={value}
          onChange={(e) => commitEquation(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape' || ((e.metaKey || e.ctrlKey) && e.key === 'Enter')) {
              e.preventDefault();
              setIsEditing(false);
            }
          }}
          placeholder="예: E = mc^2 또는 \sum_{i=1}^{n} x_i"
          rows={2}
          autoFocus
          className="w-full rounded-md bg-[var(--bg-main)] border border-[var(--border-color)] px-2.5 py-2 text-xs font-mono text-[var(--text-main)] focus:outline-none focus:border-[var(--accent-primary)] resize-none"
        />
        <div
          className="px-3 py-2 rounded-md bg-white/[0.02] border border-white/[0.05] overflow-x-auto text-center"
          dangerouslySetInnerHTML={{ __html: renderedHtml }}
        />
      </div>
    );
  }

  return (
    <div
      data-lexical-equation="true"
      contentEditable={false}
      onClick={() => setIsEditing(true)}
      title="클릭하여 수식 편집"
      className="group relative my-3 rounded-lg border border-transparent hover:border-[var(--border-color)] bg-white/[0.02] hover:bg-white/[0.04] px-4 py-3 text-center cursor-pointer transition-colors overflow-x-auto"
    >
      <div dangerouslySetInnerHTML={{ __html: renderedHtml }} />
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          handleDelete();
        }}
        className="absolute top-2 right-2 p-1 rounded-md text-[var(--text-muted)] hover:text-rose-400 hover:bg-rose-500/10 opacity-0 group-hover:opacity-100 transition cursor-pointer"
        title="수식 삭제"
        aria-label="수식 삭제"
      >
        <Trash2 className="w-3 h-3" />
      </button>
    </div>
  );
};

export class EquationNode extends DecoratorNode<React.ReactElement> {
  __equation: string;
  __inline: boolean;

  static getType(): string {
    return 'equation';
  }

  static clone(node: EquationNode): EquationNode {
    return new EquationNode(node.__equation, node.__inline, node.__key);
  }

  static importJSON(serializedNode: SerializedEquationNode): EquationNode {
    return $createEquationNode(serializedNode.equation, serializedNode.inline);
  }

  static importDOM(): DOMConversionMap | null {
    return {
      div: (domNode: HTMLElement) => {
        if (!domNode.hasAttribute('data-lexical-equation')) return null;
        return {
          conversion: () => ({
            node: $createEquationNode(domNode.getAttribute('data-equation') || domNode.textContent || '', false),
          }),
          priority: 2,
        };
      },
    };
  }

  constructor(equation = 'E = mc^2', inline = false, key?: NodeKey) {
    super(key);
    this.__equation = equation;
    this.__inline = inline;
  }

  exportJSON(): SerializedEquationNode {
    return {
      type: 'equation',
      version: 1,
      equation: this.__equation,
      inline: this.__inline,
    };
  }

  exportDOM(): DOMExportOutput {
    const el = document.createElement(this.__inline ? 'span' : 'div');
    el.setAttribute('data-lexical-equation', 'true');
    el.setAttribute('data-equation', this.__equation);
    el.textContent = this.__equation;
    return { element: el };
  }

  createDOM(_config: EditorConfig): HTMLElement {
    const el = document.createElement(this.__inline ? 'span' : 'div');
    el.className = 'lexical-equation-wrapper';
    return el;
  }

  updateDOM(): false {
    return false;
  }

  getEquation(): string {
    return this.__equation;
  }

  setEquation(equation: string): void {
    const writable = this.getWritable();
    writable.__equation = equation;
  }

  isInline(): boolean {
    return this.__inline;
  }

  decorate(_editor: LexicalEditor, _config: EditorConfig): React.ReactElement {
    return (
      <EquationComponent
        nodeKey={this.__key}
        equation={this.__equation}
        inline={this.__inline}
      />
    );
  }
}

export function $createEquationNode(equation = 'E = mc^2', inline = false): EquationNode {
  return new EquationNode(equation, inline);
}

export function $isEquationNode(node: LexicalNode | null | undefined): node is EquationNode {
  return node instanceof EquationNode;
}
