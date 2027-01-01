import React, { useEffect, useMemo, useRef, useState } from 'react';
import { shallowEqual } from 'react-redux';
import { useTranslation } from 'react-i18next';
import Image from 'next/image';

import type { ApiResult } from '@/shared/http';
import { HISTORY_KEYWORD_MAX_LENGTH } from '@/shared/limits';

import type * as Types from '@/types';
import { RelationStatus } from '@/types';

import * as ipc from '@/main/ipc';

import { openUserInfo } from '@/actions';

import { ALLOWED_MESSAGE_KEYS, DEFAULT_USER_AVATAR_URL } from '@/constants';

import { useResizeHandle } from '@/hooks/useResizeHandle';
import { useAppSelector } from '@/hooks/useStore';

import MarkdownContent from '@/components/features/markdown-content';
import MessageAttachments from '@/components/features/message-attachments';

import Logger from '@/utils/logger';
import { getDefaultFriendGroup } from '@/utils/default';
import { getChannelDisplayName, getFormatDate } from '@/utils/language';
import { showFailure } from '@/utils/show-failure';

import PageButtons from './PageButtons';

type ChatHistoryPopupProps = Types.PopupProps<'chatHistory'>;
type HistorySource = 'direct' | 'channel';

interface ContactGroupProps {
  friendGroup: Types.MyFriendGroup;
  contacts: Types.MyFriend[];
  isBlacklist: boolean;
  selectedUserId: string | null;
  onSelect: (userId: string) => void;
}

interface HistoryMessageItemProps {
  message: Types.HistoryMessage;
}

const DAY_MILLISECONDS = 24 * 60 * 60 * 1000;

const RANGES = [
  { days: 7, labelKey: 'chat-history-last-week' },
  { days: 30, labelKey: 'chat-history-last-month' },
  { days: 90, labelKey: 'chat-history-last-three-months' },
];

const ContactGroup: React.FC<ContactGroupProps> = React.memo(({ friendGroup, contacts, isBlacklist, selectedUserId, onSelect }) => {
  const [isExpanded, setIsExpanded] = useState<boolean>(true);

  const groupContacts = useMemo(() => {
    if (isBlacklist) return contacts.filter((f) => f.properties.isBlocked);
    const unblocked = contacts.filter((f) => !f.properties.isBlocked);
    if (friendGroup.friendGroupId) return unblocked.filter((f) => f.properties.friendGroupId === friendGroup.friendGroupId);
    return unblocked.filter((f) => !f.properties.friendGroupId);
  }, [contacts, friendGroup.friendGroupId, isBlacklist]);

  const handleTabClick = () => {
    setIsExpanded((prev) => !prev);
  };

  return (
    <div className="flex flex-col">
      <div className="friend-item flex gap-[2px] items-center h-[25px] px-[5px] cursor-pointer" onClick={handleTabClick}>
        <div className={`shrink-0 w-[14px] h-[14px] bg-[url('/channel/channelIcon.png')] bg-no-repeat ${isExpanded ? 'bg-position-[-14px_0]' : 'bg-position-[0_0]'}`} />
        <div className="truncate">{friendGroup.name}</div>
        <div>{`(${groupContacts.length})`}</div>
      </div>
      <div style={isExpanded ? {} : { display: 'none' }}>
        {groupContacts.map((friend) => (
          <div
            key={friend.userId}
            className={`friend-item flex gap-[4px] items-center h-[32px] pr-[5px] pl-[43px] cursor-pointer ${selectedUserId === friend.userId ? 'selected' : ''}`}
            onClick={() => onSelect(friend.userId)}
          >
            <Image className="shrink-0 w-[22px] h-[22px] object-cover" src={friend.avatarUrl || DEFAULT_USER_AVATAR_URL} alt={friend.name} width={22} height={22} loading="lazy" draggable="false" />
            <div className="truncate">{friend.properties.note || friend.name}</div>
          </div>
        ))}
      </div>
    </div>
  );
});

ContactGroup.displayName = 'ContactGroup';

const HistoryMessageItem: React.FC<HistoryMessageItemProps> = React.memo(({ message }) => {
  const { t } = useTranslation();
  const { sender } = message;
  const isOwnMessage = useAppSelector((state) => state.user.data.userId === sender.userId);

  // System messages store translation keys among their words, as the chat views show them. A shake is stored once for both sides, in the words of its sender.
  const content = message.content
    .split(' ')
    .map((word) => (word === 'message:send-shake-window' && !isOwnMessage ? 'message:receive-shake-window' : word))
    .map((word) => (ALLOWED_MESSAGE_KEYS.includes(word) ? t(word) : word))
    .join(' ');

  const handleUsernameClick = () => {
    openUserInfo(sender.userId);
  };

  return (
    <div className="flex flex-col gap-[6px] pt-[4px] pr-[10px] pb-[7px] pl-[12px] hover:bg-history-message-hover">
      <div className="flex gap-[10px] leading-[16px] select-text">
        <div className="truncate text-text-color-quaternary cursor-pointer hover:underline" onClick={handleUsernameClick}>
          {sender.properties.nickname || sender.name}
        </div>
        <div className="shrink-0 text-text-message-time">{getFormatDate(message.sentAt, 'minute')}</div>
      </div>
      {content && <MarkdownContent markdownText={content} />}
      <MessageAttachments attachments={message.attachments} />
    </div>
  );
});

HistoryMessageItem.displayName = 'HistoryMessageItem';

const ChatHistoryPopup: React.FC<ChatHistoryPopupProps> = React.memo(({ targetId: initialTargetId }) => {
  const { t } = useTranslation();
  const user = useAppSelector((state) => ({ currentServerId: state.user.data.currentServerId, currentChannelId: state.user.data.currentChannelId }), shallowEqual);
  const currentChannel = useAppSelector((state) => ({ name: state.currentChannel.data.name, isLobby: state.currentChannel.data.isLobby }), shallowEqual);
  const friends = useAppSelector((state) => state.friends.data, shallowEqual);
  const friendGroups = useAppSelector((state) => state.friendGroups.data, shallowEqual);
  const [source, setSource] = useState<HistorySource>('direct');
  const [targetId, setTargetId] = useState<string | null>(initialTargetId ?? null);
  const [targetName, setTargetName] = useState<string>('');
  const [rangeDays, setRangeDays] = useState<number>(RANGES[0].days);
  const [keywordInput, setKeywordInput] = useState<string>('');
  const [keyword, setKeyword] = useState<string>('');
  const [chosenPage, setChosenPage] = useState<{ filter: string; page: number } | null>(null);
  const [answer, setAnswer] = useState<{ conversation: string; history: Types.HistoryPage } | null>(null);
  const contactListRef = useRef<HTMLDivElement>(null);
  const contactListHandle = useResizeHandle(contactListRef, 'width');
  const defaultFriendGroup = useMemo(() => getDefaultFriendGroup({ name: t('my-friends'), order: 0 }), [t]);
  const blacklistGroup = useMemo(() => getDefaultFriendGroup({ friendGroupId: 'blacklist', name: t('blacklist'), order: Number.MAX_SAFE_INTEGER }), [t]);
  const contacts = friends.filter((f) => f.properties.relationStatus === RelationStatus.Friend || f.properties.isBlocked);
  const sortedFriendGroups = [defaultFriendGroup, ...friendGroups].sort((a, b) => a.order - b.order);
  const targetFriend = friends.find((f) => f.userId === targetId) ?? null;
  const isInChannel = !!user.currentServerId && !!user.currentChannelId;
  const hasConversation = source === 'direct' ? !!targetId : isInChannel;

  // Another person or channel begins with an empty window, and any other choice with the first page.
  const conversation = source === 'direct' ? `direct-${targetId}` : `channel-${user.currentChannelId}`;

  const filter = `${conversation} ${rangeDays} ${keyword}`;
  const page = chosenPage?.filter === filter ? chosenPage.page : 1;
  const history = answer?.conversation === conversation ? answer.history : null;
  const isEmpty = !hasConversation || history?.messages.length === 0;
  const totalPages = history ? Math.max(1, Math.ceil(history.total / history.pageSize)) : 1;

  const getTitle = () => {
    if (source === 'direct') {
      if (!targetId) return '';
      return t('chat-history-with', { 0: targetFriend?.properties.note || targetFriend?.name || targetName });
    }

    return t('chat-history-channel', { 0: getChannelDisplayName(currentChannel, t) });
  };

  const title = getTitle();

  // Messages arrive oldest first within a page; a date heading starts each day.
  const messageDays = useMemo(() => {
    const days: { date: string; messages: Types.HistoryMessage[] }[] = [];

    for (const message of history?.messages ?? []) {
      const date = getFormatDate(message.sentAt, 'd');
      if (days.at(-1)?.date !== date) days.push({ date, messages: [] });
      days[days.length - 1].messages.push(message);
    }

    return days;
  }, [history]);

  const handleSourceChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setSource(e.target.value as HistorySource);
  };

  const handleRangeChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setRangeDays(Number(e.target.value));
  };

  const handleKeywordInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setKeywordInput(e.target.value);
  };

  const handleSearch = () => {
    setKeyword(keywordInput.trim());
  };

  const handleKeywordKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.nativeEvent.isComposing) handleSearch();
  };

  const handlePageChange = (page: number) => {
    setChosenPage({ filter, page });
  };

  const handleContactSelect = (userId: string) => {
    setSource('direct');
    setTargetId(userId);
  };

  useEffect(() => {
    if (!targetId || friends.some((f) => f.userId === targetId)) return;

    // A conversation with someone who is not a friend still needs their name for the title.
    let isCancelled = false;

    ipc.api.fetchUser({ userId: targetId }).then((result) => {
      if (isCancelled) return;

      if (result.ok) setTargetName(result.data?.name ?? '');
      else new Logger('CHAT_HISTORY').warn(`Failed to fetch User(${targetId}): ${result.error.message}`);
    });

    return () => {
      isCancelled = true;
    };
  }, [targetId, friends]);

  useEffect(() => {
    const query = { page, sinceMs: Date.now() - rangeDays * DAY_MILLISECONDS, keyword };
    const { currentServerId: serverId, currentChannelId: channelId } = user;
    let request: Promise<ApiResult<Types.HistoryPage | null>> | null = null;

    if (source === 'direct') {
      if (targetId) request = ipc.api.fetchDirectMessages({ targetId, ...query });
    } else if (serverId && channelId) {
      request = ipc.api.fetchChannelMessages({ serverId, channelId, ...query });
    }

    let isCancelled = false;

    request?.then((result) => {
      if (isCancelled) return;
      setAnswer(result.ok && result.data ? { conversation, history: result.data } : null);
      if (!result.ok) showFailure(result.error);
    });

    return () => {
      isCancelled = true;
    };
  }, [source, targetId, user, conversation, rangeDays, keyword, page]);

  return (
    <div className="popup-wrapper">
      <div className="flex flex-1 flex-col min-h-0 pb-[2px] [border-image:url('/dialog_body_bg2.png')_5_fill/5px]">
        <div className="flex shrink-0 gap-[10px] h-[41px] pt-[10px] px-[5px] border-b border-history-line">
          <div className="select-box w-[130px]">
            <select className="select h-[24px]" value={source} onChange={handleSourceChange}>
              <option value="direct">{t('chat-history-current-contact')}</option>
              <option value="channel">{t('chat-history-server-messages')}</option>
            </select>
          </div>
          <div className="select-box w-[130px]">
            <select className="select h-[24px]" value={rangeDays} onChange={handleRangeChange}>
              {RANGES.map((range) => (
                <option key={range.days} value={range.days}>
                  {t(range.labelKey)}
                </option>
              ))}
            </select>
          </div>
          <label htmlFor="chat-history-keyword" className="pr-[6px] ml-[20px] leading-[25px] whitespace-nowrap">
            {t('chat-history-keyword')}
          </label>
          <div className="field flex shrink-0 gap-[4px] items-center w-[160px] h-[24px] pl-[4px]">
            <input
              id="chat-history-keyword"
              type="text"
              className="flex-1 min-w-0 bg-transparent border-none"
              value={keywordInput}
              maxLength={HISTORY_KEYWORD_MAX_LENGTH}
              onChange={handleKeywordInputChange}
              onKeyDown={handleKeywordKeyDown}
            />
            <button
              type="button"
              className="group flex shrink-0 items-center justify-center w-[24px] h-[22px] bg-transparent cursor-pointer before:w-[16px] before:h-[16px] before:content-[''] before:bg-[url('/icon_search.png')] before:bg-position-[0_0] hover:before:bg-position-[-16px_0]"
              onClick={handleSearch}
            />
          </div>
        </div>
        <div className="flex flex-1 min-h-0">
          <div ref={contactListRef} className="shrink-0 w-[252px] min-w-[200px] max-w-[400px] pt-[5px] overflow-y-auto bg-popup-page border-r border-history-line">
            {[...sortedFriendGroups, blacklistGroup].map((friendGroup) => (
              <ContactGroup
                key={friendGroup.friendGroupId}
                friendGroup={friendGroup}
                contacts={contacts}
                isBlacklist={friendGroup === blacklistGroup}
                selectedUserId={source === 'direct' ? targetId : null}
                onSelect={handleContactSelect}
              />
            ))}
          </div>
          {/* Lies on the border of the list. */}
          <div className="resize-handle min-w-px -ml-px" {...contactListHandle} />
          <div className="flex flex-1 flex-col min-w-0">
            <div className="flex shrink-0 gap-[10px] items-start justify-between h-[29px] pt-[3px] px-[10px] bg-history-title border-b border-history-content-line">
              <div className="truncate leading-[22px]">{title}</div>
              {/* Deleting a shared conversation for one side is not designed yet. */}
              <button type="button" className="button shrink-0 gap-[5px] min-w-0 h-[22px] px-[3px] before:w-[16px] before:h-[16px] before:content-[''] before:bg-[url('/Delete_ico.png')]" disabled>
                {t('chat-history-delete')}
              </button>
            </div>
            <div className="flex-1 min-h-0 px-[10px] pb-[10px] overflow-x-hidden overflow-y-scroll bg-popup-page">
              {isEmpty && <div className="p-[13px] text-text-color-quinary text-center">{t('chat-history-empty')}</div>}
              {messageDays.map((day) => (
                <React.Fragment key={day.date}>
                  <div className="flex items-end h-[39px] pb-[3px] pl-[7px] mb-[3px] font-bold leading-[20px] text-text-popup-name border-b border-history-line">
                    {t('chat-history-date', { 0: day.date.replaceAll('-', '/') })}
                  </div>
                  <div className="flex flex-col gap-[5px]">
                    {day.messages.map((message) => (
                      <HistoryMessageItem key={message.messageId} message={message} />
                    ))}
                  </div>
                </React.Fragment>
              ))}
            </div>
            <div className="flex shrink-0 gap-[5px] items-start h-[33px] pt-[8px] px-[5px] bg-popup-box-title border-t border-history-content-line">
              <div className="leading-[20px]">{`${page}/${totalPages}`}</div>
              <div className="flex flex-1 justify-center min-w-0">
                <PageButtons page={page} totalPages={totalPages} onPageChange={handlePageChange} />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});

ChatHistoryPopup.displayName = 'ChatHistoryPopup';

export default ChatHistoryPopup;
