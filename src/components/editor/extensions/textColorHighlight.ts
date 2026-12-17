import { Mark, mergeAttributes } from '@tiptap/core';

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    textColor: {
      setTextColor: (color: string | null) => ReturnType;
      unsetTextColor: () => ReturnType;
    };
    textHighlight: {
      setTextHighlight: (color: string | null) => ReturnType;
      unsetTextHighlight: () => ReturnType;
    };
  }
}

export const TiptapTextColorMark = Mark.create({
  name: 'textColor',
  addAttributes() {
    return {
      color: {
        default: null,
        parseHTML: (element: HTMLElement) => element.style?.color || null,
        renderHTML: (attributes: Record<string, string | null>) => {
          if (!attributes.color) return {};
          return { style: `color: ${attributes.color}` };
        },
      },
    };
  },
  parseHTML() {
    return [{
      tag: 'span',
      getAttrs: (element: string | HTMLElement) => {
        if (typeof element === 'string') return false;
        return element.style?.color ? {} : false;
      },
    }];
  },
  renderHTML({ HTMLAttributes }) {
    return ['span', mergeAttributes(HTMLAttributes), 0];
  },
  addCommands() {
    return {
      setTextColor: (color) => ({ chain }) => {
        if (!color || color === 'inherit') return chain().unsetMark('textColor').run();
        return chain().setMark('textColor', { color }).run();
      },
      unsetTextColor: () => ({ chain }) => chain().unsetMark('textColor').run(),
    };
  },
});

export const TiptapTextHighlightMark = Mark.create({
  name: 'textHighlight',
  addAttributes() {
    return {
      color: {
        default: null,
        parseHTML: (element: HTMLElement) =>
          element.style?.backgroundColor ||
          (element.tagName === 'MARK' ? 'rgba(251, 191, 36, 0.20)' : null),
        renderHTML: (attributes: Record<string, string | null>) => {
          if (!attributes.color) return {};
          return {
            style: `background-color: ${attributes.color}`,
            class: 'vibe-highlight-mark',
          };
        },
      },
    };
  },
  parseHTML() {
    return [{ tag: 'mark' }];
  },
  renderHTML({ HTMLAttributes }) {
    return ['mark', mergeAttributes(HTMLAttributes), 0];
  },
  addCommands() {
    return {
      setTextHighlight: (color) => ({ chain }) => {
        if (!color || color === 'none') return chain().unsetMark('textHighlight').run();
        return chain().setMark('textHighlight', { color }).run();
      },
      unsetTextHighlight: () => ({ chain }) => chain().unsetMark('textHighlight').run(),
    };
  },
});
