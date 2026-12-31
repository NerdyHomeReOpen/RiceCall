import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { shallowEqual } from 'react-redux';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';
import { Permission } from '@/types';

import * as ipc from '@/main/ipc';

import { editChannel } from '@/actions';

import { useLoadedChannel, useLoadedServer } from '@/hooks/useLoaded';
import { useLoadedList } from '@/hooks/useLoadedList';
import { usePopupSubmit } from '@/hooks/usePopupSubmit';
import { useAppSelector } from '@/hooks/useStore';
import { useWindowName } from '@/hooks/useWindowName';

import AnnouncementSettingPage from '@/components/features/announcement-setting-page';

import { checkAnnouncementSize } from '@/utils/announcement-size';
import { applyEntityUpdate } from '@/utils/entity-update';
import { getChannelDisplayName, getCountedTitle } from '@/utils/language';
import { objectDiff } from '@/utils';

import AccessPermissionPage from './AccessPermissionPage';
import BlacklistPage from './BlacklistPage';
import ChannelInfoPage from './ChannelInfoPage';
import ModeratorManagementPage from './ModeratorManagementPage';
import SpeakingPermissionPage from './SpeakingPermissionPage';
import TextPermissionPage from './TextPermissionPage';

type Page = 'info' | 'announcement' | 'access-permission' | 'speaking-permission' | 'text-permission' | 'moderator-management' | 'blacklist';
type ChannelSettingPopupProps = Types.PopupProps<'channelSetting'>;

const ChannelSettingPopup: React.FC<ChannelSettingPopupProps> = React.memo(({ id, userId, serverId, channelId }) => {
  const { t } = useTranslation();
  const server = useLoadedServer(userId, serverId);
  const savedChannel = useLoadedChannel(userId, serverId, channelId);
  const isReady = !!server && !!savedChannel;
  const submitAndClose = usePopupSubmit(id, isReady);

  const user = useAppSelector(
    (state) => ({
      userId: state.user.data.userId,
      globalPermissionLevel: state.user.data.globalPermissionLevel,
    }),
    shallowEqual,
  );

  const [changes, setChanges] = useState<Partial<Types.MyChannel>>({});
  const channel = useMemo(() => (isReady ? { ...savedChannel, ...changes } : null), [isReady, savedChannel, changes]);
  const target = useMemo(() => ({ serverId }), [serverId]);
  const targetChannel = useMemo(() => ({ channelId, categoryId: savedChannel?.categoryId ?? null }), [channelId, savedChannel?.categoryId]);
  const [activePage, setActivePage] = useState<Page>('info');
  const [isVideoLinkValid, setIsVideoLinkValid] = useState<boolean>(true);

  // Until both are there, the window is the one of somebody who may only look at the channel.
  const permissionLevel = Math.max(user.globalPermissionLevel, server?.properties.serverPermissionLevel ?? Permission.Guest, savedChannel?.properties.channelPermissionLevel ?? Permission.Guest);

  const isReadOnly = permissionLevel < Permission.ChannelMod;
  const isLobby = server?.lobbyId === channelId;
  const isReceptionLobby = server?.receptionLobbyId === channelId;
  const canSubmit = !!channel && channel.name.trim().length > 0 && isVideoLinkValid;
  const readChannelMembers = useCallback(() => ipc.api.fetchChannelMembers({ serverId, channelId }), [serverId, channelId]);
  const { items: channelMembers, update: updateChannelMembers } = useLoadedList({ isNeeded: !isReadOnly, read: readChannelMembers });

  const moderators = useMemo(
    () => channelMembers && channelMembers.filter((m) => m.properties.channelPermissionLevel >= Permission.ChannelMod && m.properties.channelPermissionLevel < Permission.ServerAdmin),
    [channelMembers],
  );

  const blockedMembers = useMemo(() => channelMembers && channelMembers.filter((m) => m.properties.channelBlockedUntil === -1 || m.properties.channelBlockedUntil > Date.now()), [channelMembers]);

  const getTabs = (): { page: Page; title: string }[] => {
    const tabs: { page: Page; title: string }[] = [
      { page: 'info', title: t('channel-info') },
      { page: 'announcement', title: t('channel-announcement') },
    ];

    if (!isReadOnly) {
      tabs.push(
        { page: 'access-permission', title: t('access-permission') },
        { page: 'speaking-permission', title: t('speaking-permission') },
        { page: 'text-permission', title: t('text-permission') },
        { page: 'moderator-management', title: getCountedTitle(t('channel-management'), moderators) },
        { page: 'blacklist', title: getCountedTitle(t('blacklist-management'), blockedMembers) },
      );
    }

    return tabs;
  };

  const tabs = getTabs();
  useWindowName(savedChannel ? getChannelDisplayName(savedChannel, t) : undefined);

  const handleChannelChange = (update: Partial<Types.MyChannel>) => {
    setChanges((prev) => ({ ...prev, ...update }));
  };

  const handleAnnouncementChange = (announcement: string, isLinkValid: boolean) => {
    handleChannelChange({ announcement });
    setIsVideoLinkValid(isLinkValid);
  };

  const handleConfirmButtonClick = () => {
    if (!savedChannel || !canSubmit || !checkAnnouncementSize(channel.announcement)) return;

    // The password is null below ChannelMod, so compare it as text; the input shows it the same way.
    const update = objectDiff<Types.Channel & { password: string }>({ ...channel, password: channel.password ?? '' }, { ...savedChannel, password: savedChannel.password ?? '' });

    submitAndClose(() => editChannel(serverId, channelId, update));
  };

  const handleCloseButtonClick = () => {
    ipc.popup.close(id);
  };

  useEffect(() => {
    const unsubscribe = ipc.socket.on('channelMemberUpdate', (...args) => {
      updateChannelMembers((prev) =>
        args
          .filter((item) => item.channelId === channelId)
          .reduce((members, item) => members.map((member) => (member.userId === item.userId && member.properties.serverId === item.serverId ? applyEntityUpdate(member, item.update) : member)), prev),
      );
    });

    return () => unsubscribe();
  }, [channelId, updateChannelMembers]);

  useEffect(() => {
    const unsubscribe = ipc.socket.on('serverMemberUpdate', (...args) => {
      updateChannelMembers((prev) =>
        args.reduce(
          (members, item) => members.map((member) => (member.userId === item.userId && member.properties.serverId === item.serverId ? applyEntityUpdate(member, item.update) : member)),
          prev,
        ),
      );
    });

    return () => unsubscribe();
  }, [updateChannelMembers]);

  return (
    <div className="popup-wrapper">
      <div className="popup-body">
        <div className="setting-tabs">
          {tabs.map(({ page, title }) => (
            <div key={page} className={`setting-tab ${activePage === page ? 'selected' : ''}`} onClick={() => setActivePage(page)}>
              {title}
            </div>
          ))}
        </div>
        <ChannelInfoPage isVisible={activePage === 'info'} channel={channel} isLobby={isLobby} isReadOnly={isReadOnly} onChannelChange={handleChannelChange} />
        <AnnouncementSettingPage
          // The editor takes what it starts with, so it starts again once that is there.
          key={channel ? 'loaded' : 'empty'}
          isVisible={activePage === 'announcement'}
          announcement={channel?.announcement ?? ''}
          hasVideoField
          isReadOnly={isReadOnly || !channel}
          targetServerId={serverId}
          targetChannelId={channelId}
          onAnnouncementChange={handleAnnouncementChange}
        />
        <AccessPermissionPage
          isVisible={activePage === 'access-permission'}
          channel={channel}
          isLobby={isLobby}
          isReceptionLobby={isReceptionLobby}
          isReadOnly={isReadOnly}
          onChannelChange={handleChannelChange}
        />
        <SpeakingPermissionPage isVisible={activePage === 'speaking-permission'} channel={channel} isReadOnly={isReadOnly} onChannelChange={handleChannelChange} />
        <TextPermissionPage isVisible={activePage === 'text-permission'} channel={channel} isReadOnly={isReadOnly} onChannelChange={handleChannelChange} />
        <ModeratorManagementPage isVisible={activePage === 'moderator-management'} user={user} server={target} channel={targetChannel} moderators={moderators} permissionLevel={permissionLevel} />
        <BlacklistPage isVisible={activePage === 'blacklist'} server={target} channel={targetChannel} members={blockedMembers} permissionLevel={permissionLevel} />
      </div>
      <div className="popup-footer setting h-[41px] pb-px px-[30px]">
        {!isReadOnly && (
          <div className={`button ${!canSubmit ? 'disabled' : ''}`} onClick={handleConfirmButtonClick}>
            {t('save')}
          </div>
        )}
        <div className="button" onClick={handleCloseButtonClick}>
          {isReadOnly ? t('close') : t('cancel')}
        </div>
      </div>
    </div>
  );
});

ChannelSettingPopup.displayName = 'ChannelSettingPopup';

export default ChannelSettingPopup;
