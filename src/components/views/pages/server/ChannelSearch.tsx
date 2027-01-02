import React, { Fragment, useDeferredValue, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';
import { Permission } from '@/types';

import { useEscapeKey } from '@/hooks/useEscapeKey';
import { useAppSelector } from '@/hooks/useStore';

import { getChannelDisplayName } from '@/utils/language';

import PopupHeader from '@/components/layout/popup-header';

export type SearchScope = 'everyone' | 'admins';

const TABS = ['current-channel', 'all-channel', 'channel-name'] as const;

interface ChannelSearchProps {
  scope: SearchScope;
  onScopeChange: (scope: SearchScope) => void;
  onMemberSelect: (member: Types.OnlineMember) => void;
  onChannelSelect: (channel: Types.MyChannel) => void;
  onClose: () => void;
}

const ChannelSearch: React.FC<ChannelSearchProps> = React.memo(({ scope, onScopeChange, onMemberSelect, onChannelSelect, onClose }) => {
  const { t } = useTranslation();
  const currentChannelId = useAppSelector((state) => state.currentChannel.data.channelId);
  const channels = useAppSelector((state) => state.channels.data);
  const onlineMembers = useAppSelector((state) => state.onlineMembers.data);
  const [selectedTab, setSelectedTab] = useState<(typeof TABS)[number]>('current-channel');
  const [query, setQuery] = useState<string>('');
  const isAdminsOnly = scope === 'admins';
  useEscapeKey(true, onClose);

  // The field stays ahead of a list with thousands of people.
  const deferredQuery = useDeferredValue(query);

  const results = useMemo(() => {
    const keyword = deferredQuery.trim().toLowerCase();
    const isMatch = (...texts: (string | null)[]) => texts.some((text) => text?.toLowerCase().includes(keyword));

    if (selectedTab === 'channel-name') {
      const sortedChannels = [...channels].sort((a, b) => a.order - b.order);

      return sortedChannels
        .filter((channel) => !channel.categoryId)
        .flatMap((channel) => [channel, ...sortedChannels.filter((other) => other.categoryId === channel.channelId)])
        .filter((channel) => isMatch(getChannelDisplayName(channel, t)))
        .map((channel) => (
          <div key={channel.channelId} className="channel-item channel-search-result" onClick={() => onChannelSelect(channel)}>
            <div className="truncate">{getChannelDisplayName(channel, t)}</div>
          </div>
        ));
    }

    return onlineMembers
      .filter((member) => selectedTab === 'all-channel' || member.currentChannelId === currentChannelId)
      .filter((member) => !isAdminsOnly || member.properties.effectivePermissionLevel >= Permission.ChannelMod)
      .filter((member) => isMatch(member.properties.nickname, member.name, member.displayId))
      .map((member) => (
        <div key={member.userId} className="channel-item channel-search-result" onClick={() => onMemberSelect(member)}>
          <div className={`permission-${member.gender} permission-lv-${member.properties.effectivePermissionLevel}`} />
          <div className="shrink-0 max-w-[60%] truncate">{member.properties.nickname || member.name}</div>
          <div className="ml-[6px] truncate text-text-color-quinary">{member.signature}</div>
        </div>
      ));
  }, [t, deferredQuery, selectedTab, isAdminsOnly, currentChannelId, channels, onlineMembers, onMemberSelect, onChannelSelect]);

  const handleQueryChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setQuery(e.target.value);
  };

  return (
    // The ID makes it a window that the user can move. On the desktop its title bar would move the whole App instead, and so would any part of it that lies on the one of the App.
    <div
      className="popup-frame floating fixed top-[calc(50%-158px)] left-[calc(50%-201px)] z-201 flex flex-col w-[402px] h-[316px] text-[12px] rounded-[3px] overflow-hidden [-webkit-app-region:no-drag] **:data-draggable:[-webkit-app-region:no-drag]"
      data-popup-id="channelSearch"
    >
      <PopupHeader title={t('search')} buttons={['close']} isFullscreen={false} onMinimize={onClose} onRestore={onClose} onClose={onClose} />
      <div className="popup-wrapper">
        <div className="flex shrink-0 gap-[5px] items-center h-[46px] pr-[9px] pl-[9px] bg-[url('/channel/SearchBkgrd.png')] bg-size-[100%_100%]">
          <div className="search-field h-[31px]">
            {isAdminsOnly && (
              <div className="shrink-0 min-w-[75px] h-[30px] pr-[8px] pl-[30px] -ml-[6px] leading-[30px] text-text-color-secondary [border-image:url('/channel/SearchMgrStateBkgrd.png')_0_2_0_28_fill_/_0_2px_0_28px]">
                {t('admins')}
              </div>
            )}
            <input
              name="channel-search"
              type="text"
              className="flex-1 min-w-0 h-full px-[4px] placeholder:text-text-color-quinary"
              placeholder={t('search-user-or-channel-placeholder')}
              value={query}
              onChange={handleQueryChange}
              autoFocus
            />
            <div className="shrink-0 w-[16px] h-[16px] bg-[url('/icon_search.png')]" />
          </div>
          <button
            type="button"
            className={`shrink-0 w-[38px] h-[34px] cursor-pointer bg-[url('/channel/searchMgr.png')] ${isAdminsOnly ? 'bg-position-[0_-34px]' : 'bg-position-[0_0] hover:bg-position-[-38px_0] active:bg-position-[-76px_0]'}`}
            aria-label={t('view-server-admins')}
            aria-pressed={isAdminsOnly}
            data-tooltip={t('view-server-admins')}
            onClick={() => onScopeChange(isAdminsOnly ? 'everyone' : 'admins')}
          />
        </div>
        <div className="flex shrink-0 gap-[10px] items-center justify-center h-[26px] bg-[url('/channel/SearchOptionBkgrd.png')] bg-size-[100%_100%]">
          {TABS.map((tab, index) => (
            <Fragment key={tab}>
              {index > 0 && <div className="w-px h-[20px] bg-[url('/channel/spliter.png')]" />}
              <button
                type="button"
                className={`flex items-center justify-center min-w-[80px] h-[22px] whitespace-nowrap bg-transparent cursor-pointer before:w-[18px] before:h-[18px] before:content-[''] before:bg-[url('/channel/searchChoice.png')] ${tab === selectedTab ? 'text-text-color-secondary before:bg-position-[0_-18px]' : 'text-text-toolbar before:bg-position-[0_0]'}`}
                onClick={() => setSelectedTab(tab)}
              >
                {t(tab)}
              </button>
            </Fragment>
          ))}
        </div>
        <div className="flex-1 min-h-0 py-[5px] overflow-y-auto bg-search-list">{results}</div>
      </div>
    </div>
  );
});

ChannelSearch.displayName = 'ChannelSearch';

export default ChannelSearch;
