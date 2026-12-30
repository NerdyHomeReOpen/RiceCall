import type * as Types from '@/types';

import { modules } from '@/main/modules';

export const initialData = {
  // Calls back with null while the data is still being read, and again when it is there. Listens before it asks, so nothing is lost in between.
  onReceive: (id: string, callback: (data: unknown | null) => void): (() => void) => {
    let isThere = false;

    const take = () => {
      if (isThere) return;
      const data = modules.default.getInitialData(id);
      isThere = data !== null;
      callback(data);
    };

    const unsubscribe = modules.default.listen('initial-data-ready', take);
    take();
    return unsubscribe;
  },
};

export const directMessages = {
  receive: (targetId: Types.User['userId'], event: Types.DirectMessageEvent): void => {
    modules.default.receiveDirectMessage(targetId, event);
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
    return await modules.default.openPopup(type, id, initialData ?? ({} as Types.PopupOpenData<T>), shouldForce);
  },
  openRequest: async ({ type, id, initialData, shouldForce }: Types.PopupOpenRequest): Promise<unknown> => {
    return await modules.default.openPopup(type, id, initialData, shouldForce);
  },
  close: (id: string): void => {
    modules.default.closePopup(id);
  },
  closeAll: (): void => {
    modules.default.closeAllPopups();
  },
  // Runs onSubmit when the user confirms the popup opened here, and never for another popup with the same ID.
  ask: async <T>({ type, id, initialData }: Types.PopupQuestion, onSubmit: (data: T) => void): Promise<void> => {
    const answer = await modules.default.askPopup(type, id, initialData);
    if (answer) onSubmit(answer.data as T);
  },
  submit: (id: string, data?: unknown): void => {
    modules.default.popupSubmit(id, data);
  },
};
