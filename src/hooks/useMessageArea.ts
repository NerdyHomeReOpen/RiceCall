import type { RefObject } from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';

import type * as Types from '@/types';

import { MESSAGE_VIEWER_DEVIATION } from '@/constants';

// React has to draw the new messages before the end of the area is known.
const DRAW_DELAY_MS = 50;

export type MessageArea = {
  messageAreaRef: RefObject<HTMLDivElement | null>;
  // What came while the user was reading further up.
  unreadMessageCount: number;
  handleScroll: () => void;
  scrollToEnd: () => void;
};

// Keeps a list of messages at its end as long as the user is there, whatever the height of a new message.
export function useMessageArea(messages: (Types.ChannelMessage | Types.DirectMessage | Types.PromptMessage)[], userId: string): MessageArea {
  const messageAreaRef = useRef<HTMLDivElement>(null);
  const isAtEndRef = useRef<boolean>(true);
  const lastTopRef = useRef<number>(0);
  const messageCountRef = useRef<number>(0);
  const [unreadMessageCount, setUnreadMessageCount] = useState<number>(0);

  const scrollToEnd = useCallback(() => {
    isAtEndRef.current = true;
    setUnreadMessageCount(0);
    messageAreaRef.current?.scrollTo({ top: messageAreaRef.current.scrollHeight, behavior: 'smooth' });
  }, []);

  const handleScroll = useCallback(() => {
    if (!messageAreaRef.current) return;
    const { scrollHeight, scrollTop, clientHeight } = messageAreaRef.current;
    const isNearEnd = scrollHeight - scrollTop - clientHeight <= MESSAGE_VIEWER_DEVIATION;

    // Only going up leaves the end: on the way down to a high message, the end is far away for a moment.
    if (isNearEnd || scrollTop < lastTopRef.current) isAtEndRef.current = isNearEnd;

    lastTopRef.current = scrollTop;
    if (isNearEnd) setUnreadMessageCount(0);
  }, []);

  useEffect(() => {
    const newCount = messages.length - messageCountRef.current;
    messageCountRef.current = messages.length;

    if (newCount < 0) {
      isAtEndRef.current = true;
      setUnreadMessageCount(0);
    }

    if (newCount <= 0) return;
    const lastMessage = messages[messages.length - 1];
    const isFromSomebodyElse = 'sender' in lastMessage && lastMessage.sender.userId !== userId;

    if (isAtEndRef.current || !isFromSomebodyElse) setTimeout(scrollToEnd, DRAW_DELAY_MS);
    else setUnreadMessageCount((prev) => prev + newCount);
  }, [messages, userId, scrollToEnd]);

  // A notice above the messages or a higher box below them takes some of the height, which would hide the last one.
  useEffect(() => {
    const messageArea = messageAreaRef.current;
    if (!messageArea) return;

    const observer = new ResizeObserver(() => {
      if (isAtEndRef.current) messageArea.scrollTo({ top: messageArea.scrollHeight });
    });

    observer.observe(messageArea);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') scrollToEnd();
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [scrollToEnd]);

  return { messageAreaRef, unreadMessageCount, handleScroll, scrollToEnd };
}
