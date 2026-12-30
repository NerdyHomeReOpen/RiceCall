import React, { useMemo } from 'react';
import { shallowEqual } from 'react-redux';
import { useTranslation } from 'react-i18next';

import { openFriendVerification } from '@/actions';

import { useAppSelector } from '@/hooks/useStore';

import { getDefaultFriend } from '@/utils/default';

import FriendTab from './FriendTab';
import RecentTab from './RecentTab';

interface RecentListProps {
  query: string;
}

type Row = { key: string; names: string[]; lastAt: number; node: React.ReactNode };

const RecentList: React.FC<RecentListProps> = React.memo(({ query }) => {
  const { t } = useTranslation();
  const conversations = useAppSelector((state) => state.directMessageConversations.data, shallowEqual);
  const friends = useAppSelector((state) => state.friends.data, shallowEqual);
  const lastApplicationAt = useAppSelector((state) => Math.max(0, ...state.friendApplications.data.map(({ sentAt }) => sentAt)));
  const friendsById = useMemo(() => new Map(friends.map((friend) => [friend.userId, friend])), [friends]);

  // Kept apart from the friends, so that a change of one friend does not draw every stranger again.
  const strangersById = useMemo(() => new Map(conversations.map(({ target }) => [target.userId, getDefaultFriend(target)])), [conversations]);

  const people = conversations.flatMap<Row>(({ lastMessageAt, target: { userId } }) => {
    const friend = friendsById.get(userId) ?? strangersById.get(userId);
    if (!friend || friend.properties.isBlocked) return [];
    return [{ key: userId, names: [friend.name, friend.properties.note], lastAt: lastMessageAt, node: <FriendTab friend={friend} /> }];
  });

  const fixedRows = [
    { tabId: 'friend-verification', name: t('friend-verification'), iconUrl: '/im/FriendverifyDefault.png', lastAt: lastApplicationAt, onOpen: openFriendVerification },
    { tabId: 'system-message', name: t('system-message'), iconUrl: '/im/SysmsgDefault.png', lastAt: 0 },
    { tabId: 'stranger-greetings', name: t('stranger-greetings'), iconUrl: '/im/GreetDefault.png', lastAt: 0 },
  ].map<Row>(({ lastAt, ...tab }) => ({ key: tab.tabId, names: [tab.name], lastAt, node: <RecentTab {...tab} /> }));

  const rows = [...people, ...fixedRows].filter(({ names }) => names.some((name) => name?.toLowerCase().includes(query.toLowerCase()))).sort((a, b) => b.lastAt - a.lastAt);
  return rows.map(({ key, node }) => <React.Fragment key={key}>{node}</React.Fragment>);
});

RecentList.displayName = 'RecentList';

export default RecentList;
