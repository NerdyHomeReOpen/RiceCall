import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { shallowEqual } from 'react-redux';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';
import { Permission } from '@/types';

import * as ipc from '@/main/ipc';

import { editServer } from '@/actions';

import { useLoadedServer } from '@/hooks/useLoaded';
import { useLoadedList } from '@/hooks/useLoadedList';
import { usePopupSubmit } from '@/hooks/usePopupSubmit';
import { useAppSelector } from '@/hooks/useStore';
import { useWindowName } from '@/hooks/useWindowName';

import AnnouncementSettingPage from '@/components/features/announcement-setting-page';

import { checkAnnouncementSize } from '@/utils/announcement-size';
import { applyEntityUpdate } from '@/utils/entity-update';
import { getCountedTitle } from '@/utils/language';
import { objectDiff } from '@/utils';

import AccessPermissionPage from './AccessPermissionPage';
import BlacklistPage from './BlacklistPage';
import MemberApplicationPage from './MemberApplicationPage';
import MemberManagementPage from './MemberManagementPage';
import ServerInfoPage from './ServerInfoPage';

type Page = 'info' | 'announcement' | 'member-management' | 'access-permission' | 'member-application' | 'blacklist';
type ServerSettingPopupProps = Types.PopupProps<'serverSetting'>;

const ServerSettingPopup: React.FC<ServerSettingPopupProps> = React.memo(({ id, userId, serverId }) => {
  const { t } = useTranslation();
  const savedServer = useLoadedServer(userId, serverId);
  const submitAndClose = usePopupSubmit(id, !!savedServer);

  const user = useAppSelector(
    (state) => ({
      userId: state.user.data.userId,
      globalPermissionLevel: state.user.data.globalPermissionLevel,
    }),
    shallowEqual,
  );

  const [changes, setChanges] = useState<Partial<Types.Server>>({});
  const server = useMemo(() => savedServer && { ...savedServer, ...changes }, [savedServer, changes]);
  const target = useMemo(() => ({ serverId }), [serverId]);
  const [activePage, setActivePage] = useState<Page>('info');
  const [isUploadingAvatar, setIsUploadingAvatar] = useState<boolean>(false);

  // What the user may do in one of their own groups is known before the group is read. For any other group, the window begins as the one of somebody who may only look at it.
  const ownServer = useAppSelector((state) => state.servers.data.find((s) => s.serverId === serverId));

  const effectivePermissionLevel = Math.max(user.globalPermissionLevel, (savedServer ?? ownServer)?.properties.serverPermissionLevel ?? Permission.Guest);
  const isReadOnly = effectivePermissionLevel < Permission.ServerAdmin;
  const canSubmit = !!server && server.name.trim().length > 0 && !isUploadingAvatar;
  const readServerMembers = useCallback(() => ipc.api.fetchServerMembers({ serverId }), [serverId]);
  const readMemberApplications = useCallback(() => ipc.api.fetchMemberApplications({ serverId }), [serverId]);
  const { items: serverMembers, update: updateServerMembers } = useLoadedList({ isNeeded: effectivePermissionLevel >= Permission.Member, read: readServerMembers });

  // Main Service shows a server's member applications to its admins only.
  const { items: memberApplications, update: updateMemberApplications } = useLoadedList({
    isNeeded: effectivePermissionLevel >= Permission.ServerAdmin,
    read: readMemberApplications,
  });

  const members = useMemo(
    () => serverMembers && serverMembers.filter((m) => m.properties.serverPermissionLevel >= Permission.Member && m.properties.serverPermissionLevel <= Permission.ServerOwner),
    [serverMembers],
  );

  const blockedMembers = useMemo(() => serverMembers && serverMembers.filter((m) => m.properties.serverBlockedUntil === -1 || m.properties.serverBlockedUntil > Date.now()), [serverMembers]);

  const getTabs = (): { page: Page; title: string }[] => {
    const tabs: { page: Page; title: string }[] = [
      { page: 'info', title: t('server-info') },
      { page: 'announcement', title: t('announcement') },
    ];

    if (effectivePermissionLevel >= Permission.Member) tabs.push({ page: 'member-management', title: t('member-management') });

    if (effectivePermissionLevel >= Permission.ServerAdmin) {
      tabs.push(
        { page: 'access-permission', title: t('access-permission') },
        { page: 'member-application', title: getCountedTitle(t('member-application-management'), memberApplications) },
        { page: 'blacklist', title: getCountedTitle(t('blacklist-management'), blockedMembers) },
      );
    }

    return tabs;
  };

  const tabs = getTabs();
  useWindowName(savedServer?.name);

  const handleServerChange = (update: Partial<Types.Server>) => {
    setChanges((prev) => ({ ...prev, ...update }));
  };

  const handleAnnouncementChange = (announcement: string) => {
    handleServerChange({ announcement });
  };

  const handleSaveButtonClick = () => {
    if (!savedServer || !canSubmit || !checkAnnouncementSize(server.announcement)) return;
    submitAndClose(() => editServer(serverId, objectDiff<Types.Server>(server, savedServer)));
  };

  const handleCloseButtonClick = () => {
    ipc.popup.close(id);
  };

  useEffect(() => {
    const unsubscribe = ipc.socket.on('serverMemberUpdate', (...args) => {
      updateServerMembers((prev) =>
        args.reduce(
          (members, item) => members.map((member) => (member.userId === item.userId && member.properties.serverId === item.serverId ? applyEntityUpdate(member, item.update) : member)),
          prev,
        ),
      );
    });

    return () => unsubscribe();
  }, [updateServerMembers]);

  useEffect(() => {
    const unsubscribe = ipc.socket.on('serverMemberApplicationAdd', (...args: { data: Types.MemberApplication }[]) => {
      const add = new Set(args.map(({ data }) => `${data.sender.userId}#${data.serverId}`));
      updateMemberApplications((prev) => prev.filter((application) => !add.has(`${application.sender.userId}#${application.serverId}`)).concat(args.map((item) => item.data)));
    });

    return () => unsubscribe();
  }, [updateMemberApplications]);

  useEffect(() => {
    const unsubscribe = ipc.socket.on('serverMemberApplicationUpdate', (...args) => {
      updateMemberApplications((prev) =>
        args.reduce(
          (applications, item) =>
            applications.map((application) => (application.sender.userId === item.userId && application.serverId === item.serverId ? applyEntityUpdate(application, item.update) : application)),
          prev,
        ),
      );
    });

    return () => unsubscribe();
  }, [updateMemberApplications]);

  useEffect(() => {
    const unsubscribe = ipc.socket.on('serverMemberApplicationRemove', (...args: { userId: string; serverId: string }[]) => {
      const remove = new Set(args.map((item) => `${item.userId}#${item.serverId}`));
      updateMemberApplications((prev) => prev.filter((application) => !remove.has(`${application.sender.userId}#${application.serverId}`)));
    });

    return () => unsubscribe();
  }, [updateMemberApplications]);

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
        <ServerInfoPage
          isVisible={activePage === 'info'}
          serverId={serverId}
          server={server}
          isReadOnly={isReadOnly}
          isUploading={isUploadingAvatar}
          onUploadingChange={setIsUploadingAvatar}
          onServerChange={handleServerChange}
        />
        <AnnouncementSettingPage
          // The editor takes what it starts with, so it starts again once that is there.
          key={server ? 'loaded' : 'empty'}
          isVisible={activePage === 'announcement'}
          announcement={server?.announcement ?? ''}
          isReadOnly={isReadOnly || !server}
          targetServerId={serverId}
          onAnnouncementChange={handleAnnouncementChange}
        />
        <MemberManagementPage isVisible={activePage === 'member-management'} user={user} server={target} members={members} effectivePermissionLevel={effectivePermissionLevel} />
        <AccessPermissionPage isVisible={activePage === 'access-permission'} server={server} isReadOnly={isReadOnly} onServerChange={handleServerChange} />
        <MemberApplicationPage isVisible={activePage === 'member-application'} user={user} server={target} applications={memberApplications} effectivePermissionLevel={effectivePermissionLevel} />
        <BlacklistPage isVisible={activePage === 'blacklist'} server={target} members={blockedMembers} effectivePermissionLevel={effectivePermissionLevel} />
      </div>
      <div className="popup-footer setting h-[41px] pb-px px-[30px]">
        {!isReadOnly && (
          <div className={`button ${!canSubmit ? 'disabled' : ''}`} onClick={handleSaveButtonClick}>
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

ServerSettingPopup.displayName = 'ServerSettingPopup';

export default ServerSettingPopup;
