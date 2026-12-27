import type * as Types from '@/types';

import { modules } from '@/main/modules';

export const initialData = {
  get: (id: string): unknown | null => {
    return modules.default.getInitialData(id);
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
  submit: (to: string, data?: unknown): void => {
    modules.default.popupSubmit(to, data);
  },
  onSubmit: <T>(popupId: string, callback: (data: T) => void): (() => void) => {
    modules.default.eventEmitter.removeAllListeners(`popup-submit-${popupId}`);
    return modules.default.listen(`popup-submit-${popupId}`, callback);
  },
};
