import React, { useEffect, useMemo, useState } from 'react';
import { shallowEqual } from 'react-redux';
import { useTranslation } from 'react-i18next';
import Image from 'next/image';

import type * as Types from '@/types';
import { RelationStatus } from '@/types';

import * as ipc from '@/main/ipc';

import { openUserInfo } from '@/actions';

import { ALLOWED_MESSAGE_KEYS, DEFAULT_USER_AVATAR_URL } from '@/constants';

import { useAppSelector } from '@/hooks/useStore';

import MarkdownContent from '@/components/features/markdown-content';

import Logger from '@/utils/logger';
import { getDefaultFriendGroup } from '@/utils/default';
import { getFormatDate } from '@/utils/language';

type ChatHistoryPopupProps = Types.PopupProps<'chatHistory'>;
type HistorySource = 'direct' | 'channel';
type HistoryMessageGroup = { messageId: number; sentAt: number; sender: Types.HistoryMessage['sender']; contents: string[] };

interface ContactGroupProps {
  friendGroup: Types.MyFriendGroup;
  contacts: Types.MyFriend[];
  isBlacklist: boolean;
  selectedUserId: string | null;
  onSelect: (userId: string) => void;
}

interface HistoryMessageItemProps {
  group: HistoryMessageGroup;
}

const DAY_MILLISECONDS = 24 * 60 * 60 * 1000;

// Same grouping as the channel view in MessageContent.
const MESSAGE_GROUP_MILLISECONDS = 5 * 60 * 1000;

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
      <div className="flex gap-[2px] items-center h-[25px] p-[5px] cursor-pointer rounded-[3px] hover:bg-hover" onClick={handleTabClick}>
        <div className={`inline-block min-w-[14px] min-h-[14px] bg-[url('/channel/channelIcon.svg')] bg-no-repeat bg-auto ${isExpanded ? 'bg-position-[-14px_0]' : 'bg-position-[0_0]'}`} />
        <div className="truncate">{friendGroup.name}</div>
        <div>{`(${groupContacts.length})`}</div>
      </div>
      <div className="ml-[20px]" style={isExpanded ? {} : { display: 'none' }}>
        {groupContacts.map((friend) => (
          <div
            key={friend.userId}
            className={`relative flex gap-[5px] items-center justify-start p-[5px] rounded-[3px] ${selectedUserId === friend.userId ? 'bg-selected' : 'hover:bg-hover'}`}
            onClick={() => onSelect(friend.userId)}
          >
            <div className="flex">
              <div className="absolute z-1 w-[30px] h-[30px] bg-[url('/win_border.svg')] bg-no-repeat bg-center bg-cover" />
              <Image
                className="relative min-w-[30px] min-h-[30px] object-cover bg-[url('/im/SecretaryLogo.svg')] bg-no-repeat bg-center bg-cover"
                src={friend.avatarUrl || DEFAULT_USER_AVATAR_URL}
                alt={friend.name}
                width={30}
                height={30}
                loading="lazy"
                draggable="false"
              />
            </div>
            <div className="overflow-hidden text-ellipsis whitespace-nowrap">{friend.properties.note || friend.name}</div>
          </div>
        ))}
      </div>
    </div>
  );
});

ContactGroup.displayName = 'ContactGroup';

const HistoryMessageItem: React.FC<HistoryMessageItemProps> = React.memo(({ group }) => {
  const { t } = useTranslation();

  // System messages store translation keys among their words, as the chat views show them.
  const contents = group.contents.map((content) =>
    content
      .split(' ')
      .map((word) => (ALLOWED_MESSAGE_KEYS.includes(word) ? t(word) : word))
      .join(' '),
  );

  const handleUsernameClick = () => {
    openUserInfo(group.sender.userId);
  };

  return (
    <div className="flex flex-col gap-[3px] items-start justify-start min-w-0 [&_.markdown-content_*]:wrap-anywhere">
      <div className="flex flex-row gap-[3px] items-center overflow-hidden">
        <div className="overflow-hidden text-ellipsis whitespace-nowrap cursor-pointer select-text hover:underline text-text-username" onClick={handleUsernameClick}>
          {group.sender.properties.nickname || group.sender.name}
        </div>
        <div className="min-w-fit ml-[5px] text-text-color-quinary select-text">{getFormatDate(group.sentAt, 'all')}</div>
      </div>
      {contents.map((content, index) => (
        <MarkdownContent key={index} markdownText={content} />
      ))}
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
  const [page, setPage] = useState<number>(1);
  const [history, setHistory] = useState<Types.HistoryPage | null>(null);
  const defaultFriendGroup = useMemo(() => getDefaultFriendGroup({ name: t('my-friends'), order: 0 }), [t]);
  const blacklistGroup = useMemo(() => getDefaultFriendGroup({ friendGroupId: 'blacklist', name: t('blacklist'), order: Number.MAX_SAFE_INTEGER }), [t]);
  const contacts = friends.filter((f) => f.properties.relationStatus === RelationStatus.Friend || f.properties.isBlocked);
  const sortedFriendGroups = [defaultFriendGroup, ...friendGroups].sort((a, b) => a.order - b.order);
  const targetFriend = friends.find((f) => f.userId === targetId) ?? null;
  const totalPages = history ? Math.max(1, Math.ceil(history.total / history.pageSize)) : 1;

  const getTitle = () => {
    if (source === 'direct') {
      if (!targetId) return '';
      return t('chat-history-with', { 0: targetFriend?.properties.note || targetFriend?.name || targetName });
    }

    const channelLabel = currentChannel.isLobby ? t(currentChannel.name) : currentChannel.name;
    return t('chat-history-channel', { 0: channelLabel });
  };

  const title = getTitle();

  // Messages arrive oldest first within a page; a date heading starts each day.
  const messageDays = useMemo(() => {
    const days: { date: string; groups: HistoryMessageGroup[] }[] = [];

    for (const message of history?.messages ?? []) {
      const date = getFormatDate(message.sentAt, 'd');
      if (days.at(-1)?.date !== date) days.push({ date, groups: [] });
      const groups = days[days.length - 1].groups;
      const lastGroup = groups.at(-1);
      const canGroupWithPrevious = Boolean(lastGroup && lastGroup.sender.userId === message.sender.userId && message.sentAt - lastGroup.sentAt <= MESSAGE_GROUP_MILLISECONDS);

      if (canGroupWithPrevious && lastGroup) {
        lastGroup.contents.push(message.content);
      } else {
        groups.push({ messageId: message.messageId, sentAt: message.sentAt, sender: message.sender, contents: [message.content] });
      }
    }

    return days;
  }, [history]);

  const changePage = (nextPage: number) => {
    setPage(Math.min(totalPages, Math.max(1, nextPage)));
  };

  const handleSourceChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setSource(e.target.value as HistorySource);
    setPage(1);
  };

  const handleRangeChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setRangeDays(Number(e.target.value));
    setPage(1);
  };

  const handleKeywordInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setKeywordInput(e.target.value);
  };

  const handleSearch = () => {
    setKeyword(keywordInput.trim());
    setPage(1);
  };

  const handleKeywordKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') handleSearch();
  };

  const handleContactSelect = (userId: string) => {
    setSource('direct');
    setTargetId(userId);
    setPage(1);
  };

  useEffect(() => {
    if (!targetId || friends.some((f) => f.userId === targetId)) return;

    // A conversation with someone who is not a friend still needs their name for the title.
    let isCancelled = false;

    ipc.api
      .fetchUser({ userId: targetId })
      .then((target) => {
        if (!isCancelled) setTargetName(target?.name ?? '');
      })
      .catch((e: unknown) => {
        if (!isCancelled) {
          new Logger('CHAT_HISTORY').warn(`Failed to fetch User(${targetId}): ${e instanceof Error ? e.message : String(e)}`);
        }
      });

    return () => {
      isCancelled = true;
    };
  }, [targetId, friends]);

  useEffect(() => {
    const filter = { page, sinceMs: Date.now() - rangeDays * DAY_MILLISECONDS, keyword };
    const currentServerId = user.currentServerId;
    const currentChannelId = user.currentChannelId;
    const isInChannel = !!currentServerId && !!currentChannelId;
    let request: Promise<Types.HistoryPage | null> | null = null;

    if (source === 'direct') {
      if (targetId) request = ipc.api.fetchDirectMessages({ targetId, ...filter });
    } else if (isInChannel) {
      request = ipc.api.fetchChannelMessages({ serverId: currentServerId, channelId: currentChannelId, ...filter });
    }

    if (!request) {
      setHistory(null);
      return;
    }

    let isCancelled = false;

    request
      .then((result) => {
        if (!isCancelled) setHistory(result);
      })
      .catch((e: unknown) => {
        if (!isCancelled) {
          new Logger('CHAT_HISTORY').error(`Failed to fetch chat history: ${e instanceof Error ? e.message : String(e)}`);
          setHistory(null);
        }
      });

    return () => {
      isCancelled = true;
    };
  }, [source, targetId, user.currentServerId, user.currentChannelId, rangeDays, keyword, page]);

  return (
    <div className="popup-wrapper">
      <div className="popup-body">
        <div className="popup-content col">
          <div className="flex gap-[13px] place-items-center w-full h-[50px] py-[10px] row">
            <div className="flex flex-row gap-[13px]">
              <div className="select-box max-w-[100px] min-w-0">
                <select className="select" value={source} onChange={handleSourceChange}>
                  <option value="direct">{t('chat-history-current-contact')}</option>
                  <option value="channel">{t('chat-history-server-messages')}</option>
                </select>
              </div>
              <div className="select-box max-w-[100px] min-w-0">
                <select className="select" value={rangeDays} onChange={handleRangeChange}>
                  {RANGES.map((range) => (
                    <option key={range.days} value={range.days}>
                      {t(range.labelKey)}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex flex-row gap-[5px] place-items-center">
              <span className="flex items-center h-[25px] whitespace-nowrap">{t('chat-history-keyword')}</span>
              <div className="group relative input-box col">
                <input type="text" className="pr-[26px]" value={keywordInput} onChange={handleKeywordInputChange} onKeyDown={handleKeywordKeyDown} />
                <div
                  className="absolute right-[5px] top-1/2 -translate-y-1/2 w-[17px] h-[17px] cursor-pointer bg-[url('/channel/channel_search.svg')] bg-cover bg-position-[0_0] group-hover:bg-position-[-17px_0]"
                  onClick={handleSearch}
                />
              </div>
            </div>
          </div>
          <div className="flex flex-1 w-full min-h-0 bg-background border border-border">
            <div className="flex-[unset] w-[250px] h-full overflow-auto border-r border-border">
              <div className="flex flex-col p-[10px]">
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
            </div>
            <div className="flex flex-col w-full h-full">
              <div className="flex items-center justify-between w-full h-[33px] bg-background-secondary border-b border-border">
                <div className="ml-[10px]">{title}</div>
                {/* Deleting a shared conversation for one side is not designed yet. */}
                <div className="flex items-center justify-between w-[80px] h-[22px] p-[2px] mr-[7px] cursor-not-allowed opacity-50 border border-border-secondary hover:bg-hover" title={t('soon')}>
                  <div className="w-[16px] h-[16px] bg-[url('/Delete_ico.svg')] bg-auto" />
                  <div>{t('chat-history-delete')}</div>
                </div>
              </div>
              <div className="flex flex-1 flex-col items-center pt-[9px] overflow-y-auto">
                {messageDays.length === 0 && <div className="p-[13px] text-text-color-quinary">{t('chat-history-empty')}</div>}
                {messageDays.map((day) => (
                  <React.Fragment key={day.date}>
                    <div className="flex gap-[10px] items-center w-[95%] h-[40px] text-text-color-quinary before:flex-1 before:border-t before:border-border after:flex-1 after:border-t after:border-border">
                      {day.date}
                    </div>
                    <div className="flex flex-col gap-[5px] w-[95%] py-[10px]">
                      {day.groups.map((group) => (
                        <HistoryMessageItem key={group.messageId} group={group} />
                      ))}
                    </div>
                  </React.Fragment>
                ))}
              </div>
              <div className="flex shrink-0 gap-[5px] items-center justify-center h-[40px] py-[5px] px-[10px] bg-background-secondary border-t border-border">
                <button
                  className={`w-[11px] h-[11px] p-0 m-[7px] cursor-pointer [background-color:unset] bg-[url('/btn_turn_page.svg')] bg-no-repeat bg-auto border-none ${page === 1 ? 'bg-position-[-44px_0]' : 'bg-position-[0_0]'}`}
                  onClick={() => changePage(1)}
                  disabled={page === 1}
                />
                <button
                  className={`w-[11px] h-[11px] p-0 m-[7px] cursor-pointer [background-color:unset] bg-[url('/btn_turn_page.svg')] bg-no-repeat bg-auto border-none ${page === 1 ? 'bg-position-[-55px_0]' : 'bg-position-[-11px_0]'}`}
                  onClick={() => changePage(page - 1)}
                  disabled={page === 1}
                />
                <div className="w-[60px] input-box">
                  <input type="text" className="text-center" value={`${page}/${totalPages}`} readOnly />
                </div>
                <button
                  className={`w-[11px] h-[11px] p-0 m-[7px] cursor-pointer [background-color:unset] bg-[url('/btn_turn_page.svg')] bg-no-repeat bg-auto border-none ${page === totalPages ? 'bg-position-[-66px_0]' : 'bg-position-[-22px_0]'}`}
                  onClick={() => changePage(page + 1)}
                  disabled={page === totalPages}
                />
                <button
                  className={`w-[11px] h-[11px] p-0 m-[7px] cursor-pointer [background-color:unset] bg-[url('/btn_turn_page.svg')] bg-no-repeat bg-auto border-none ${page === totalPages ? 'bg-position-[-77px_0]' : 'bg-position-[-33px_0]'}`}
                  onClick={() => changePage(totalPages)}
                  disabled={page === totalPages}
                />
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
