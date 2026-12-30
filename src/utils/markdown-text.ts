import type * as Types from '@/types';

import { escapeHtml } from '@/utils/tag-converter';

// Every symbol that Markdown lets a backslash take the meaning from, except &, < and >, which HTML would read first.
const SYMBOL = "[!-%'-/:;=?@[-`{-~]";

const SYMBOL_REGEX = new RegExp(SYMBOL, 'g');
const ESCAPED_SYMBOL_REGEX = new RegExp(`\\\\(${SYMBOL})`, 'g');

function escapeMarkdown(text: string): string {
  return escapeHtml(text.replace(SYMBOL_REGEX, '\\$&'));
}

export function unescapeSymbols(text: string): string {
  return text.replace(ESCAPED_SYMBOL_REGEX, '$1');
}

// The values of a sentence are names and other texts that people wrote. Where the sentence is shown as Markdown, nothing in them may mean something to HTML, Markdown or the App's own tags.
export function escapeParameter(parameter: Types.Message['parameter'] = {}): Types.Message['parameter'] {
  return Object.fromEntries(Object.entries(parameter).map(([key, value]) => [key, typeof value === 'string' ? escapeMarkdown(value) : value]));
}
