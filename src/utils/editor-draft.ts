import type { Editor, JSONContent } from '@tiptap/react';

// The user can have closed the box or begun another text before Main Service refuses the one they sent.
export function putBackDraft(editor: Editor, draft: JSONContent): void {
  if (!editor.isDestroyed && editor.isEmpty) editor.commands.setContent(draft);
}
