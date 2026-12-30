import type { ChainedCommands } from '@tiptap/react';

export type ChosenStyles = { fontSize: string | null; textColor: string | null };

// Only what the writer chose goes into a message. The rest looks the way its reader has set it.
export function applyChosenStyles(chain: ChainedCommands, { fontSize, textColor }: ChosenStyles): ChainedCommands {
  if (textColor) chain.setColor(textColor);
  if (fontSize) chain.setFontSize(fontSize);
  return chain;
}
