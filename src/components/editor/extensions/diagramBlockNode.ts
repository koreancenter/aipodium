import { Node } from '@tiptap/core';
import type { Node as ProseMirrorNode } from '@tiptap/pm/model';
import { ReactNodeViewRenderer } from '@tiptap/react';
import type { MarkdownSerializerState } from 'prosemirror-markdown';
import {
  InteractiveDiagramBlock,
  DEFAULT_DIAGRAM_SHAPES,
  getDefaultDiagramShapes,
  DIAGRAM_DEFAULT_HEIGHT,
  normalizeDiagramPayload,
  type DiagramPayload,
} from '../InteractiveDiagramBlock';
import { getActiveLanguage } from '../../../locales/language';

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    diagramBlock: {
      setDiagramBlock: (attrs?: Partial<DiagramPayload>) => ReturnType;
    };
  }
}

function parseDiagramAttrsFromElement(element: string | HTMLElement) {
  if (typeof element === 'string') return false;
  const payloadText =
    element.querySelector?.('.vibe-diagram-payload')?.textContent ||
    element.querySelector?.('code')?.textContent ||
    element.textContent ||
    '';
  try {
    const parsed: unknown = JSON.parse(payloadText.trim());
    return normalizeDiagramPayload(parsed);
  } catch {
    return {
      height: DIAGRAM_DEFAULT_HEIGHT,
      showGrid: true,
      shapes: DEFAULT_DIAGRAM_SHAPES,
    };
  }
}

export const TiptapDiagramNode = Node.create({
  name: 'diagramBlock',
  priority: 60,
  inline: false,
  group: 'block',
  atom: true,
  selectable: true,
  draggable: false,
  addAttributes() {
    return {
      height: { default: DIAGRAM_DEFAULT_HEIGHT },
      showGrid: { default: true },
      shapes: { default: DEFAULT_DIAGRAM_SHAPES },
    };
  },
  parseHTML() {
    return [
      { tag: 'div.vibe-diagram-block', getAttrs: parseDiagramAttrsFromElement },
      { tag: 'div[data-diagram-block]', getAttrs: parseDiagramAttrsFromElement },
      { tag: 'pre.vibe-diagram-block', getAttrs: parseDiagramAttrsFromElement },
    ];
  },
  renderHTML({ node }) {
    const payload = normalizeDiagramPayload(node.attrs);
    return [
      'div',
      {
        'data-diagram-block': 'true',
        class: 'vibe-diagram-block',
      },
      ['pre', { class: 'vibe-diagram-payload' }, JSON.stringify(payload)],
    ];
  },
  addNodeView() {
    return ReactNodeViewRenderer(InteractiveDiagramBlock);
  },
  addCommands() {
    return {
      setDiagramBlock:
        (attrs) =>
        ({ chain }) => {
          const payload = normalizeDiagramPayload({
            ...attrs,
            shapes: attrs?.shapes ?? getDefaultDiagramShapes(getActiveLanguage()),
          });
          return chain()
            .insertContent([
              { type: this.name, attrs: payload },
              { type: 'paragraph' },
            ])
            .run();
        },
    };
  },
  addStorage() {
    return {
      markdown: {
        serialize(state: MarkdownSerializerState, node: ProseMirrorNode) {
          const payload = normalizeDiagramPayload(node.attrs);
          state.write('```diagram\n' + JSON.stringify(payload) + '\n```');
          state.closeBlock(node);
        },
        parse: {
          updateDOM(element: HTMLElement) {
            const codeEls = Array.from(
              element.querySelectorAll('pre > code.language-diagram, pre > code.language-vibe-diagram')
            );
            for (const codeEl of codeEls) {
              const preEl = codeEl.parentElement;
              if (!preEl) continue;
              const doc = element.ownerDocument;
              const wrapper = doc.createElement('div');
              wrapper.className = 'vibe-diagram-block';
              wrapper.setAttribute('data-diagram-block', 'true');
              const payloadEl = doc.createElement('div');
              payloadEl.className = 'vibe-diagram-payload';
              payloadEl.textContent = codeEl.textContent || '{}';
              wrapper.appendChild(payloadEl);
              preEl.replaceWith(wrapper);
            }
          },
        },
      },
    };
  },
});
