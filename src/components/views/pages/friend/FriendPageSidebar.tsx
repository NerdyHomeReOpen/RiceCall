import React, { useMemo, useState } from 'react';
import { shallowEqual } from 'react-redux';
import { useTranslation } from 'react-i18next';

import { openCreateFriendGroup, openFriendVerification, openSearchUser } from '@/actions';

import { useAppSelector } from '@/hooks/useStore';

import { getDefaultFriendGroup } from '@/utils/default';

import FriendGroupTab from './FriendGroupTab';
import RecentTab from './RecentTab';

const FriendPageSidebar: React.FC = React.memo(() => {
  const { t } = useTranslation();
  const friends = useAppSelector((state) => state.friends.data, shallowEqual);
  const friendGroups = useAppSelector((state) => state.friendGroups.data, shallowEqual);
  const [query, setQuery] = useState<string>('');
  const [selectedTabId, setSelectedTabId] = useState<'friend' | 'recent'>('friend');
  const defaultFriendGroup = useMemo(() => getDefaultFriendGroup({ friendGroupId: 'default', name: t('my-friends'), order: -1 }), [t]);
  const strangerFriendGroup = useMemo(() => getDefaultFriendGroup({ friendGroupId: 'stranger', name: t('stranger'), order: 10000 }), [t]);
  const blacklistFriendGroup = useMemo(() => getDefaultFriendGroup({ friendGroupId: 'blacklist', name: t('blacklist'), order: 10001 }), [t]);
  const sortedFriendGroups = [defaultFriendGroup, ...friendGroups, strangerFriendGroup, blacklistFriendGroup].sort((a, b) => a.order - b.order);
  const filteredFriends = friends.filter((f) => f.name.toLowerCase().includes(query.toLowerCase()));

  const recentTabs = [
    { tabId: 'friend-verification', name: t('friend-verification'), iconUrl: '/im/FriendverifyDefault.png', onOpen: openFriendVerification },
    { tabId: 'system-message', name: t('system-message'), iconUrl: '/im/SysmsgDefault.png' },
    { tabId: 'stranger-greetings', name: t('stranger-greetings'), iconUrl: '/im/GreetDefault.png' },
  ].filter(({ name }) => name.toLowerCase().includes(query.toLowerCase()));

  const isFriendTab = selectedTabId === 'friend';
  const isRecentTab = selectedTabId === 'recent';

  const handleFriendTabClick = () => {
    setSelectedTabId('friend');
  };

  const handleRecentTabClick = () => {
    setSelectedTabId('recent');
  };

  const handleQueryChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setQuery(e.target.value);
  };

  const handleCreateFriendGroupButtonClick = () => {
    openCreateFriendGroup();
  };

  const handleAddFriendButtonClick = () => {
    openSearchUser();
  };

  return (
    <>
      <div className="flex gap-px w-full bg-friend-tabs">
        <div className={`friend-tab ${isFriendTab ? 'selected' : ''}`} onClick={handleFriendTabClick}>
          <div className={`w-[16px] h-[16px] ${isFriendTab ? 'bg-(image:--tinted-friend-list) bg-position-[-64px_0]' : "bg-[url('/im/friend_list_page.png')] bg-position-[0_0]"}`} />
        </div>
        <div className={`friend-tab ${isRecentTab ? 'selected' : ''}`} onClick={handleRecentTabClick}>
          <div className={`w-[16px] h-[16px] ${isRecentTab ? 'bg-(image:--tinted-recent-list) bg-position-[-64px_0]' : "bg-[url('/im/recently_list_page.png')] bg-position-[0_0]"}`} />
        </div>
      </div>
      <div className="mt-[2px] mb-[15px]">
        <div className="search-box w-full h-[31px] pl-[9px]">
          <div className="min-w-[16px] h-[16px] mr-[8px] bg-[url('/icon_widgetsearch.png')]" />
          <input
            name="query"
            type="text"
            className="flex-1 min-w-0 h-[24px] text-text-friend-search"
            placeholder={t('search-friend-placeholder')}
            data-tooltip={t('search-friend-placeholder')}
            value={query}
            onChange={handleQueryChange}
          />
          <div className="min-w-[29px] h-[30px] cursor-pointer bg-[url('/channel/search_pre.png')] bg-position-[0_0] hover:bg-position-[-29px_0] active:bg-position-[-58px_0]" />
          <div className="min-w-[29px] h-[30px] cursor-pointer bg-[url('/channel/search_next.png')] bg-position-[0_0] hover:bg-position-[-29px_0] active:bg-position-[-58px_0]" />
        </div>
      </div>
      <div className="flex flex-1 flex-col min-w-0 min-h-0 pl-[18px] overflow-y-auto [scrollbar-gutter:stable]" style={isFriendTab ? {} : { display: 'none' }}>
        <div className="flex-1">
          {sortedFriendGroups.map((friendGroup) => (
            <FriendGroupTab key={friendGroup.friendGroupId} friendGroup={friendGroup} friends={filteredFriends} />
          ))}
        </div>
      </div>
      <div className="flex-1 min-w-0 min-h-0 pl-[18px] overflow-y-auto [scrollbar-gutter:stable]" style={isRecentTab ? {} : { display: 'none' }} data-list="recent">
        {recentTabs.map((tab) => (
          <RecentTab key={tab.tabId} {...tab} />
        ))}
      </div>
      <div className="flex shrink-0 items-center justify-center min-h-[40px] bg-bottom-bar border-t border-t-bottom-bar-border">
        {/* The space between the buttons shrinks before their texts wrap. */}
        <div className="flex gap-[5px] items-center justify-between min-w-[min(230px,100%)] max-w-full">
          <div
            className="button shrink min-w-[min(100px,calc(50%-3px))] h-auto min-h-[25px] px-[4px] text-text-bottom-bar before:min-w-[16px] before:min-h-[16px] before:mr-[5px] before:content-[''] before:bg-(image:--tinted-add-group)"
            datatype="addGroup"
            onClick={handleCreateFriendGroupButtonClick}
          >
            {t('create-friend-group')}
          </div>
          <div
            className="button shrink min-w-[min(100px,calc(50%-3px))] h-auto min-h-[25px] px-[4px] text-text-bottom-bar before:min-w-[16px] before:min-h-[16px] before:mr-[5px] before:content-[''] before:bg-(image:--tinted-add-friend)"
            datatype="addFriend"
            onClick={handleAddFriendButtonClick}
          >
            {t('apply-friend')}
          </div>
        </div>
      </div>
    </>
  );
});

FriendPageSidebar.displayName = 'FriendPageSidebar';

export default FriendPageSidebar;
