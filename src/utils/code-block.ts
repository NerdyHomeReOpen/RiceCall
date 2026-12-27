// A code block that does not already start its own Markdown block: something is before it in its line, or the line above it is HTML. After a backtick it is only a text about HTML.
const FOLLOWING_CODE_BLOCK_REGEX = /(?<=[^\n`]|>\n)<pre><code[^>]*>[\s\S]*?<\/code><\/pre>/g;

const BLANK_LINE_REGEX = /\n[ \t]*\n/;

// Markdown ends an HTML block at a blank line, unless the block starts with <pre>: that one goes on to </pre>. So a code block with blank lines has to start a block of its own.
export function separateCodeBlocks(html: string): string {
  return html.replace(FOLLOWING_CODE_BLOCK_REGEX, (codeBlock) => (BLANK_LINE_REGEX.test(codeBlock) ? `\n\n${codeBlock}` : codeBlock));
}
