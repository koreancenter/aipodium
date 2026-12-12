import { Node, mergeAttributes } from '@tiptap/core';
import type { Node as ProseMirrorNode } from '@tiptap/pm/model';
import type { MarkdownSerializerState } from 'prosemirror-markdown';

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    pageBreak: {
      setPageBreak: () => ReturnType;
    };
  }
}

export const TiptapPageBreakNode = Node.create({
  name: 'pageBreak',
  inline: false,
  group: 'block',
  atom: true,
  selectable: true,
  draggable: false,
  parseHTML() {
    return [
      { tag: 'div.vibe-page-break' },
      { tag: 'div[data-page-break]' },
      { tag: 'hr[data-page-break]' },
      {
        tag: 'div',
        getAttrs: (element: string | HTMLElement) => {
          if (typeof element === 'string') return false;
          const pba = element.style?.pageBreakAfter || element.style?.breakAfter;
          return pba === 'always' || pba === 'page' ? {} : false;
        },
      },
    ];
  },
  renderHTML({ HTMLAttributes }) {
    return [
      'div',
      mergeAttributes(HTMLAttributes, {
        'data-page-break': 'true',
        contenteditable: 'false',
        class: 'vibe-page-break my-5 flex items-center gap-3 select-none',
      }),
      ['span', { class: 'vibe-page-break-line flex-1 border-t border-dashed border-white/[0.14]' }],
      [
        'span',
        { class: 'vibe-page-break-label text-[11px] font-mono text-[var(--text-tertiary)] shrink-0' },
        '--- 다음 페이지 ---',
      ],
      ['span', { class: 'vibe-page-break-line flex-1 border-t border-dashed border-white/[0.14]' }],
    ];
  },
  addCommands() {
    return {
      setPageBreak:
        () =>
        ({ chain }) => {
          return chain()
            .insertContent([{ type: 'pageBreak' }, { type: 'paragraph' }])
            .run();
        },
    };
  },
  addStorage() {
    return {
      markdown: {
        serialize(state: MarkdownSerializerState, node: ProseMirrorNode) {
          state.write('<div class="vibe-page-break"></div>');
          state.closeBlock(node);
        },
        parse: {},
      },
    };
  },
});
