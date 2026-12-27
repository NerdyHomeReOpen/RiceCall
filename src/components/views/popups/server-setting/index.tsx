import React, { useEffect, useState, useMemo, useRef } from 'react';
import { shallowEqual } from 'react-redux';
import { useTranslation } from 'react-i18next';
import Image from 'next/image';

import type * as Types from '@/types';
import { Permission } from '@/types';

import * as ipc from '@/main/ipc';

import * as Store from '@/store';

import { openImageCropper, openAlertDialog, editServer, openMemberApplicationSetting, openUserInfo, approveMemberApplication, rejectMemberApplication } from '@/actions';

import { DEFAULT_SERVER_AVATAR_URL, MAX_FILE_SIZE, MEMBER_MANAGEMENT_TABLE_FIELDS, MEMBER_APPLICATION_MANAGEMENT_TABLE_FIELDS, BLOCK_MEMBER_MANAGEMENT_TABLE_FIELDS } from '@/constants';

import { SERVER_SLOGAN_MAX_LENGTH } from '@/shared/limits';

import { useContextMenu } from '@/providers/ContextMenu';

import { usePopupSubmit } from '@/hooks/usePopupSubmit';
import { useAppDispatch, useAppSelector } from '@/hooks/useStore';
import { useServerSettingMemberContextMenu } from '@/hooks/context-menus/useServerSettingMemberContextMenu';
import { useServerSettingBlockedMemberContextMenu } from '@/hooks/context-menus/useServerSettingBlockedMemberContextMenu';

import AnnouncementEditor from '@/components/features/announcement-editor';

import { getPermissionText } from '@/utils/language';
import { sorterBy, getNextSortDirection, getSortIndicator } from '@/utils/sorter';
import { applyEntityUpdate } from '@/utils/entity-update';
import { objectDiff } from '@/utils';
import { Env } from '@/utils/env';
import { showFailure } from '@/utils/show-failure';

type ServerSettingPopupProps = Types.PopupProps<'serverSetting'>;

// Column keys of MEMBER_MANAGEMENT_TABLE_FIELDS and BLOCK_MEMBER_MANAGEMENT_TABLE_FIELDS; the server member list carries server-level permission and block.
function getMemberSortValue(member: Types.Member, key: string): unknown {
  switch (key) {
    case 'permission':
      return member.properties.serverPermissionLevel;
    case 'contribution':
      return member.properties.contribution;
    case 'joinedAt':
      return member.properties.joinedAt;
    case 'blockedUntil':
      return member.properties.serverBlockedUntil;
    default:
      return member.name;
  }
}

// Column keys of MEMBER_APPLICATION_MANAGEMENT_TABLE_FIELDS.
function getApplicationSortValue(application: Types.MemberApplication, key: string): unknown {
  switch (key) {
    case 'description':
      return application.description;
    case 'sentAt':
      return application.sentAt;
    default:
      return application.sender.name;
  }
}

interface ServerSettingMemberRowProps {
  user: { userId: string };
  server: Pick<Types.Server, 'serverId'>;
  member: Types.Member;
  permissionLevel: Types.Permission;
  columnWidths: number[];
}

interface ServerSettingBlockedMemberRowProps {
  server: Pick<Types.Server, 'serverId'>;
  member: Types.Member;
  columnWidths: number[];
}

const ServerSettingMemberRow: React.FC<ServerSettingMemberRowProps> = React.memo(({ user, server, member, permissionLevel, columnWidths }) => {
  const { showContextMenu } = useContextMenu();
  const dispatch = useAppDispatch();
  const selectedItemId = useAppSelector((state) => state.ui.selectedItemId, shallowEqual);
  const isSelected = selectedItemId === `member-${member.userId}`;
  const { buildContextMenu } = useServerSettingMemberContextMenu({ user, server, member, permissionLevel });

  const handleClick = () => {
    if (isSelected) dispatch(Store.setSelectedItemId(null));
    else dispatch(Store.setSelectedItemId(`member-${member.userId}`));
  };

  const handleContextMenu = (e: React.MouseEvent<HTMLTableRowElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const { clientX: x, clientY: y } = e;
    showContextMenu(x, y, 'right-bottom', buildContextMenu());
  };

  return (
    <tr className={`${isSelected ? 'selected' : ''}`} onClick={handleClick} onContextMenu={handleContextMenu}>
      <td title={member.properties.nickname || member.name} style={{ width: `${columnWidths[0]}px` }}>
        <div className={`permission-${member.gender} permission-lv-${member.properties.serverPermissionLevel}`} />
        <div className={`name ${member.properties.nickname ? 'highlight' : ''}`}>{member.properties.nickname || member.name}</div>
      </td>
      <td style={{ width: `${columnWidths[1]}px` }}>{getPermissionText(member.properties.serverPermissionLevel)}</td>
      <td style={{ width: `${columnWidths[2]}px` }}>{member.properties.contribution}</td>
      <td style={{ width: `${columnWidths[3]}px` }}>{new Date(member.properties.joinedAt).toLocaleDateString()}</td>
    </tr>
  );
});

ServerSettingMemberRow.displayName = 'ServerSettingMemberRow';

const ServerSettingBlockedMemberRow: React.FC<ServerSettingBlockedMemberRowProps> = React.memo(({ server, member, columnWidths }) => {
  const { t } = useTranslation();
  const { showContextMenu } = useContextMenu();
  const dispatch = useAppDispatch();
  const selectedItemId = useAppSelector((state) => state.ui.selectedItemId, shallowEqual);
  const isSelected = selectedItemId === `blocked-${member.userId}`;
  const { buildContextMenu } = useServerSettingBlockedMemberContextMenu({ server, member });

  const handleClick = () => {
    if (isSelected) dispatch(Store.setSelectedItemId(null));
    else dispatch(Store.setSelectedItemId(`blocked-${member.userId}`));
  };

  const handleContextMenu = (e: React.MouseEvent<HTMLTableRowElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const { clientX: x, clientY: y } = e;
    showContextMenu(x, y, 'right-bottom', buildContextMenu());
  };

  return (
    <tr className={`${isSelected ? 'selected' : ''}`} onClick={handleClick} onContextMenu={handleContextMenu}>
      <td style={{ width: `${columnWidths[0]}px` }}>{member.properties.nickname || member.name}</td>
      <td style={{ width: `${columnWidths[1]}px` }}>
        {member.properties.serverBlockedUntil === -1 ? t('permanent') : `${t('until')} ${new Date(member.properties.serverBlockedUntil).toLocaleString()}`}
      </td>
    </tr>
  );
});

ServerSettingBlockedMemberRow.displayName = 'ServerSettingBlockedMemberRow';

const ServerSettingPopup: React.FC<ServerSettingPopupProps> = React.memo(({ id, server: serverData, serverMembers: serverMembersData, memberApplications: memberApplicationsData }) => {
  const { t } = useTranslation();
  const submitAndClose = usePopupSubmit(id);
  const { showContextMenu } = useContextMenu();
  const dispatch = useAppDispatch();
  const startXRef = useRef<number>(0);
  const startWidthRef = useRef<number>(0);
  const isResizingMemberColumn = useRef<boolean>(false);
  const isResizingApplicationColumn = useRef<boolean>(false);
  const isResizingBlockMemberColumn = useRef<boolean>(false);
  const isUploadingRef = useRef<boolean>(false);

  const user = useAppSelector(
    (state) => ({
      userId: state.user.data.userId,
      globalPermissionLevel: state.user.data.globalPermissionLevel,
    }),
    shallowEqual,
  );

  const selectedItemId = useAppSelector((state) => state.ui.selectedItemId, shallowEqual);
  const [server, setServer] = useState<Types.Server>(serverData);
  const [serverMembers, setServerMembers] = useState<Types.Member[]>(serverMembersData);
  const [memberApplications, setMemberApplications] = useState<Types.MemberApplication[]>(memberApplicationsData);
  const [activeTabIndex, setActiveTabIndex] = useState<number>(0);
  const [isPreviewVisible, setIsPreviewVisible] = useState(false);
  const [memberSortDirection, setMemberSortDirection] = useState<1 | -1>(-1);
  const [applicationSortDirection, setApplicationSortDirection] = useState<1 | -1>(-1);
  const [blockMemberSortDirection, setBlockMemberSortDirection] = useState<1 | -1>(-1);
  const [memberSortField, setMemberSortField] = useState<string>('permission');
  const [applicationSortField, setApplicationSortField] = useState<string>('name');
  const [blockMemberSortField, setBlockMemberSortField] = useState<string>('name');
  const [memberQuery, setMemberQuery] = useState('');
  const [applicationQuery, setApplicationQuery] = useState('');
  const [blockMemberQuery, setBlockMemberQuery] = useState('');
  const [memberColumnWidths, setMemberColumnWidths] = useState<number[]>(MEMBER_MANAGEMENT_TABLE_FIELDS.map((field) => field.minWidth ?? 0));
  const [applicationColumnWidths, setApplicationColumnWidths] = useState<number[]>(MEMBER_APPLICATION_MANAGEMENT_TABLE_FIELDS.map((field) => field.minWidth ?? 0));
  const [blockMemberColumnWidths, setBlockMemberColumnWidths] = useState<number[]>(BLOCK_MEMBER_MANAGEMENT_TABLE_FIELDS.map((field) => field.minWidth ?? 0));
  const permissionLevel = Math.max(user.globalPermissionLevel, serverData.properties.serverPermissionLevel);
  const isReadOnly = permissionLevel < Permission.ServerAdmin;
  const canSubmit = server.name.trim().length > 0;

  const { totalMembersCount, sortedMembers } = useMemo(() => {
    const total = serverMembers.filter((m) => m.properties.serverPermissionLevel >= Permission.Member && m.properties.serverPermissionLevel <= Permission.ServerOwner);
    const filtered = total.filter((m) => m.properties.nickname?.toLowerCase().includes(memberQuery.toLowerCase()) || m.name.toLowerCase().includes(memberQuery.toLowerCase()));
    const sorted = filtered.sort(sorterBy((m: Types.Member) => getMemberSortValue(m, memberSortField), memberSortDirection));
    return { totalMembersCount: total.length, filteredMembers: filtered, sortedMembers: sorted };
  }, [serverMembers, memberQuery, memberSortField, memberSortDirection]);

  const { totalApplicationsCount, sortedApplications } = useMemo(() => {
    const total = memberApplications;
    const filtered = total.filter((a) => a.sender.name.toLowerCase().includes(applicationQuery.toLowerCase()) || a.description.toLowerCase().includes(applicationQuery.toLowerCase()));
    const sorted = filtered.sort(sorterBy((a: Types.MemberApplication) => getApplicationSortValue(a, applicationSortField), applicationSortDirection));
    return { totalApplicationsCount: total.length, filteredApplications: filtered, sortedApplications: sorted };
  }, [memberApplications, applicationQuery, applicationSortField, applicationSortDirection]);

  const { totalBlockMembersCount, sortedBlockMembers } = useMemo(() => {
    const total = serverMembers.filter((m) => m.properties.serverBlockedUntil === -1 || m.properties.serverBlockedUntil > Date.now());
    const filtered = total.filter((m) => m.properties.nickname?.toLowerCase().includes(blockMemberQuery.toLowerCase()) || m.name.toLowerCase().includes(blockMemberQuery.toLowerCase()));
    const sorted = filtered.sort(sorterBy((m: Types.Member) => getMemberSortValue(m, blockMemberSortField), blockMemberSortDirection));
    return { totalBlockMembersCount: total.length, filteredBlockMembers: filtered, sortedBlockMembers: sorted };
  }, [serverMembers, blockMemberQuery, blockMemberSortField, blockMemberSortDirection]);

  const getSettingPages = (): string[] => {
    if (permissionLevel >= Permission.ServerAdmin) {
      return [
        t('server-info'),
        t('server-announcement'),
        t('member-management'),
        t('access-permission'),
        `${t('member-application-management')} (${totalApplicationsCount})`,
        `${t('blacklist-management')} (${totalBlockMembersCount})`,
      ];
    }

    if (permissionLevel >= Permission.Member) return [t('server-info'), t('server-announcement'), t('member-management')];
    return [t('server-info'), t('server-announcement')];
  };

  const settingPages = getSettingPages();

  const handleMemberSort = (field: string) => {
    setMemberSortField(field);
    setMemberSortDirection((d) => getNextSortDirection(field === memberSortField, d));
  };

  const handleApplicationSort = (field: string) => {
    setApplicationSortField(field);
    setApplicationSortDirection((d) => getNextSortDirection(field === applicationSortField, d));
  };

  const handleBlockMemberSort = (field: string) => {
    setBlockMemberSortField(field);
    setBlockMemberSortDirection((d) => getNextSortDirection(field === blockMemberSortField, d));
  };

  const handleMemberColumnHandleDown = (e: React.PointerEvent<HTMLDivElement>, index: number) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    isResizingMemberColumn.current = true;
    startXRef.current = e.clientX;
    startWidthRef.current = memberColumnWidths[index];
  };

  const handleMemberColumnHandleMove = (e: React.PointerEvent<HTMLDivElement>, index: number) => {
    if (!isResizingMemberColumn.current) return;
    const deltaX = e.clientX - startXRef.current;
    const minWidth = MEMBER_MANAGEMENT_TABLE_FIELDS[index].minWidth;
    const maxWidth = minWidth * 2.5;

    setMemberColumnWidths((prev) => {
      const next = [...prev];
      next[index] = Math.max(minWidth, Math.min(maxWidth, startWidthRef.current + deltaX));
      return next;
    });
  };

  const handleApplicationColumnHandleDown = (e: React.PointerEvent<HTMLDivElement>, index: number) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    isResizingApplicationColumn.current = true;
    startXRef.current = e.clientX;
    startWidthRef.current = applicationColumnWidths[index];
  };

  const handleApplicationColumnHandleMove = (e: React.PointerEvent<HTMLDivElement>, index: number) => {
    if (!isResizingApplicationColumn.current) return;
    const deltaX = e.clientX - startXRef.current;
    const minWidth = MEMBER_APPLICATION_MANAGEMENT_TABLE_FIELDS[index].minWidth;
    const maxWidth = minWidth * 2.5;

    setApplicationColumnWidths((prev) => {
      const next = [...prev];
      next[index] = Math.max(minWidth, Math.min(maxWidth, startWidthRef.current + deltaX));
      return next;
    });
  };

  const handleBlockMemberColumnHandleDown = (e: React.PointerEvent<HTMLDivElement>, index: number) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    isResizingBlockMemberColumn.current = true;
    startXRef.current = e.clientX;
    startWidthRef.current = blockMemberColumnWidths[index];
  };

  const handleBlockMemberColumnHandleMove = (e: React.PointerEvent<HTMLDivElement>, index: number) => {
    if (!isResizingBlockMemberColumn.current) return;
    const deltaX = e.clientX - startXRef.current;
    const minWidth = BLOCK_MEMBER_MANAGEMENT_TABLE_FIELDS[index].minWidth;
    const maxWidth = minWidth * 2.5;

    setBlockMemberColumnWidths((prev) => {
      const next = [...prev];
      next[index] = Math.max(minWidth, Math.min(maxWidth, startWidthRef.current + deltaX));
      return next;
    });
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || isUploadingRef.current) return;

    file.arrayBuffer().then((arrayBuffer) => {
      openImageCropper(new Uint8Array(arrayBuffer), async (imageUint8Array) => {
        isUploadingRef.current = true;

        if (imageUint8Array.length > MAX_FILE_SIZE) {
          openAlertDialog(t('image-too-large', { '0': '5MB' }), () => {});
          isUploadingRef.current = false;
          return;
        }

        ipc.api.uploadImage({ folder: 'server', imageName: server.serverId, imageUint8Array }).then((result) => {
          if (!result.ok) {
            showFailure(result.error);
          } else if (result.data) {
            const { imageName, imageUrl } = result.data;
            setServer((prev) => ({ ...prev, avatar: imageName, avatarUrl: imageUrl }));
          }

          isUploadingRef.current = false;
        });
      });
    });
  };

  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setServer((prev) => ({ ...prev, name: e.target.value }));
  };

  const handleSloganChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setServer((prev) => ({ ...prev, slogan: e.target.value }));
  };

  const handleTypeChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setServer((prev) => ({ ...prev, type: e.target.value as Types.Server['type'] }));
  };

  const handleDescriptionChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setServer((prev) => ({ ...prev, description: e.target.value }));
  };

  const handleShowPreviewButtonClick = () => {
    setIsPreviewVisible((prev) => !prev);
  };

  const handleAnnouncementChange = (value: string) => {
    setServer((prev) => ({ ...prev, announcement: value }));
  };

  const handleMemberQueryChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setMemberQuery(e.target.value);
  };

  const handleApplicationQueryChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setApplicationQuery(e.target.value);
  };

  const handleBlockMemberQueryChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setBlockMemberQuery(e.target.value);
  };

  const handleVisibilityPublicClick = () => {
    setServer((prev) => ({ ...prev, visibility: 'public' }));
  };

  const handleVisibilityPrivateClick = () => {
    setServer((prev) => ({ ...prev, visibility: 'private' }));
  };

  const handleVisibilityInvisibleClick = () => {
    setServer((prev) => ({ ...prev, visibility: 'invisible' }));
  };

  const handleApplySettingButtonClick = () => {
    openMemberApplicationSetting(user.userId, server.serverId);
  };

  const handleSaveButtonClick = () => {
    if (!canSubmit) return;
    submitAndClose(() => editServer(server.serverId, objectDiff(server, serverData)));
  };

  const handleCloseButtonClick = () => {
    ipc.popup.close(id);
  };

  useEffect(() => {
    const onPointerup = () => {
      isResizingMemberColumn.current = false;
      isResizingApplicationColumn.current = false;
      isResizingBlockMemberColumn.current = false;
    };

    window.addEventListener('pointerup', onPointerup);
    return () => window.removeEventListener('pointerup', onPointerup);
  }, []);

  useEffect(() => {
    const unsubscribe = ipc.socket.on('serverMemberUpdate', (...args) => {
      setServerMembers((prev) =>
        args.reduce(
          (members, item) => members.map((member) => (member.userId === item.userId && member.properties.serverId === item.serverId ? applyEntityUpdate(member, item.update) : member)),
          prev,
        ),
      );
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const unsubscribe = ipc.socket.on('serverMemberApplicationAdd', (...args: { data: Types.MemberApplication }[]) => {
      setMemberApplications((prev) => prev.concat(args.map((item) => item.data)));
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const unsubscribe = ipc.socket.on('serverMemberApplicationUpdate', (...args) => {
      setMemberApplications((prev) =>
        args.reduce(
          (applications, item) =>
            applications.map((application) => (application.sender.userId === item.userId && application.serverId === item.serverId ? applyEntityUpdate(application, item.update) : application)),
          prev,
        ),
      );
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const unsubscribe = ipc.socket.on('serverMemberApplicationRemove', (...args: { userId: string; serverId: string }[]) => {
      const remove = new Set(args.map((item) => `${item.userId}#${item.serverId}`));
      setMemberApplications((prev) => prev.filter((application) => !remove.has(`${application.sender.userId}#${application.serverId}`)));
    });

    return () => unsubscribe();
  }, []);

  return (
    <div className="popup-wrapper">
      <div className="popup-body">
        <div className="popup-sidebar">
          <div className="popup-sidebar-tabs">
            {settingPages.map((title, index) => (
              <div className={`popup-sidebar-tab ${activeTabIndex === index ? 'active' : ''}`} onClick={() => setActiveTabIndex(index)} key={index}>
                {title}
              </div>
            ))}
          </div>
        </div>
        <div className="popup-content" style={activeTabIndex === 0 ? {} : { display: 'none' }}>
          <div className="col">
            <div className="row">
              <div className="col">
                <div className="row">
                  <div className="input-box col">
                    <div className="label">{t('name')}</div>
                    <input name="name" type="text" value={server.name} maxLength={32} onChange={handleNameChange} readOnly={isReadOnly} />
                  </div>
                  <div className="input-box col">
                    <div className="label">{t('id')}</div>
                    <input name="server-display-id" type="text" value={server.specialId || server.displayId} readOnly />
                  </div>
                </div>
                <div className="input-box col">
                  <div className="label">{t('slogan')}</div>
                  <input name="slogan" type="text" value={server.slogan} maxLength={SERVER_SLOGAN_MAX_LENGTH} onChange={handleSloganChange} readOnly={isReadOnly} />
                </div>
                <div className="input-box col">
                  <div className="label">{t('type')}</div>
                  <div className="select-box">
                    <select name="type" value={server.type} onChange={handleTypeChange} datatype={isReadOnly ? 'read-only' : ''}>
                      <option value="other">{t('other')}</option>
                      <option value="game">{t('game')}</option>
                      <option value="entertainment">{t('entertainment')}</option>
                    </select>
                  </div>
                </div>
              </div>
              <div className="flex flex-col items-center justify-center w-[30%] h-auto">
                <div className="w-[100px] h-[100px] border border-border">
                  <Image src={server.avatarUrl || DEFAULT_SERVER_AVATAR_URL} alt="server_avatar" width={100} height={100} loading="lazy" draggable="false" />
                </div>
                <input name="avatar" type="file" id="avatar-upload" className="hidden" accept="image/png, image/jpg, image/jpeg, image/webp, image/gif" onChange={handleImageChange} />
                {!isReadOnly ? (
                  <label htmlFor="avatar-upload" className="button mt-[10px] h-[26px]">
                    {t('change-avatar')}
                  </label>
                ) : (
                  <div className="mt-[10px] h-[26px]" />
                )}
              </div>
            </div>
            <div className="col">
              <div className="row">
                <div className="input-box col">
                  <div className="label">{t('level')}</div>
                  <input name="level" type="text" value={server.level} readOnly />
                </div>
                <div className="input-box col min-w-[160px]">
                  <div className="label">{t('create-at')}</div>
                  <input name="created-at" type="text" value={new Date(server.foundedAt).toLocaleString()} readOnly />
                </div>
                <div className="input-box col">
                  <div className="flex items-center">
                    <div className="label">{t('wealth')}</div>
                    <div className="block w-[16px] h-[16px] bg-[url('/golden_pea.png')] bg-cover" />
                  </div>
                  <input name="wealth" type="text" value={server.wealth} readOnly />
                </div>
              </div>
              <div className="input-box col">
                <div className="label">{t('server-link')}</div>
                <input name="link" type="text" value={`${Env.get().WEBSITE_PUBLIC_URL}/join?serverDisplayId=${server.specialId || server.displayId}`} readOnly />
              </div>
              <div className="input-box col">
                <div className="label">{t('description')}</div>
                <textarea name="description" value={server.description} onChange={handleDescriptionChange} readOnly={isReadOnly} />
              </div>
            </div>
          </div>
        </div>
        <div className="popup-content" style={activeTabIndex === 1 ? {} : { display: 'none' }}>
          <div className="col flex-1 min-h-0">
            <div className="input-box row justify-between">
              <div className="label">{t('input-announcement')}</div>
              {!isReadOnly && (
                <div className="button" onClick={handleShowPreviewButtonClick}>
                  {isPreviewVisible ? t('edit') : t('preview')}
                </div>
              )}
            </div>
            <AnnouncementEditor announcement={server.announcement} showPreview={isPreviewVisible || isReadOnly} onChange={handleAnnouncementChange} targetServerId={server.serverId} />
          </div>
        </div>
        <div className="popup-content" style={activeTabIndex === 2 ? {} : { display: 'none' }}>
          <div className="col flex-1 min-h-0">
            <div className="input-box row justify-between">
              <div className="label">{`${t('member')} (${totalMembersCount})`}</div>
              <div className="search-box">
                <div className="search-icon" />
                <input name="search-query" type="text" className="search-input" placeholder={t('search-placeholder')} value={memberQuery} onChange={handleMemberQueryChange} />
              </div>
            </div>
            <div className="input-box col flex-1 min-h-0">
              <table className="flex-1 min-h-0">
                <thead>
                  <tr>
                    {MEMBER_MANAGEMENT_TABLE_FIELDS.map((field, index) => (
                      <th key={field.key} style={{ width: `${memberColumnWidths[index]}px` }} onClick={() => handleMemberSort(field.key)}>
                        {`${t(field.translationKey)} ${getSortIndicator(memberSortField === field.key, memberSortDirection)}`}
                        <div className="resizer" onPointerDown={(e) => handleMemberColumnHandleDown(e, index)} onPointerMove={(e) => handleMemberColumnHandleMove(e, index)} />
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="table">
                  {sortedMembers.map((member) => (
                    <ServerSettingMemberRow key={member.userId} user={user} server={server} member={member} permissionLevel={permissionLevel} columnWidths={memberColumnWidths} />
                  ))}
                </tbody>
              </table>
              <div className="note-text">{t('right-click-to-process')}</div>
            </div>
          </div>
        </div>
        <div className="popup-content" style={activeTabIndex === 3 ? {} : { display: 'none' }}>
          <div className="col">
            <div className="label-header">
              <div className="label">{t('access-permission')}</div>
            </div>
            <div className="col">
              <div className="input-box row">
                <input name="visibility" type="radio" value="public" checked={server.visibility === 'public'} onChange={handleVisibilityPublicClick} readOnly={isReadOnly} />
                <div className="label">{t('public-server')}</div>
              </div>
              <div>
                <div className="input-box row">
                  <input name="visibility" type="radio" value="private" checked={server.visibility === 'private'} onChange={handleVisibilityPrivateClick} readOnly={isReadOnly} />
                  <div className="label">{t('semi-public-server')}</div>
                </div>
                <div className="hint-text">{t('semi-public-server-description')}</div>
              </div>
              <div>
                <div className="input-box row">
                  <input name="visibility" type="radio" value="invisible" checked={server.visibility === 'invisible'} onChange={handleVisibilityInvisibleClick} readOnly={isReadOnly} />
                  <div className="label">{t('private-server')}</div>
                </div>
                <div className="hint-text">{t('private-server-description')}</div>
              </div>
            </div>
          </div>
        </div>
        <div className="popup-content" style={activeTabIndex === 4 ? {} : { display: 'none' }}>
          <div className="col flex-1 min-h-0">
            <div className="input-box row justify-between">
              <div className="label shrink">{`${t('applicants')} (${totalApplicationsCount})`}</div>
              <div className="row">
                <div className="button" onClick={handleApplySettingButtonClick}>
                  {t('apply-setting')}
                </div>
                <div className="search-box">
                  <div className="search-icon" />
                  <input name="search-query" type="text" className="search-input" placeholder={t('search-placeholder')} value={applicationQuery} onChange={handleApplicationQueryChange} />
                </div>
              </div>
            </div>
            <div className="input-box col flex-1 min-h-0">
              <table className="flex-1 min-h-0">
                <thead>
                  <tr>
                    {MEMBER_APPLICATION_MANAGEMENT_TABLE_FIELDS.map((field, index) => (
                      <th key={field.key} style={{ width: `${applicationColumnWidths[index]}px` }} onClick={() => handleApplicationSort(field.key)}>
                        {`${t(field.translationKey)} ${getSortIndicator(applicationSortField === field.key, applicationSortDirection)}`}
                        <div className="resizer" onPointerDown={(e) => handleApplicationColumnHandleDown(e, index)} onPointerMove={(e) => handleApplicationColumnHandleMove(e, index)} />
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="table">
                  {sortedApplications.map((application) => {
                    const isSelf = application.sender.userId === user.userId;
                    const isSelected = selectedItemId === `application-${application.sender.userId}`;

                    const getContextMenuItems = () => [
                      {
                        id: 'view-profile',
                        label: t('view-profile'),
                        isShown: !isSelf,
                        onClick: () => openUserInfo(application.sender.userId),
                      },
                      {
                        id: 'accept-application',
                        label: t('accept-application'),
                        isShown: !isSelf && permissionLevel >= Permission.ServerAdmin,
                        onClick: () => {
                          approveMemberApplication(application.sender.userId, server.serverId);
                        },
                      },
                      {
                        id: 'deny-application',
                        label: t('deny-application'),
                        isShown: !isSelf && permissionLevel >= Permission.ServerAdmin,
                        onClick: () => {
                          rejectMemberApplication(application.sender.userId, server.serverId);
                        },
                      },
                    ];

                    const handleClick = () => {
                      if (isSelected) dispatch(Store.setSelectedItemId(null));
                      else dispatch(Store.setSelectedItemId(`application-${application.sender.userId}`));
                    };

                    const handleContextMenu = (e: React.MouseEvent<HTMLTableRowElement>) => {
                      e.preventDefault();
                      e.stopPropagation();
                      const { clientX: x, clientY: y } = e;
                      showContextMenu(x, y, 'right-bottom', getContextMenuItems());
                    };

                    return (
                      <tr key={application.sender.userId} className={`${isSelected ? 'selected' : ''}`} onClick={handleClick} onContextMenu={handleContextMenu}>
                        <td style={{ width: `${applicationColumnWidths[0]}px` }}>{application.sender.name}</td>
                        <td style={{ width: `${applicationColumnWidths[1]}px` }}>{application.description}</td>
                        <td style={{ width: `${applicationColumnWidths[2]}px` }}>{new Date(application.sentAt).toLocaleDateString()}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <div className="note-text">{t('right-click-to-process')}</div>
            </div>
          </div>
        </div>
        <div className="popup-content" style={activeTabIndex === 5 ? {} : { display: 'none' }}>
          <div className="col flex-1 min-h-0">
            <div className="input-box row justify-between">
              <div className="label">{`${t('blacklist')} (${totalBlockMembersCount})`}</div>
              <div className="search-box">
                <div className="search-icon" />
                <input name="search-query" type="text" className="search-input" placeholder={t('search-placeholder')} value={blockMemberQuery} onChange={handleBlockMemberQueryChange} />
              </div>
            </div>
            <div className="input-box col flex-1 min-h-0">
              <table className="flex-1 min-h-0">
                <thead>
                  <tr>
                    {BLOCK_MEMBER_MANAGEMENT_TABLE_FIELDS.map((field, index) => (
                      <th key={field.key} style={{ width: `${blockMemberColumnWidths[index]}px` }} onClick={() => handleBlockMemberSort(field.key)}>
                        {`${t(field.translationKey)} ${getSortIndicator(blockMemberSortField === field.key, blockMemberSortDirection)}`}
                        <div className="resizer" onPointerDown={(e) => handleBlockMemberColumnHandleDown(e, index)} onPointerMove={(e) => handleBlockMemberColumnHandleMove(e, index)} />
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="table">
                  {sortedBlockMembers.map((member) => (
                    <ServerSettingBlockedMemberRow key={member.userId} server={server} member={member} columnWidths={blockMemberColumnWidths} />
                  ))}
                </tbody>
              </table>
              <div className="note-text">{t('right-click-to-process')}</div>
            </div>
          </div>
        </div>
      </div>
      <div className="popup-footer" style={!isReadOnly ? {} : { display: 'none' }}>
        <div className={`button ${!canSubmit ? 'disabled' : ''}`} onClick={handleSaveButtonClick}>
          {t('save')}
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

ServerSettingPopup.displayName = 'ServerSettingPopup';

export default ServerSettingPopup;
