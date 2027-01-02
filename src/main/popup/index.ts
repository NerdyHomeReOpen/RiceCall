import type * as Types from '@/types';

import { modules } from '@/main/modules';

export const initialData = {
  // What the window with this ID was opened with.
  get: (id: string): unknown => {
    return modules.default.getInitialData(id);
  },
};

export const directMessages = {
  receive: (targetId: Types.User['userId'], event: Types.DirectMessageEvent, options?: Types.DirectMessageOptions): void => {
    modules.default.receiveDirectMessage(targetId, event, options);
  },
  // Listens before it takes what already waits, so nothing is lost in between.
  onReceive: (popupId: string, callback: (events: Types.DirectMessageEvent[]) => void): (() => void) => {
    const take = () => {
      const events = modules.default.takeDirectMessages(popupId);
      if (events.length) callback(events);
    };

    const unsubscribe = modules.default.listen('direct-messages-waiting', take);
    take();
    return unsubscribe;
  },
};

export const popup = {
  open: async <T extends Types.PopupType>(type: T, id: string, ...[initialData, shouldForce]: Types.PopupOpenArgs<T>): Promise<unknown> => {
    return await modules.default.openPopup(type, id, initialData ?? ({} as Types.PopupInitialData[T]), shouldForce);
  },
  openRequest: async ({ type, id, initialData, shouldForce }: Types.PopupOpenRequest): Promise<unknown> => {
    return await modules.default.openPopup(type, id, initialData, shouldForce);
  },
  // The mouse or the keyboard is used in a small window, which has its own page on the desktop.
  onInput: (callback: () => void): (() => void) => {
    return modules.default.listen('popup-input', callback);
  },
  // The page of a window of its own has drawn its layout, so the window can be shown.
  tellDrawn: (): void => {
    modules.default.tellPopupDrawn();
  },
  close: (id: string): void => {
    modules.default.closePopup(id);
  },
  // Runs onSubmit when the user confirms the popup opened here, and never for another popup with the same ID. If it gives false, the popup stays open and can be confirmed again.
  ask: async <T>({ type, id, initialData }: Types.PopupQuestion, onSubmit: (data: T) => unknown): Promise<void> => {
    let answer = await modules.default.askPopup(type, id, initialData);

    while (answer) {
      let isDone = true;

      try {
        isDone = (await onSubmit(answer.data as T)) !== false;
      } finally {
        answer = await modules.default.replyToPopup(answer.replyId, isDone);
      }
    }
  },
  // Resolves to whether the window that asked is done with this popup.
  submit: async (id: string, data?: unknown): Promise<boolean> => {
    return await modules.default.popupSubmit(id, data);
  },
};
