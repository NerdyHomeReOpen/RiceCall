import type { ApiFailure, ApiResult } from '@/shared/http';

import type * as Types from '@/types';

import { applyEntityUpdate } from './entity-update';
import { createLoadGuard } from './load-guard';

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
  const guard = createLoadGuard<Types.MyUserUpdate>();

  const load = async (): Promise<void> => {
    const loaded = await guard.load(actions.fetchMyUser);
    if (!loaded) return;
    const { result, updates } = loaded;
    if (!result.ok) return actions.onFailure(result.error);
    if (result.data) actions.onLoad(updates.reduce<Types.MyUser>((user, update) => applyEntityUpdate(user, update), result.data));
  };

  const unsubscribeConnect = actions.onConnect(() => void load());
  const unsubscribeUserUpdate = actions.onUserUpdate((...args) => guard.record(...args.map(({ update }) => update)));
  void load();

  return () => {
    guard.cancel();
    unsubscribeConnect();
    unsubscribeUserUpdate();
  };
}
