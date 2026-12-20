import type * as Types from '@/types';

// Main Service orders the two user IDs of a conversation by code unit (`<`), not by locale.
export function getDirectMessagePair(userIdA: string, userIdB: string): Pick<Types.DirectMessage, 'userId1' | 'userId2'> {
  return userIdA < userIdB ? { userId1: userIdA, userId2: userIdB } : { userId1: userIdB, userId2: userIdA };
}

export function isDirectMessageBetween(message: Pick<Types.DirectMessage, 'userId1' | 'userId2'>, userIdA: string, userIdB: string): boolean {
  const pair = getDirectMessagePair(userIdA, userIdB);
  return message.userId1 === pair.userId1 && message.userId2 === pair.userId2;
}

// The other user of a conversation: the sender when someone else sent it, otherwise the other ID of the pair (own messages and notices).
export function getDirectMessageTargetId(message: Types.DirectMessage | Types.DirectMessageNotice, userId: string): string {
  if ('sender' in message && message.sender.userId !== userId) return message.sender.userId;
  return message.userId1 === userId ? message.userId2 : message.userId1;
}
