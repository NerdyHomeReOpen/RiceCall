import React from 'react';
import { shallowEqual } from 'react-redux';
import { useTranslation } from 'react-i18next';

import { openFriendVerification } from '@/actions';

import { useAppSelector } from '@/hooks/useStore';

import FriendTab from './FriendTab';
import RecentTab from './RecentTab';

import { isSearchMatch } from '@/utils/search';

interface RecentListProps {
  query: string;
}

type Row = { key: string; names: string[]; lastAt: number; node: React.ReactNode };

const RecentList: React.FC<RecentListProps> = React.memo(({ query }) => {
  const { t } = useTranslation();
  const friends = useAppSelector((state) => state.friends.data, shallowEqual);
  const lastApplicationAt = useAppSelector((state) => Math.max(0, ...state.friendApplications.data.map(({ sentAt }) => sentAt)));

  // The friends hold everybody whom the user has written with, strangers too.
  const people = friends.flatMap<Row>((friend) => {
    const { note, isBlocked, lastMessageAt } = friend.properties;
    if (isBlocked || lastMessageAt === null) return [];
    return [{ key: friend.userId, names: [friend.name, note], lastAt: lastMessageAt, node: <FriendTab friend={friend} /> }];
  });

  const fixedRows = [
    { tabId: 'friend-verification', name: t('friend-verification'), iconUrl: '/im/FriendverifyDefault.png', lastAt: lastApplicationAt, onOpen: openFriendVerification },
    { tabId: 'system-message', name: t('system-message'), iconUrl: '/im/SysmsgDefault.png', lastAt: 0 },
    { tabId: 'stranger-greetings', name: t('stranger-greetings'), iconUrl: '/im/GreetDefault.png', lastAt: 0 },
  ].map<Row>(({ lastAt, ...tab }) => ({ key: tab.tabId, names: [tab.name], lastAt, node: <RecentTab {...tab} /> }));

  const rows = [...people, ...fixedRows].filter(({ names }) => isSearchMatch(names, query)).sort((a, b) => b.lastAt - a.lastAt);
  return rows.map(({ key, node }) => <React.Fragment key={key}>{node}</React.Fragment>);
});

RecentList.displayName = 'RecentList';

export default RecentList;
