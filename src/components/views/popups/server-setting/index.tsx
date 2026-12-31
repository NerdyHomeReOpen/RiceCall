import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { shallowEqual } from 'react-redux';
import { useTranslation } from 'react-i18next';

import type { ApiFailure } from '@/shared/http';

import type * as Types from '@/types';
import { Permission } from '@/types';

import * as ipc from '@/main/ipc';

import { editServer } from '@/actions';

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
import MemberApplicationPage from './MemberApplicationPage';
import MemberManagementPage from './MemberManagementPage';
import ServerInfoPage from './ServerInfoPage';

type Page = 'info' | 'announcement' | 'member-management' | 'access-permission' | 'member-application' | 'blacklist';
type ServerSettingPopupProps = Types.PopupProps<'serverSetting'>;

const ServerSettingPopup: React.FC<ServerSettingPopupProps> = React.memo(({ id, server: serverData }) => {
  const { t } = useTranslation();
  const submitAndClose = usePopupSubmit(id);

  const user = useAppSelector(
    (state) => ({
      userId: state.user.data.userId,
      globalPermissionLevel: state.user.data.globalPermissionLevel,
    }),
    shallowEqual,
  );

  const [server, setServer] = useState<Types.Server>(serverData);
  const [activePage, setActivePage] = useState<Page>('info');
  const [isUploadingAvatar, setIsUploadingAvatar] = useState<boolean>(false);
  const hasShownFailureRef = useRef<boolean>(false);
  const { serverId } = serverData;
  const permissionLevel = Math.max(user.globalPermissionLevel, serverData.properties.serverPermissionLevel);
  const isReadOnly = permissionLevel < Permission.ServerAdmin;
  const canSubmit = server.name.trim().length > 0 && !isUploadingAvatar;
  const readServerMembers = useCallback(() => ipc.api.fetchServerMembers({ serverId }), [serverId]);
  const readMemberApplications = useCallback(() => ipc.api.fetchMemberApplications({ serverId }), [serverId]);

  // Both lists usually fail for the same reason.
  const handleListFailure = useCallback((failure: ApiFailure) => {
    if (hasShownFailureRef.current) return;
    hasShownFailureRef.current = true;
    showFailure(failure);
  }, []);

  const { items: serverMembers, update: updateServerMembers } = useLoadedList({ isNeeded: permissionLevel >= Permission.Member, read: readServerMembers, onFailure: handleListFailure });

  // Main Service shows a server's member applications to its admins only.
  const { items: memberApplications, update: updateMemberApplications } = useLoadedList({
    isNeeded: permissionLevel >= Permission.ServerAdmin,
    read: readMemberApplications,
    onFailure: handleListFailure,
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

    if (permissionLevel >= Permission.Member) tabs.push({ page: 'member-management', title: t('member-management') });

    if (permissionLevel >= Permission.ServerAdmin) {
      tabs.push(
        { page: 'access-permission', title: t('access-permission') },
        { page: 'member-application', title: getCountedTitle(t('member-application-management'), memberApplications) },
        { page: 'blacklist', title: getCountedTitle(t('blacklist-management'), blockedMembers) },
      );
    }

    return tabs;
  };

  const tabs = getTabs();

  const handleServerChange = (update: Partial<Types.Server>) => {
    setServer((prev) => ({ ...prev, ...update }));
  };

  const handleAnnouncementChange = (announcement: string) => {
    handleServerChange({ announcement });
  };

  const handleSaveButtonClick = () => {
    if (!canSubmit || !checkAnnouncementSize(server.announcement)) return;
    submitAndClose(() => editServer(server.serverId, objectDiff(server, serverData)));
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
          server={server}
          isReadOnly={isReadOnly}
          isUploading={isUploadingAvatar}
          onUploadingChange={setIsUploadingAvatar}
          onServerChange={handleServerChange}
        />
        <AnnouncementSettingPage
          isVisible={activePage === 'announcement'}
          announcement={server.announcement}
          isReadOnly={isReadOnly}
          targetServerId={server.serverId}
          onAnnouncementChange={handleAnnouncementChange}
        />
        <MemberManagementPage isVisible={activePage === 'member-management'} user={user} server={server} members={members} permissionLevel={permissionLevel} />
        <AccessPermissionPage isVisible={activePage === 'access-permission'} server={server} isReadOnly={isReadOnly} onServerChange={handleServerChange} />
        <MemberApplicationPage isVisible={activePage === 'member-application'} user={user} server={server} applications={memberApplications} permissionLevel={permissionLevel} />
        <BlacklistPage isVisible={activePage === 'blacklist'} server={server} members={blockedMembers} permissionLevel={permissionLevel} />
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
