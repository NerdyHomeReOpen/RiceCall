import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { shallowEqual } from 'react-redux';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';
import { Permission } from '@/types';

import * as ipc from '@/main/ipc';

import { editChannel } from '@/actions';

import { useLoadedList } from '@/hooks/useLoadedList';
import { usePopupSubmit } from '@/hooks/usePopupSubmit';
import { useAppSelector } from '@/hooks/useStore';

import AnnouncementSettingPage from '@/components/features/announcement-setting-page';

import { checkAnnouncementSize } from '@/utils/announcement-size';
import { applyEntityUpdate } from '@/utils/entity-update';
import { getCountedTitle } from '@/utils/language';
import { showFailure } from '@/utils/show-failure';
import { objectDiff } from '@/utils';

import AccessPermissionPage from './AccessPermissionPage';
import BlacklistPage from './BlacklistPage';
import ChannelInfoPage from './ChannelInfoPage';
import ModeratorManagementPage from './ModeratorManagementPage';
import SpeakingPermissionPage from './SpeakingPermissionPage';
import TextPermissionPage from './TextPermissionPage';

type Page = 'info' | 'announcement' | 'access-permission' | 'speaking-permission' | 'text-permission' | 'moderator-management' | 'blacklist';
type ChannelSettingPopupProps = Types.PopupProps<'channelSetting'>;

const ChannelSettingPopup: React.FC<ChannelSettingPopupProps> = React.memo(({ id, server, channel: channelData }) => {
  const { t } = useTranslation();
  const submitAndClose = usePopupSubmit(id);

  const user = useAppSelector(
    (state) => ({
      userId: state.user.data.userId,
      globalPermissionLevel: state.user.data.globalPermissionLevel,
    }),
    shallowEqual,
  );

  const [channel, setChannel] = useState<Types.MyChannel>(channelData);
  const [activePage, setActivePage] = useState<Page>('info');
  const [isVideoLinkValid, setIsVideoLinkValid] = useState<boolean>(true);
  const permissionLevel = Math.max(user.globalPermissionLevel, server.properties.serverPermissionLevel, channelData.properties.channelPermissionLevel);
  const isReadOnly = permissionLevel < Permission.ChannelMod;
  const isLobby = server.lobbyId === channel.channelId;
  const isReceptionLobby = server.receptionLobbyId === channel.channelId;
  const canSubmit = channel.name.trim().length > 0 && isVideoLinkValid;
  const { serverId } = server;
  const { channelId } = channelData;
  const readChannelMembers = useCallback(() => ipc.api.fetchChannelMembers({ serverId, channelId }), [serverId, channelId]);
  const { items: channelMembers, update: updateChannelMembers } = useLoadedList({ isNeeded: !isReadOnly, read: readChannelMembers, onFailure: showFailure });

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

  const handleChannelChange = (update: Partial<Types.MyChannel>) => {
    setChannel((prev) => ({ ...prev, ...update }));
  };

  const handleAnnouncementChange = (announcement: string, isLinkValid: boolean) => {
    handleChannelChange({ announcement });
    setIsVideoLinkValid(isLinkValid);
  };

  const handleConfirmButtonClick = () => {
    if (!canSubmit || !checkAnnouncementSize(channel.announcement)) return;

    // The password is null below ChannelMod, so compare it as text; the input shows it the same way.
    const update = objectDiff<Types.Channel & { password: string }>({ ...channel, password: channel.password ?? '' }, { ...channelData, password: channelData.password ?? '' });

    submitAndClose(() => editChannel(server.serverId, channel.channelId, update));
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
          isVisible={activePage === 'announcement'}
          announcement={channel.announcement}
          hasVideoField
          isReadOnly={isReadOnly}
          targetServerId={server.serverId}
          targetChannelId={channel.channelId}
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
        <ModeratorManagementPage isVisible={activePage === 'moderator-management'} user={user} server={server} channel={channel} moderators={moderators} permissionLevel={permissionLevel} />
        <BlacklistPage isVisible={activePage === 'blacklist'} server={server} channel={channel} members={blockedMembers} permissionLevel={permissionLevel} />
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
