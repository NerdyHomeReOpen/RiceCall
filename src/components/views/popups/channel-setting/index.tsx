import React, { useEffect, useMemo, useState } from 'react';
import { shallowEqual } from 'react-redux';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';
import { Permission } from '@/types';

import * as ipc from '@/main/ipc';

import { editChannel } from '@/actions';

import { usePopupSubmit } from '@/hooks/usePopupSubmit';
import { useAppSelector } from '@/hooks/useStore';

import AnnouncementSettingPage from '@/components/features/announcement-setting-page';

import { applyEntityUpdate } from '@/utils/entity-update';
import { objectDiff } from '@/utils';

import AccessPermissionPage from './AccessPermissionPage';
import BlacklistPage from './BlacklistPage';
import ChannelInfoPage from './ChannelInfoPage';
import ModeratorManagementPage from './ModeratorManagementPage';
import SpeakingPermissionPage from './SpeakingPermissionPage';
import TextPermissionPage from './TextPermissionPage';

type ChannelSettingPopupProps = Types.PopupProps<'channelSetting'>;
type ChannelMemberRow = Types.Member<Types.ServerMember & Types.ChannelMember>;

const ChannelSettingPopup: React.FC<ChannelSettingPopupProps> = React.memo(({ id, server, channel: channelData, channelMembers: channelMembersData }) => {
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
  const [channelMembers, setChannelMembers] = useState<ChannelMemberRow[]>(channelMembersData);
  const [activeTabIndex, setActiveTabIndex] = useState<number>(0);
  const permissionLevel = Math.max(user.globalPermissionLevel, server.properties.serverPermissionLevel, channelData.properties.channelPermissionLevel);
  const isReadOnly = permissionLevel < Permission.ChannelMod;
  const isLobby = server.lobbyId === channel.channelId;
  const isReceptionLobby = server.receptionLobbyId === channel.channelId;
  const canSubmit = channel.name.trim().length > 0;

  const moderators = useMemo(
    () => channelMembers.filter((m) => m.properties.channelPermissionLevel >= Permission.ChannelMod && m.properties.channelPermissionLevel < Permission.ServerAdmin),
    [channelMembers],
  );

  const blockedMembers = useMemo(() => channelMembers.filter((m) => m.properties.channelBlockedUntil === -1 || m.properties.channelBlockedUntil > Date.now()), [channelMembers]);

  const settingPages = useMemo(() => {
    if (permissionLevel >= Permission.ChannelMod) {
      return [
        t('channel-info'),
        t('channel-announcement'),
        t('access-permission'),
        t('speaking-permission'),
        t('text-permission'),
        `${t('channel-management')} (${moderators.length})`,
        `${t('blacklist-management')} (${blockedMembers.length})`,
      ];
    }

    if (isReadOnly) return [t('channel-info'), t('channel-announcement')];
    return [t('channel-info')];
  }, [isReadOnly, permissionLevel, t, moderators.length, blockedMembers.length]);

  const handleChannelChange = (update: Partial<Types.MyChannel>) => {
    setChannel((prev) => ({ ...prev, ...update }));
  };

  const handleAnnouncementChange = (announcement: string) => {
    handleChannelChange({ announcement });
  };

  const handleConfirmButtonClick = () => {
    // The password is null below ChannelMod, so compare it as text; the input shows it the same way.
    const update = objectDiff<Types.Channel & { password: string }>({ ...channel, password: channel.password ?? '' }, { ...channelData, password: channelData.password ?? '' });

    submitAndClose(() => editChannel(server.serverId, channel.channelId, update));
  };

  const handleCloseButtonClick = () => {
    ipc.popup.close(id);
  };

  useEffect(() => {
    const unsubscribe = ipc.socket.on('channelMemberUpdate', (...args) => {
      setChannelMembers((prev) =>
        args
          .filter((item) => item.channelId === channel.channelId)
          .reduce((members, item) => members.map((member) => (member.userId === item.userId && member.properties.serverId === item.serverId ? applyEntityUpdate(member, item.update) : member)), prev),
      );
    });

    return () => unsubscribe();
  }, [channel.channelId]);

  useEffect(() => {
    const unsubscribe = ipc.socket.on('serverMemberUpdate', (...args) => {
      setChannelMembers((prev) =>
        args.reduce(
          (members, item) => members.map((member) => (member.userId === item.userId && member.properties.serverId === item.serverId ? applyEntityUpdate(member, item.update) : member)),
          prev,
        ),
      );
    });

    return () => unsubscribe();
  }, []);

  return (
    <div className="popup-wrapper">
      <div className="popup-body">
        <div className="popup-sidebar">
          <div className="popup-sidebar-tabs">
            {settingPages.map((title, index) => (
              <div key={index} className={`popup-sidebar-tab ${activeTabIndex === index ? 'active' : ''}`} onClick={() => setActiveTabIndex(index)}>
                {title}
              </div>
            ))}
          </div>
        </div>
        <ChannelInfoPage isVisible={activeTabIndex === 0} channel={channel} isLobby={isLobby} isReadOnly={isReadOnly} onChannelChange={handleChannelChange} />
        <AnnouncementSettingPage
          isVisible={activeTabIndex === 1}
          announcement={channel.announcement}
          isReadOnly={isReadOnly}
          targetServerId={server.serverId}
          targetChannelId={channel.channelId}
          onAnnouncementChange={handleAnnouncementChange}
        />
        <AccessPermissionPage isVisible={activeTabIndex === 2} channel={channel} isLobby={isLobby} isReceptionLobby={isReceptionLobby} isReadOnly={isReadOnly} onChannelChange={handleChannelChange} />
        <SpeakingPermissionPage isVisible={activeTabIndex === 3} channel={channel} isReadOnly={isReadOnly} onChannelChange={handleChannelChange} />
        <TextPermissionPage isVisible={activeTabIndex === 4} channel={channel} isReadOnly={isReadOnly} onChannelChange={handleChannelChange} />
        <ModeratorManagementPage isVisible={activeTabIndex === 5} user={user} server={server} channel={channel} moderators={moderators} permissionLevel={permissionLevel} />
        <BlacklistPage isVisible={activeTabIndex === 6} server={server} channel={channel} members={blockedMembers} />
      </div>
      <div className="popup-footer" style={!isReadOnly ? {} : { display: 'none' }}>
        <div className={`button ${!canSubmit ? 'disabled' : ''}`} onClick={handleConfirmButtonClick}>
          {t('confirm')}
        </div>
        <div className="button" onClick={handleCloseButtonClick}>
          {t('cancel')}
        </div>
      </div>
      <div className="popup-footer" style={isReadOnly ? {} : { display: 'none' }}>
        <div className="button" onClick={handleCloseButtonClick}>
          {t('close')}
        </div>
      </div>
    </div>
  );
});

ChannelSettingPopup.displayName = 'ChannelSettingPopup';

export default ChannelSettingPopup;
