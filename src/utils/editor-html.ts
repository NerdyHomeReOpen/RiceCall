import { getHTMLFromFragment } from '@tiptap/react';
import type { Editor } from '@tiptap/react';
import { Fragment } from '@tiptap/pm/model';
import type { Node } from '@tiptap/pm/model';

import { toTags } from '@/utils/tag-converter';

type Line = { lineBreak: Node | null; nodes: Node[] };

function isBlank({ nodes }: Line): boolean {
  return nodes.every((node) => node.isText && /^[ \t]*$/.test(node.text ?? ''));
}

// Markdown's rule: a blank line ends a paragraph, and blank lines at its ends are not part of it.
function splitParagraph(paragraph: Node): Node[] {
  const lines: Line[] = [{ lineBreak: null, nodes: [] }];

  paragraph.forEach((node) => {
    if (node.type.name === 'hardBreak') lines.push({ lineBreak: node, nodes: [] });
    else lines[lines.length - 1].nodes.push(node);
  });

  const paragraphs: Node[][] = [];

  lines.forEach((line, index) => {
    if (isBlank(line)) return;
    const isNext = index > 0 && !isBlank(lines[index - 1]);

    if (isNext) paragraphs[paragraphs.length - 1].push(...(line.lineBreak ? [line.lineBreak] : []), ...line.nodes);
    else paragraphs.push([...line.nodes]);
  });

  return paragraphs.map((nodes) => paragraph.copy(Fragment.from(nodes)));
}

function toMarkdownStructure(node: Node): Node[] {
  if (node.type.name === 'paragraph') return splitParagraph(node);
  if (node.isTextblock || node.isLeaf) return [node];
  const children = node.children.flatMap(toMarkdownStructure);
  const paragraphs = children.filter((child) => child.type.name === 'paragraph');

  // An item of an ordinary Markdown list has no <p>. An alignment needs one, since it is a style of the <p>.
  const isPlainItem = node.type.name === 'listItem' && paragraphs.length === 1 && !paragraphs[0].attrs.textAlign;

  return [node.copy(Fragment.from(isPlainItem ? children.flatMap((child) => (child === paragraphs[0] ? child.children : [child])) : children))];
}

// What an editor saves or sends has the structure that an official announcement gets from the same text: <br> between lines, and a new <p> after a blank line.
export function getEditorHtml({ state, schema }: Editor): string {
  return toTags(getHTMLFromFragment(toMarkdownStructure(state.doc)[0].content, schema));
}

// Main Service counts the sent HTML without its tags and emoji codes, so line breaks, emoji and embeds add nothing.
export function getTextLength(editor: Editor): number {
  return editor.getText({ blockSeparator: '', textSerializers: { hardBreak: () => '' } }).length;
}
