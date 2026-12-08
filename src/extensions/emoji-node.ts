import { Node } from '@tiptap/core';

import { EMOJIS } from '@/constants';

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    emoji: {
      insertEmoji: (attrs: Record<string, string>) => ReturnType;
    };
  }
}

export const EmojiNode = Node.create({
  name: 'emoji',
  group: 'inline',
  inline: true,
  atom: true,
  selectable: true,
  addAttributes() {
    return {
      code: { default: '' },
      src: { default: '' },
    };
  },
  parseHTML() {
    return [
      {
        tag: 'img[data-emoji]',
        getAttrs: (element) => ({
          code: (element as HTMLElement).dataset.emoji,
          src: (element as HTMLImageElement).src,
        }),
      },
    ];
  },
  renderHTML({ node }) {
    return [
      'img',
      {
        'data-emoji': node.attrs.code,
        'src': EMOJIS.find((e) => e.code === node.attrs.code)?.path,
        'class': 'markdown-emoji',
      },
    ];
  },
  addCommands() {
    return {
      insertEmoji:
        (attrs) =>
        ({ chain }) =>
          chain().insertContent({ type: this.name, attrs }).run(),
    };
  },
});
