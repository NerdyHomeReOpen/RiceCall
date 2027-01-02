import React, { useState } from 'react';
import { shallowEqual } from 'react-redux';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';

import { useContextMenu } from '@/providers/ContextMenu';

import { useAppSelector } from '@/hooks/useStore';
import { useChannelEventContextMenu } from '@/hooks/context-menus/useChannelEventContextMenu';

import { getChannelDisplayName, getFormatDate } from '@/utils/language';

interface EventTabProps {
  event: Types.ChannelEvent;
  section: 'current' | 'all';
}

const EventTab: React.FC<EventTabProps> = React.memo(({ event, section }) => {
  const { t } = useTranslation();
  const { showContextMenu } = useContextMenu();

  const user = useAppSelector(
    (state) => ({
      userId: state.user.data.userId,
      globalPermissionLevel: state.user.data.globalPermissionLevel,
    }),
    shallowEqual,
  );

  const currentServer = useAppSelector(
    (state) => ({
      serverId: state.currentServer.data.serverId,
      properties: state.currentServer.data.properties,
    }),
    shallowEqual,
  );

  const currentChannel = useAppSelector(
    (state) => ({
      channelId: state.currentChannel.data.channelId,
      properties: state.currentChannel.data.properties,
    }),
    shallowEqual,
  );

  const channels = useAppSelector((state) => state.channels.data, shallowEqual);
  const effectivePermissionLevel = Math.max(user.globalPermissionLevel, currentServer.properties.serverPermissionLevel, currentChannel.properties.channelPermissionLevel);
  const onlineMember = useAppSelector((state) => state.onlineMembers.data.find(({ userId }) => userId === event.userId), shallowEqual);
  const { buildContextMenu } = useChannelEventContextMenu({ user, currentServer, event, onlineMember, effectivePermissionLevel });

  const getChannelName = (channelId: string | null) => {
    const channel = channels.find((c) => c.channelId === channelId);
    return channel ? getChannelDisplayName(channel, t) : '';
  };

  const isEntering = section === 'all' ? event.type !== 'leave' : event.type === 'join' || (event.type === 'move' && event.nextChannelId === currentChannel.channelId);

  const getActionText = () => {
    if (section === 'current') return t(isEntering ? 'join-current-channel' : 'leave-current-channel');
    if (event.type === 'join') return t('join-current-server');
    if (event.type === 'leave') return t('leave-current-server');
    return t('move-to-new-channel', { 0: getChannelName(event.previousChannelId), 1: getChannelName(event.nextChannelId) });
  };

  const actionText = getActionText();

  const handleContextMenu = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const { clientX: x, clientY: y } = e;
    showContextMenu(x, y, 'right-bottom', buildContextMenu());
  };

  return (
    <div className="event-row cursor-pointer hover:bg-hover" onContextMenu={handleContextMenu}>
      <div className="flex gap-[3px] items-center min-w-0">
        <div className={`permission-${event.gender} permission-lv-${event.properties.effectivePermissionLevel}`} />
        <div className="truncate">{event.properties.nickname || event.name}</div>
      </div>
      <div className={`truncate ${isEntering ? 'text-status-join' : 'text-status-leave'}`} data-tooltip={actionText}>
        {actionText}
      </div>
      <div className="text-text-color-quinary" data-tooltip={getFormatDate(event.occurredAt, 'all')}>
        {getFormatDate(event.occurredAt, 't')}
      </div>
    </div>
  );
});

EventTab.displayName = 'EventTab';

const ChannelEventPopup: React.FC = React.memo(() => {
  const { t } = useTranslation();
  const [selectTab, setSelectTab] = useState<'current' | 'all'>('current');
  const [query, setQuery] = useState<string>('');

  const currentChannel = useAppSelector(
    (state) => ({
      channelId: state.currentChannel.data.channelId,
      isLobby: state.currentChannel.data.isLobby,
      name: state.currentChannel.data.name,
    }),
    shallowEqual,
  );

  const channelEvents = useAppSelector((state) => state.channelEvents.data, shallowEqual);
  const isCurrentChannelTab = selectTab === 'current';
  const isAllChannelTab = selectTab === 'all';
  const filteredChannelEvents = channelEvents.filter((e) => e.name.toLowerCase().includes(query.toLowerCase()) || e.properties.nickname?.toLowerCase().includes(query.toLowerCase()));
  const sortedChannelEvents = filteredChannelEvents.sort((a, b) => b.occurredAt - a.occurredAt);

  const sortedCurrentChannelEvents = filteredChannelEvents
    .filter((e) => e.previousChannelId === currentChannel.channelId || e.nextChannelId === currentChannel.channelId)
    .sort((a, b) => b.occurredAt - a.occurredAt);

  const handleCurrentChannelTabClick = () => {
    setSelectTab('current');
  };

  const handleAllChannelTabClick = () => {
    setSelectTab('all');
  };

  const handleQueryChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setQuery(e.target.value);
  };

  return (
    <div className="popup-wrapper">
      <div className="flex shrink-0 items-end justify-center h-[43px] bg-[url('/channel/chnEventTop.png')] bg-size-[100%_100%]" role="tablist">
        <button type="button" className="event-tab" role="tab" aria-selected={isCurrentChannelTab} onClick={handleCurrentChannelTabClick}>
          {t('current-channel')}
        </button>
        <div className="w-px h-[20px] mb-[13px] bg-[url('/channel/spliter.png')]" />
        <button type="button" className="event-tab" role="tab" aria-selected={isAllChannelTab} onClick={handleAllChannelTabClick}>
          {t('all-channel')}
        </button>
      </div>
      <div className="popup-body">
        <div className="flex flex-1 flex-col min-w-0 bg-card-background" style={isCurrentChannelTab ? {} : { display: 'none' }}>
          <div className="flex shrink-0 gap-[5px] items-center h-[28px] px-[15px] text-text-color-quaternary border-b border-event-line">
            <div className="shrink-0 w-[16px] h-[16px] bg-[url('/mylocation.png')]" />
            <div className="truncate">{getChannelDisplayName(currentChannel, t)}</div>
          </div>
          <div className="event-list grid-cols-[minmax(120px,1fr)_minmax(101px,max-content)_auto]">
            {sortedCurrentChannelEvents.map((event, index) => (
              <EventTab key={index} event={event} section="current" />
            ))}
          </div>
        </div>
        <div className="event-list grid-cols-[165px_minmax(0,1fr)_auto]" style={isAllChannelTab ? {} : { display: 'none' }}>
          {sortedChannelEvents.map((event, index) => (
            <EventTab key={index} event={event} section="all" />
          ))}
        </div>
      </div>
      <div className="popup-footer h-[36px]">
        <div className="search-box">
          <div className="search-icon" />
          <div className="flex-1 min-w-0 h-full">
            {/* A long placeholder makes the box wider. */}
            <div className="h-0 px-[11px] overflow-hidden whitespace-nowrap invisible">{t('search-placeholder')}</div>
            <input name="search-query" type="text" className="search-input w-0! min-w-full" placeholder={t('search-placeholder')} value={query} onChange={handleQueryChange} />
          </div>
        </div>
      </div>
    </div>
  );
});

ChannelEventPopup.displayName = 'ChannelEventPopup';

export default ChannelEventPopup;
