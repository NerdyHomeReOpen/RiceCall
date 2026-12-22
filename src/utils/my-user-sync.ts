import type { ApiFailure, ApiResult } from '@/shared/http';

import type * as Types from '@/types';

import { applyEntityUpdate } from './entity-update';

export type MyUserSyncActions = {
  // Resolves to null when nobody is logged in.
  fetchMyUser: () => Promise<ApiResult<Types.MyUser | null>>;
  onConnect: (callback: () => void) => () => void;
  onUserUpdate: (callback: (...args: { update: Types.MyUserUpdate }[]) => void) => () => void;
  onLoad: (user: Types.MyUser) => void;
  onFailure: (failure: ApiFailure) => void;
};

// Main Service sends only changed fields over the socket, so the signed-in user is read on every connect: after a login, an automatic login and a reconnect.
// It is also read right away, since a window that opens after the socket connected never hears that connect.
export function startMyUserSync(actions: MyUserSyncActions): () => void {
  let latestLoad = 0;
  let updatesDuringLoad: Types.MyUserUpdate[] = [];

  const load = async (): Promise<void> => {
    const currentLoad = ++latestLoad;
    updatesDuringLoad = [];
    const result = await actions.fetchMyUser();
    if (currentLoad !== latestLoad) return;
    if (!result.ok) return actions.onFailure(result.error);
    if (!result.data) return;

    // The answer may be older than the updates that arrived while it was on its way.
    actions.onLoad(updatesDuringLoad.reduce<Types.MyUser>((user, update) => applyEntityUpdate(user, update), result.data));
  };

  const unsubscribeConnect = actions.onConnect(() => void load());
  const unsubscribeUserUpdate = actions.onUserUpdate((...args) => void updatesDuringLoad.push(...args.map(({ update }) => update)));
  void load();

  return () => {
    latestLoad++;
    unsubscribeConnect();
    unsubscribeUserUpdate();
  };
}
