import type * as Types from '@/types';

export function getDirectMessagePopupId(targetId: Types.User['userId']): string {
  return `directMessage-${targetId}`;
}

// The other user of a conversation: the sender when someone else sent it, otherwise the other ID of the pair (own messages and notices).
export function getDirectMessageTargetId(message: Types.DirectMessage | Types.DirectMessageNotice, userId: string): string {
  if ('sender' in message && message.sender.userId !== userId) return message.sender.userId;
  return message.userId1 === userId ? message.userId2 : message.userId1;
}
