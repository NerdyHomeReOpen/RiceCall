import type * as Types from '@/types';

const waiting = new Map<string, (answer: Types.PopupAnswer) => void>();

export async function waitForAnswer(id: string): Promise<Types.PopupAnswer> {
  return await new Promise((resolve) => waiting.set(id, resolve));
}

// null when the popup is gone. Once it was answered, that changes nothing any more.
export function answerPopup(id: string, answer: Types.PopupAnswer): void {
  waiting.get(id)?.(answer);
  waiting.delete(id);
}
