import type * as Types from '@/types';

// Longer ago, and the user has most likely gone on to something else.
const RETURN_LIMIT_MS = 10 * 60_000;

// connectServer has no answer of its own, so a group that has not let the user in by then has refused them.
const ANSWER_LIMIT_MS = 15_000;

type Place = { serverId: string; displayId: string; channelId: string | null };

export type ReturnActions = {
  getPlace: () => Place | null;
  enterServer: (serverId: string, displayId: string) => void;
  // Goes there only if the channel still exists and needs no password.
  enterChannel: (place: { serverId: string; channelId: string }) => void;
};

export type ReturnTracker = {
  lose: () => void;
  hear: (update: Partial<Types.MyUser>) => void;
  forget: () => void;
};

// After a break of more than a minute Main Service has taken the user out of the group. Once the connection is back, they go to where they were.
// Whoever left, was removed or logged in elsewhere is out of the group before the connection ends, so there is no place to go back to.
export function createReturnTracker({ getPlace, enterServer, enterChannel }: ReturnActions): ReturnTracker {
  let lost: (Place & { at: number }) | null = null;

  // Since when the user is on the way back.
  let askedAt: number | null = null;

  return {
    // A second break on the way back still counts from the first one.
    lose: () => {
      const place = getPlace();
      const isRefused = askedAt !== null && Date.now() - askedAt > ANSWER_LIMIT_MS;

      if (place) lost = { ...place, at: Date.now() };
      else if (isRefused) lost = null;

      askedAt = null;
    },
    // The first update after the connection is back says where the user is, and names no group if they are still in it. Later ones are what the user does.
    hear: (update) => {
      if (!lost) return;

      if (update.currentServerId === undefined) {
        if (askedAt === null) lost = null;
        return;
      }

      const { serverId, displayId, channelId, at } = lost;

      if (update.currentServerId === null) {
        // The user can also have left again before the way back was over.
        if (askedAt !== null || Date.now() - at > RETURN_LIMIT_MS) {
          lost = null;
          return;
        }

        askedAt = Date.now();
        enterServer(serverId, displayId);
        return;
      }

      const isBack = askedAt !== null && update.currentServerId === serverId;
      lost = null;
      askedAt = null;
      if (isBack && channelId && update.currentChannelId !== channelId) enterChannel({ serverId, channelId });
    },
    // The user wants to go somewhere else. On the way back a link is not followed any more.
    forget: () => {
      if (askedAt === null) lost = null;
    },
  };
}
