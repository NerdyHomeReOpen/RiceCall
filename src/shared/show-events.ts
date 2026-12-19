// Copied from RiceCallBlueprint/shared/show-events.ts by scripts/sync-shared.mjs. Do not edit; change the source and run the script.
export type ShowAction = 'heart' | 'flower';

// nickname is the anchor's or sender's nickname in the channel's server; Show displays nickname ?? name.
export type ShowProfile = { userId: string; name: string; nickname: string | null; avatarUrl: string | null; hearts: number; flowers: number };

export type ShowViewer = {
  userId: string;
  isHeartUsed: boolean;
  heartRestoreAt: number | null;
  availableFlowers: number;
  nextRestoreAt: number | null;
  flowerCooldownMs: number;
  totalSentFlowers: number;
  maxFlowers: number;
};

export type ShowSnapshotEvent = { type: 'snapshot'; channelId: string; voiceMode: string; anchor: ShowProfile | null };
export type ShowGiftEvent = { type: 'gift'; channelId: string; action: ShowAction; sender: ShowProfile | null; receiverId: string; receiver: ShowProfile | null; quantity: number };

// Sent on Main Service's public SSE, so it carries no viewer's own quota.
export type ShowEvent = ShowSnapshotEvent | ShowGiftEvent;

export type ShowViewerMessage = { type: 'ricecall-show:viewer'; channelId: string; viewer: ShowViewer | null };

// Only a rejected gift is reported, since its Main Service error key picks the tip Show displays.
export type ShowGiftResultMessage = { type: 'ricecall-show:gift-result'; channelId: string; requestId: string; ok: false; error: string };

export type ShowParentMessage = ShowViewerMessage | ShowGiftResultMessage;

// requestId lets Main Service drop a gift the App sends twice.
export type ShowFrameMessage = { type: 'ricecall-show:gift'; channelId: string; action: ShowAction; requestId: string };
