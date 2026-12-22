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
import { ChevronRight, ChevronDown, Trash2 } from 'lucide-react';

export type SerializedCollapsibleNode = Spread<
  {
    title: string;
    body: string;
    open: boolean;
  },
  SerializedLexicalNode
>;

const CollapsibleComponent: React.FC<{
  nodeKey: NodeKey;
  title: string;
  body: string;
  open: boolean;
}> = ({ nodeKey, title, body, open }) => {
  const [editor] = useLexicalComposerContext();
  const [localTitle, setLocalTitle] = useState(title);
  const [localBody, setLocalBody] = useState(body);
  const [isOpen, setIsOpen] = useState(open);

  const toggleOpen = useCallback(() => {
    const next = !isOpen;
    setIsOpen(next);
    editor.update(() => {
      const node = $getNodeByKey(nodeKey);
      if ($isCollapsibleNode(node)) {
        node.setOpen(next);
      }
    });
  }, [editor, isOpen, nodeKey]);

  const handleTitleChange = useCallback(
    (nextTitle: string) => {
      setLocalTitle(nextTitle);
      editor.update(() => {
        const node = $getNodeByKey(nodeKey);
        if ($isCollapsibleNode(node)) {
          node.setTitle(nextTitle);
        }
      });
    },
    [editor, nodeKey]
  );

  const handleBodyChange = useCallback(
    (nextBody: string) => {
      setLocalBody(nextBody);
      editor.update(() => {
        const node = $getNodeByKey(nodeKey);
        if ($isCollapsibleNode(node)) {
          node.setBody(nextBody);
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
      data-lexical-collapsible="true"
      contentEditable={false}
      className="group my-3 rounded-lg border border-[var(--border-color)] bg-[var(--bg-surface)] overflow-hidden"
    >
      <div className="flex items-center gap-2 px-3 py-2 bg-white/[0.02] border-b border-transparent data-[open=true]:border-[var(--border-hairline)]" data-open={isOpen}>
        <button
          type="button"
          onClick={toggleOpen}
          className="p-0.5 rounded text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/[0.06] transition cursor-pointer shrink-0"
          aria-label={isOpen ? '접기' : '펼치기'}
        >
          {isOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
        </button>
        <input
          type="text"
          value={localTitle}
          onChange={(e) => handleTitleChange(e.target.value)}
          placeholder="접기 제목을 입력하세요..."
          className="flex-1 min-w-0 bg-transparent text-sm font-medium text-[var(--text-main)] border-none focus:outline-none placeholder:text-[var(--text-tertiary)]"
        />
        <button
          type="button"
          onClick={handleDelete}
          className="p-1 rounded text-[var(--text-muted)] hover:text-rose-400 hover:bg-rose-500/10 opacity-0 group-hover:opacity-100 focus:opacity-100 transition cursor-pointer shrink-0"
          title="접기 블록 삭제"
          aria-label="접기 블록 삭제"
        >
          <Trash2 className="w-3 h-3" />
        </button>
      </div>
      {isOpen && (
        <div className="px-4 py-2.5 bg-[var(--bg-editor)]/40">
          <textarea
            value={localBody}
            onChange={(e) => handleBodyChange(e.target.value)}
            placeholder="펼쳤을 때 표시할 상세 내용을 입력하세요..."
            rows={Math.max(2, localBody.split('\n').length)}
            className="w-full bg-transparent text-sm leading-relaxed text-[var(--text-secondary)] resize-none border-none focus:outline-none placeholder:text-[var(--text-tertiary)]"
          />
        </div>
      )}
    </div>
  );
};

export class CollapsibleNode extends DecoratorNode<React.ReactElement> {
  __title: string;
  __body: string;
  __open: boolean;

  static getType(): string {
    return 'collapsible';
  }

  static clone(node: CollapsibleNode): CollapsibleNode {
    return new CollapsibleNode(node.__title, node.__body, node.__open, node.__key);
  }

  static importJSON(serializedNode: SerializedCollapsibleNode): CollapsibleNode {
    return $createCollapsibleNode(serializedNode.title, serializedNode.body, serializedNode.open);
  }

  static importDOM(): DOMConversionMap | null {
    return {
      details: (domNode: HTMLElement) => ({
        conversion: () => {
          const summary = domNode.querySelector('summary')?.textContent?.trim() || '상세 내용';
          const bodyClone = domNode.cloneNode(true) as HTMLElement;
          bodyClone.querySelector('summary')?.remove();
          const body = bodyClone.textContent?.trim() || '';
          return {
            node: $createCollapsibleNode(summary, body, domNode.hasAttribute('open')),
          };
        },
        priority: 2,
      }),
    };
  }

  constructor(title = '상세 내용 보기', body = '', open = true, key?: NodeKey) {
    super(key);
    this.__title = title;
    this.__body = body;
    this.__open = open;
  }

  exportJSON(): SerializedCollapsibleNode {
    return {
      type: 'collapsible',
      version: 1,
      title: this.__title,
      body: this.__body,
      open: this.__open,
    };
  }

  exportDOM(): DOMExportOutput {
    const details = document.createElement('details');
    if (this.__open) details.setAttribute('open', '');
    const summary = document.createElement('summary');
    summary.textContent = this.__title;
    const p = document.createElement('p');
    p.textContent = this.__body;
    details.appendChild(summary);
    details.appendChild(p);
    return { element: details };
  }

  createDOM(_config: EditorConfig): HTMLElement {
    const div = document.createElement('div');
    div.className = 'lexical-collapsible-wrapper';
    return div;
  }

  updateDOM(): false {
    return false;
  }

  getTitle(): string {
    return this.__title;
  }

  setTitle(title: string): void {
    const writable = this.getWritable();
    writable.__title = title;
  }

  getBody(): string {
    return this.__body;
  }

  setBody(body: string): void {
    const writable = this.getWritable();
    writable.__body = body;
  }

  getOpen(): boolean {
    return this.__open;
  }

  setOpen(open: boolean): void {
    const writable = this.getWritable();
    writable.__open = open;
  }

  isInline(): false {
    return false;
  }

  decorate(_editor: LexicalEditor, _config: EditorConfig): React.ReactElement {
    return (
      <CollapsibleComponent
        nodeKey={this.__key}
        title={this.__title}
        body={this.__body}
        open={this.__open}
      />
    );
  }
}

export function $createCollapsibleNode(
  title = '상세 내용 보기',
  body = '',
  open = true
): CollapsibleNode {
  return new CollapsibleNode(title, body, open);
}

export function $isCollapsibleNode(node: LexicalNode | null | undefined): node is CollapsibleNode {
  return node instanceof CollapsibleNode;
}
