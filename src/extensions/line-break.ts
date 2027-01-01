import { Extension } from '@tiptap/react';
import type { Editor } from '@tiptap/react';
import { Fragment, Slice } from '@tiptap/pm/model';
import type { Mark, Node, ResolvedPos } from '@tiptap/pm/model';
import { Plugin, TextSelection } from '@tiptap/pm/state';

const LIST_MARKERS: Record<string, RegExp> = { bulletList: /^\s*[-+*]$/, orderedList: /^\d+\.$/ };
const CODE_MARKER = /^(?:```|~~~)[a-z]*$/;

// What starts a heading, a list, a quote or a code block without a blank line above it, as in Markdown.
const BLOCK_MARKER = /^(?:#{1,6}|\s*[-+*]|1\.|\s*>|(?:```|~~~)[a-z]*)$/;

function isParagraph(node: Node | null): node is Node {
  return node?.type.name === 'paragraph';
}

function isLineBreak(node: Node | null): boolean {
  return node?.type.name === 'hardBreak';
}

function getListName($pos: ResolvedPos): string | null {
  return $pos.depth > 1 && $pos.node(-1).type.name === 'listItem' ? $pos.node(-2).type.name : null;
}

function getLine($pos: ResolvedPos): { start: number; end: number; textBefore: string } {
  let [start, end] = [$pos.start(), $pos.end()];

  $pos.parent.forEach((node, offset) => {
    if (!isLineBreak(node)) return;
    const at = $pos.start() + offset;

    if (at < $pos.pos) start = at + 1;
    else end = Math.min(end, at);
  });

  return { start, end, textBefore: $pos.doc.textBetween(start, $pos.pos, null, '\ufffc') };
}

function getKeptMarks({ state, extensionManager }: Editor): Mark[] {
  const marks = state.storedMarks ?? state.selection.$from.marks();
  return marks.filter((mark) => extensionManager.splittableMarks.includes(mark.type.name));
}

// One press is a <br>. One more on the empty line it made starts a new paragraph, as a blank line does in the Markdown of an official announcement.
function breakLine(editor: Editor): boolean {
  const { state, view } = editor;
  const { selection, schema, tr } = state;
  const { $from } = selection;
  if (!isParagraph($from.parent) || $from.parent.content.size === 0) return false;

  if (selection.empty && CODE_MARKER.test(getLine($from).textBefore)) {
    separateLine(editor);
    return false;
  }

  // A blank line ends a list or a quote.
  if (selection.empty && isLineBreak($from.nodeBefore) && $from.depth > 1) {
    separateLine(editor);
    return true;
  }

  const marks = getKeptMarks(editor);
  if (selection instanceof TextSelection) tr.deleteSelection();
  const pos = tr.mapping.map($from.pos);

  if (isLineBreak(tr.doc.resolve(pos).nodeBefore)) tr.delete(pos - 1, pos).split(pos - 1);
  else tr.insert(pos, schema.nodes.hardBreak.create(null, null, marks));

  view.dispatch(tr.ensureMarks(marks).scrollIntoView());
  return true;
}

// The other way round: Backspace at the start of a paragraph and Delete at its end leave a <br> first.
function joinParagraphs(editor: Editor, isForward: boolean): boolean {
  const { selection, schema, tr } = editor.state;
  const { $from, empty } = selection;
  const isAtEdge = $from.parentOffset === (isForward ? $from.parent.content.size : 0);
  if (!empty || !isParagraph($from.parent) || !isAtEdge) return false;
  const seam = isForward ? $from.after() : $from.before();
  const { nodeBefore, nodeAfter } = tr.doc.resolve(seam);
  if (!isParagraph(nodeBefore) || !isParagraph(nodeAfter)) return false;

  // An empty paragraph or an empty line at the seam is what one press takes away.
  const hasEmptyParagraph = nodeBefore.content.size === 0 || (isForward && nodeAfter.content.size === 0);

  if (hasEmptyParagraph || isLineBreak(nodeBefore.lastChild) || isLineBreak(nodeAfter.firstChild)) return false;
  const marks = getKeptMarks(editor);
  tr.join(seam).insert(seam - 1, schema.nodes.hardBreak.create(null, null, marks));
  if (isForward) tr.setSelection(TextSelection.create(tr.doc, seam - 1));
  editor.view.dispatch(tr.ensureMarks(marks).scrollIntoView());
  return true;
}

// Makes the line with the cursor a paragraph of its own, outside any list or quote.
function separateLine(editor: Editor): void {
  const { selection, tr } = editor.state;
  const { $from } = selection;
  const { start, end, textBefore } = getLine($from);
  const isFirstLine = start === $from.start();
  const isInList = getListName($from) !== null;
  const marks = getKeptMarks(editor);

  // Only a heading ends with its line; the lines below a list item or a quote belong to it.
  if (textBefore.startsWith('#') && end < $from.end()) tr.delete(end, end + 1).split(end);

  tr.setSelection(TextSelection.create(tr.doc, $from.pos));
  if (!isFirstLine) tr.delete(start - 1, start).split(start - 1, isInList ? 2 : 1);
  editor.view.dispatch(tr);
  const lift = () => editor.commands.first(({ commands }) => [() => commands.liftListItem('listItem'), () => commands.lift('blockquote')]);
  while (!isFirstLine && editor.state.selection.$from.depth > 1 && lift());
  editor.view.dispatch(editor.state.tr.ensureMarks(marks).scrollIntoView());
}

// Reads a marker that is typed in a line below the first one of a paragraph, where the editor's own rules do not look for it.
function startBlock(editor: Editor, from: number, to: number, text: string): boolean {
  const { state, view } = editor;
  const $from = state.doc.resolve(from);
  const isInCode = $from.marks().some((mark) => mark.type.spec.code);
  if (text !== ' ' || from !== to || view.composing || isInCode || !isParagraph($from.parent)) return false;
  const { start, end, textBefore } = getLine($from);
  const isFirstLine = start === $from.start();
  const listName = getListName($from);

  if (!isFirstLine && listName && LIST_MARKERS[listName]?.test(textBefore)) {
    const tr = state.tr.delete(start - 1, from).split(start - 1, 2);
    view.dispatch(tr.ensureMarks(getKeptMarks(editor)).scrollIntoView());
    return true;
  }

  // The next line of a quote may have its marker too.
  if (!isFirstLine && $from.depth > 1 && $from.node(-1).type.name === 'blockquote' && textBefore.trim() === '>') {
    view.dispatch(state.tr.delete(start, from).ensureMarks(getKeptMarks(editor)).scrollIntoView());
    return true;
  }

  const isSeparate = isFirstLine && (end === $from.end() || !textBefore.startsWith('#'));
  if (isSeparate || !BLOCK_MARKER.test(textBefore)) return false;
  separateLine(editor);
  const at = editor.state.selection.from;
  const insertText = () => editor.state.tr.insertText(text, at);
  const isHandled = view.someProp('handleTextInput', (handle) => handle(view, at, at, text, insertText));
  if (!isHandled) view.dispatch(insertText());
  return true;
}

// The stored marks are a size or a colour that was chosen and has no text yet.
function parseText(text: string, $context: ResolvedPos, storedMarks: readonly Mark[] | null): Slice {
  const { schema } = $context.doc.type;
  const marks = storedMarks ?? $context.marks();

  const paragraphs = text
    .replace(/\r\n?/g, '\n')
    .split(/\n(?:[ \t]*\n)+/)
    .map((paragraph) => {
      const lines = paragraph.split('\n').map((line) => (line ? [schema.text(line, marks)] : []));

      return schema.nodes.paragraph.create(
        null,
        lines.flatMap((line, index) => (index === 0 ? line : [schema.nodes.hardBreak.create(null, null, marks), ...line])),
      );
    });

  return new Slice(Fragment.from(paragraphs), 1, 1);
}

// Lines and paragraphs work as in the Markdown of an official announcement, whether they are typed or pasted. It comes last in the list of extensions, so its keys are asked first.
export const LineBreak = Extension.create<{ isEnterSend: boolean }>({
  name: 'lineBreak',
  addOptions() {
    return { isEnterSend: false };
  },
  addKeyboardShortcuts() {
    const { editor, options } = this;
    const handleBackspace = () => joinParagraphs(editor, false);
    const handleDelete = () => joinParagraphs(editor, true);

    return {
      // The message boxes send on Enter themselves. In a list, Enter makes the next item.
      'Enter': () => options.isEnterSend || (getListName(editor.state.selection.$from) === null && breakLine(editor)),
      'Shift-Enter': () =>
        breakLine(editor) ||
        editor.commands.first(({ commands }) => [() => commands.newlineInCode(), () => commands.createParagraphNear(), () => commands.liftEmptyBlock(), () => commands.splitBlock()]),
      'Backspace': handleBackspace,
      'Shift-Backspace': handleBackspace,
      'Mod-Backspace': handleBackspace,
      'Delete': handleDelete,
      'Mod-Delete': handleDelete,
    };
  },
  addProseMirrorPlugins() {
    const { editor } = this;

    return [
      new Plugin({
        props: {
          handleTextInput: (_, from, to, text) => startBlock(editor, from, to, text),
          clipboardTextParser: (text, $context, _, { state }) => parseText(text, $context, state.storedMarks),
          // Pasted text does not take the fonts, sizes and colours of a style sheet; without a closing tag, the style sheet goes on to the end.
          transformPastedHTML: (html) => html.replace(/<style(?![\w-])[^>]*>[\s\S]*?(?:<\/style(?![\w-])[^>]*>|$)/gi, ''),
        },
      }),
    ];
  },
});
