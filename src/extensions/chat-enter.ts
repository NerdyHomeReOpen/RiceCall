import { Extension } from '@tiptap/react';
import { splitBlock } from 'prosemirror-commands';

export const ChatEnter = Extension.create({
  name: 'chatEnter',
  addOptions() {
    return {
      onSend: null as null | ((message: string) => void),
    };
  },
  addKeyboardShortcuts() {
    return {
      'Shift-Enter': ({ editor }) => {
        return splitBlock(editor.state, editor.view.dispatch);
      },
      'Enter': () => {
        return true;
      },
    };
  },
});
