import type * as Types from '@/types';

type Reply<Popup> = { popup: Popup; tell: (isDone: boolean) => void; isPopupGone: boolean };

export type Questions<Popup> = {
  wait: (popup: Popup) => Promise<Types.PopupAnswer>;
  answer: (popup: Popup, data: unknown) => Promise<boolean>;
  reply: (replyId: number, isDone: boolean) => Promise<Types.PopupAnswer>;
  drop: (popup: Popup) => void;
  abandon: (popup: Popup) => void;
};

// Between a popup and the window that asked: the asker gets the answer and replies whether the popup is done with, which closes it. Otherwise the popup stays and can be answered again.
export function createQuestions<Popup>(): Questions<Popup> {
  const askers = new Map<Popup, (answer: Types.PopupAnswer) => void>();
  const replies = new Map<number, Reply<Popup>>();
  let lastReplyId = 0;
  const wait = async (popup: Popup): Promise<Types.PopupAnswer> => await new Promise((resolve) => askers.set(popup, resolve));
  const repliesFor = (popup: Popup): Reply<Popup>[] => [...replies.values()].filter((reply) => reply.popup === popup);

  return {
    wait,
    // Resolves to whether the popup is done with. It is when nobody waits for its answer.
    answer: async (popup, data) => {
      const tellAsker = askers.get(popup);
      if (!tellAsker) return true;
      askers.delete(popup);

      return await new Promise((resolve) => {
        const replyId = ++lastReplyId;
        replies.set(replyId, { popup, tell: resolve, isPopupGone: false });
        tellAsker({ data, replyId });
      });
    },
    // Resolves to the next answer, or to null when there will be none.
    reply: async (replyId, isDone) => {
      const reply = replies.get(replyId);
      if (!reply) return null;
      replies.delete(replyId);
      reply.tell(isDone);
      return isDone || reply.isPopupGone ? null : await wait(reply.popup);
    },
    // The popup is gone.
    drop: (popup) => {
      askers.get(popup)?.(null);
      askers.delete(popup);
      for (const reply of repliesFor(popup)) reply.isPopupGone = true;
    },
    // The window that asked is gone.
    abandon: (popup) => {
      askers.delete(popup);
      for (const reply of repliesFor(popup)) reply.tell(true);
    },
  };
}
