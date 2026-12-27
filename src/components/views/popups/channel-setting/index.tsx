import React, { useMemo, useState, useEffect, useRef } from 'react';
import { shallowEqual } from 'react-redux';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';
import { Permission } from '@/types';

import * as ipc from '@/main/ipc';

import * as Store from '@/store';

import { editChannel } from '@/actions';

import { MEMBER_MANAGEMENT_TABLE_FIELDS, BLOCK_MEMBER_MANAGEMENT_TABLE_FIELDS } from '@/constants';

import { GUEST_TEXT_GAP_MAX_SECONDS, GUEST_TEXT_WAIT_MAX_SECONDS, MEMBER_TEXT_MAX_LENGTH } from '@/shared/limits';

import { useContextMenu } from '@/providers/ContextMenu';

import { usePopupSubmit } from '@/hooks/usePopupSubmit';
import { useAppDispatch, useAppSelector } from '@/hooks/useStore';
import { useChannelSettingModeratorContextMenu } from '@/hooks/context-menus/useChannelSettingModeratorContextMenu';
import { useChannelSettingBlockedMemberContextMenu } from '@/hooks/context-menus/useChannelSettingBlockedMemberContextMenu';

import AnnouncementEditor from '@/components/features/announcement-editor';

import { objectDiff } from '@/utils';
import { sorterBy, getNextSortDirection, getSortIndicator } from '@/utils/sorter';
import { applyEntityUpdate } from '@/utils/entity-update';
import { getChannelDisplayName, getPermissionText } from '@/utils/language';

type ChannelSettingPopupProps = Types.PopupProps<'channelSetting'>;
type ChannelMemberRow = Types.Member<Types.ServerMember & Types.ChannelMember>;

// Column keys of MEMBER_MANAGEMENT_TABLE_FIELDS and BLOCK_MEMBER_MANAGEMENT_TABLE_FIELDS; the channel member list carries channel-level permission and block.
function getChannelMemberSortValue(member: ChannelMemberRow, key: string): unknown {
  switch (key) {
    case 'permission':
      return member.properties.channelPermissionLevel;
    case 'contribution':
      return member.properties.contribution;
    case 'joinedAt':
      return member.properties.joinedAt;
    case 'blockedUntil':
      return member.properties.channelBlockedUntil;
    default:
      return member.name;
  }
}

interface ChannelSettingModeratorRowProps {
  user: { userId: string };
  server: Pick<Types.Server, 'serverId'>;
  channel: Pick<Types.Channel, 'channelId' | 'categoryId'>;
  moderator: ChannelMemberRow;
  permissionLevel: Types.Permission;
  columnWidths: number[];
}

interface ChannelSettingBlockedMemberRowProps {
  server: Pick<Types.Server, 'serverId'>;
  channel: Pick<Types.Channel, 'channelId'>;
  member: ChannelMemberRow;
  columnWidths: number[];
}

const ChannelSettingModeratorRow: React.FC<ChannelSettingModeratorRowProps> = React.memo(({ user, server, channel, moderator, permissionLevel, columnWidths }) => {
  const { showContextMenu } = useContextMenu();
  const dispatch = useAppDispatch();
  const selectedItemId = useAppSelector((state) => state.ui.selectedItemId, shallowEqual);
  const isSelected = selectedItemId === `member-${moderator.userId}`;
  const { buildContextMenu } = useChannelSettingModeratorContextMenu({ user, server, channel, moderator, permissionLevel });

  const handleClick = () => {
    if (isSelected) dispatch(Store.setSelectedItemId(null));
    else dispatch(Store.setSelectedItemId(`member-${moderator.userId}`));
  };

  const handleContextMenu = (e: React.MouseEvent<HTMLTableRowElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const { clientX: x, clientY: y } = e;
    showContextMenu(x, y, 'right-bottom', buildContextMenu());
  };

  return (
    <tr className={`${isSelected ? 'selected' : ''}`} onClick={handleClick} onContextMenu={handleContextMenu}>
      <td style={{ width: `${columnWidths[0]}px` }}>
        <div className={`permission-${moderator.gender} permission-lv-${moderator.properties.channelPermissionLevel}`} />
        <div className={`name ${moderator.properties.nickname ? 'highlight' : ''}`}>{moderator.properties.nickname || moderator.name}</div>
      </td>
      <td style={{ width: `${columnWidths[1]}px` }}>{getPermissionText(moderator.properties.channelPermissionLevel)}</td>
      <td style={{ width: `${columnWidths[2]}px` }}>{moderator.properties.contribution}</td>
      <td style={{ width: `${columnWidths[3]}px` }}>{new Date(moderator.properties.joinedAt).toLocaleDateString()}</td>
    </tr>
  );
});

ChannelSettingModeratorRow.displayName = 'ChannelSettingModeratorRow';

const ChannelSettingBlockedMemberRow: React.FC<ChannelSettingBlockedMemberRowProps> = React.memo(({ server, channel, member, columnWidths }) => {
  const { t } = useTranslation();
  const { showContextMenu } = useContextMenu();
  const dispatch = useAppDispatch();
  const selectedItemId = useAppSelector((state) => state.ui.selectedItemId, shallowEqual);
  const isSelected = selectedItemId === `blocked-${member.userId}`;
  const isBlockedPermanently = member.properties.channelBlockedUntil === -1;
  const { buildContextMenu } = useChannelSettingBlockedMemberContextMenu({ server, channel, member });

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
      <td style={{ width: `${columnWidths[1]}px` }}>{isBlockedPermanently ? t('permanent') : `${t('until')} ${new Date(member.properties.channelBlockedUntil).toLocaleString()}`}</td>
    </tr>
  );
});

ChannelSettingBlockedMemberRow.displayName = 'ChannelSettingBlockedMemberRow';

const ChannelSettingPopup: React.FC<ChannelSettingPopupProps> = React.memo(({ id, server, channel: channelData, channelMembers: channelMembersData }) => {
  const { t } = useTranslation();
  const submitAndClose = usePopupSubmit(id);
  const startXRef = useRef<number>(0);
  const startWidthRef = useRef<number>(0);
  const isResizingModeratorColumn = useRef<boolean>(false);
  const isResizingBlockMemberColumn = useRef<boolean>(false);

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
  const [isPreviewVisible, setIsPreviewVisible] = useState<boolean>(false);
  const [moderatorSortDirection, setModeratorSortDirection] = useState<1 | -1>(-1);
  const [blockMemberSortDirection, setBlockMemberSortDirection] = useState<1 | -1>(-1);
  const [moderatorSortField, setModeratorSortField] = useState<string>('permission');
  const [blockMemberSortField, setBlockMemberSortField] = useState<string>('name');
  const [moderatorQuery, setModeratorQuery] = useState('');
  const [blockMemberQuery, setBlockMemberQuery] = useState('');
  const [moderatorColumnWidths, setModeratorColumnWidths] = useState<number[]>(MEMBER_MANAGEMENT_TABLE_FIELDS.map((field) => field.minWidth ?? 0));
  const [blockMemberColumnWidths, setBlockMemberColumnWidths] = useState<number[]>(BLOCK_MEMBER_MANAGEMENT_TABLE_FIELDS.map((field) => field.minWidth ?? 0));
  const permissionLevel = Math.max(user.globalPermissionLevel, server.properties.serverPermissionLevel, channelData.properties.channelPermissionLevel);
  const isReadOnly = permissionLevel < Permission.ChannelMod;
  const isLobby = server.lobbyId === channel.channelId;
  const isReceptionLobby = server.receptionLobbyId === channel.channelId;
  const canSubmit = channel.name.trim().length > 0;

  const { totalModeratorsCount, sortedModerators } = useMemo(() => {
    const total = channelMembers.filter((m) => m.properties.channelPermissionLevel >= Permission.ChannelMod && m.properties.channelPermissionLevel < Permission.ServerAdmin);
    const filtered = total.filter((m) => m.properties.nickname?.toLowerCase().includes(moderatorQuery.toLowerCase()) || m.name.toLowerCase().includes(moderatorQuery.toLowerCase()));
    const sorted = filtered.sort(sorterBy((m: ChannelMemberRow) => getChannelMemberSortValue(m, moderatorSortField), moderatorSortDirection));
    return { totalModeratorsCount: total.length, filteredModerators: filtered, sortedModerators: sorted };
  }, [channelMembers, moderatorQuery, moderatorSortField, moderatorSortDirection]);

  const { totalBlockMembersCount, sortedBlockMembers } = useMemo(() => {
    const total = channelMembers.filter((m) => m.properties.channelBlockedUntil === -1 || m.properties.channelBlockedUntil > Date.now());
    const filtered = total.filter((m) => m.properties.nickname?.toLowerCase().includes(blockMemberQuery.toLowerCase()) || m.name.toLowerCase().includes(blockMemberQuery.toLowerCase()));
    const sorted = filtered.sort(sorterBy((m: ChannelMemberRow) => getChannelMemberSortValue(m, blockMemberSortField), blockMemberSortDirection));
    return { totalBlockMembersCount: total.length, filteredBlockMembers: filtered, sortedBlockMembers: sorted };
  }, [channelMembers, blockMemberQuery, blockMemberSortField, blockMemberSortDirection]);

  const settingPages = useMemo(() => {
    if (permissionLevel >= Permission.ChannelMod) {
      return [
        t('channel-info'),
        t('channel-announcement'),
        t('access-permission'),
        t('speaking-permission'),
        t('text-permission'),
        `${t('channel-management')} (${totalModeratorsCount})`,
        `${t('blacklist-management')} (${totalBlockMembersCount})`,
      ];
    }

    if (isReadOnly) return [t('channel-info'), t('channel-announcement')];
    return [t('channel-info')];
  }, [isReadOnly, permissionLevel, t, totalModeratorsCount, totalBlockMembersCount]);

  const handleModeratorSort = (field: string) => {
    setModeratorSortField(field);
    setModeratorSortDirection((d) => getNextSortDirection(field === moderatorSortField, d));
  };

  const handleBlockMemberSort = (field: string) => {
    setBlockMemberSortField(field);
    setBlockMemberSortDirection((d) => getNextSortDirection(field === blockMemberSortField, d));
  };

  const handleModeratorColumnHandleDown = (e: React.PointerEvent<HTMLDivElement>, index: number) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    isResizingModeratorColumn.current = true;
    startXRef.current = e.clientX;
    startWidthRef.current = moderatorColumnWidths[index];
  };

  const handleModeratorColumnHandleMove = (e: React.PointerEvent<HTMLDivElement>, index: number) => {
    if (!isResizingModeratorColumn.current) return;
    const deltaX = e.clientX - startXRef.current;
    const minWidth = MEMBER_MANAGEMENT_TABLE_FIELDS[index].minWidth;
    const maxWidth = minWidth * 2.5;

    setModeratorColumnWidths((prev) => {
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

  const handleChannelNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setChannel((prev) => ({ ...prev, name: e.target.value }));
  };

  const handleUserLimitChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setChannel((prev) => ({ ...prev, userLimit: Math.max(0, Math.min(999, parseInt(e.target.value) || 0)) }));
  };

  const handleVoiceModeChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setChannel((prev) => ({ ...prev, voiceMode: e.target.value as Types.Channel['voiceMode'] }));
  };

  const handleQueueTimeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setChannel((prev) => ({ ...prev, queueSeconds: Math.max(10, Math.min(3600, parseInt(e.target.value) || 0)) }));
  };

  const handleBitrateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setChannel((prev) => ({ ...prev, bitrate: e.target.value === 'bitrate-64000' ? 64000 : 256000 }));
  };

  const handleShowPreviewButtonClick = () => {
    setIsPreviewVisible((prev) => !prev);
  };

  const handleAnnouncementChange = (value: string) => {
    setChannel((prev) => ({ ...prev, announcement: value }));
  };

  const handleVisibilityChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setChannel((prev) => ({ ...prev, visibility: e.target.value as Types.Channel['visibility'] }));
  };

  const handlePasswordChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setChannel((prev) => ({ ...prev, password: e.target.value }));
  };

  const handleForbidGuestQueueChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setChannel((prev) => ({ ...prev, forbidGuestQueue: e.target.checked }));
  };

  const handleForbidGuestVoiceChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setChannel((prev) => ({ ...prev, forbidGuestVoice: e.target.checked }));
  };

  const handleForbidTextChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setChannel((prev) => ({ ...prev, forbidText: e.target.checked }));
  };

  const handleForbidGuestTextChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setChannel((prev) => ({ ...prev, forbidGuestText: e.target.checked }));
  };

  const handleForbidGuestUrlChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setChannel((prev) => ({ ...prev, forbidGuestUrl: e.target.checked }));
  };

  const handleGuestTextMaxLengthChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setChannel((prev) => ({ ...prev, guestTextMaxLength: Math.max(0, Math.min(MEMBER_TEXT_MAX_LENGTH, parseInt(e.target.value) || 0)) }));
  };

  const handleGuestTextWaitTimeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setChannel((prev) => ({ ...prev, guestTextWaitSeconds: Math.max(0, Math.min(GUEST_TEXT_WAIT_MAX_SECONDS, parseInt(e.target.value) || 0)) }));
  };

  const handleGuestTextGapTimeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setChannel((prev) => ({ ...prev, guestTextGapSeconds: Math.max(0, Math.min(GUEST_TEXT_GAP_MAX_SECONDS, parseInt(e.target.value) || 0)) }));
  };

  const handleModeratorQueryChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setModeratorQuery(e.target.value);
  };

  const handleBlockMemberQueryChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setBlockMemberQuery(e.target.value);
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
    const onPointerup = () => {
      isResizingModeratorColumn.current = false;
      isResizingBlockMemberColumn.current = false;
    };

    window.addEventListener('pointerup', onPointerup);
    return () => window.removeEventListener('pointerup', onPointerup);
  }, []);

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
        <div className="popup-content" style={activeTabIndex === 0 ? {} : { display: 'none' }}>
          <div className="col">
            <div className="row">
              <div className="input-box col">
                <div className="label">{t('channel-name')}</div>
                <input name="channel-name" type="text" value={getChannelDisplayName(channel, t)} maxLength={32} disabled={isLobby} onChange={handleChannelNameChange} readOnly={isReadOnly} />
              </div>
              <div className="input-box col">
                <div className="label">{t('user-limit')}</div>
                <input name="user-limit" type="number" value={channel.userLimit} min={0} max={999} disabled={isReadOnly || isLobby} onChange={handleUserLimitChange} readOnly={isReadOnly} />
              </div>
            </div>
            <div className="row">
              <div className="input-box col">
                <div className="label">{t('channel-mode')}</div>
                <div className="select-box">
                  <select value={channel.voiceMode} onChange={handleVoiceModeChange} datatype={isReadOnly ? 'read-only' : ''}>
                    <option value="free">{t('free-speech')}</option>
                    <option value="admin">{t('admin-speech')}</option>
                    <option value="queue">{t('queue-speech')}</option>
                  </select>
                </div>
              </div>
              {channel.voiceMode === 'queue' && (
                <div className="input-box col">
                  <div className="label">{t('queue-time')}</div>
                  <input name="queue-time" type="number" value={channel.queueSeconds} min={10} max={3600} onChange={handleQueueTimeChange} readOnly={isReadOnly} />
                </div>
              )}
            </div>
          </div>
          <div className="w-full h-px my-[20px] bg-border" />
          <div className="col">
            <div className="label">{t('channel-audio-quality')}</div>
            <div className="col">
              <div>
                <div className="input-box row">
                  <input name="bitrate-64000" type="radio" checked={channel.bitrate === 64000} onChange={handleBitrateChange} readOnly={isReadOnly} />
                  <div className="label">{t('chat-mode')}</div>
                </div>
                <div className="hint-text">{t('chat-mode-description')}</div>
              </div>
              <div>
                <div className="input-box row">
                  <input name="bitrate-256000" type="radio" checked={channel.bitrate === 256000} onChange={handleBitrateChange} readOnly={isReadOnly} />
                  <div className="label">{t('entertainment-mode')}</div>
                </div>
                <div className="hint-text">{t('entertainment-mode-description')}</div>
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
            <AnnouncementEditor
              announcement={channel.announcement}
              showPreview={isPreviewVisible || isReadOnly}
              onChange={handleAnnouncementChange}
              targetServerId={server.serverId}
              targetChannelId={channel.channelId}
            />
          </div>
        </div>
        <div className="popup-content" style={activeTabIndex === 2 ? {} : { display: 'none' }}>
          <div className="col">
            <div className="label-header">
              <div className="label">{t('access-permission')}</div>
            </div>
            <div className="col">
              <div className={`input-box row ${isLobby ? 'disabled' : ''}`}>
                <input type="radio" name="visibility" value="public" checked={channel.visibility === 'public'} onChange={handleVisibilityChange} readOnly={isReadOnly} />
                <div className="label">{t('anyone-can-access-label')}</div>
              </div>
              <div className={`input-box row ${isLobby ? 'disabled' : ''}`}>
                <input type="radio" name="visibility" value="member" checked={channel.visibility === 'member'} onChange={handleVisibilityChange} readOnly={isReadOnly} />
                <div className="label">{t('forbid-guest-access-label')}</div>
              </div>
              <div className={`input-box row ${isLobby || isReceptionLobby ? 'disabled' : ''}`}>
                <input type="radio" name="visibility" value="readonly" checked={channel.visibility === 'readonly'} onChange={handleVisibilityChange} readOnly={isReadOnly} />
                <div className="label">{t('message-only-label')}</div>
              </div>
              <div className={`input-box row ${isLobby || isReceptionLobby ? 'disabled' : ''}`}>
                <input type="radio" name="visibility" value="private" checked={channel.visibility === 'private'} onChange={handleVisibilityChange} readOnly={isReadOnly} />
                <div className="label">{t('require-password-label')}</div>
              </div>
              {channel.visibility === 'private' && !isReadOnly && (
                <div className="input-box">
                  <input
                    name="channel-password"
                    type="text"
                    value={channel.password ?? ''}
                    maxLength={4}
                    placeholder={t('require-password-placeholder')}
                    onChange={handlePasswordChange}
                    readOnly={isReadOnly}
                  />
                </div>
              )}
            </div>
          </div>
        </div>
        <div className="popup-content" style={activeTabIndex === 3 ? {} : { display: 'none' }}>
          <div className="col">
            <div className="label-header">
              <div className="label">{t('speaking-permission')}</div>
            </div>
            <div className="col">
              <div className="input-box row">
                <input name="forbidGuestQueue" type="checkbox" checked={channel.forbidGuestQueue} onChange={handleForbidGuestQueueChange} readOnly={isReadOnly} />
                <div className="label">{t('forbid-guest-queue-label')}</div>
              </div>
              <div className="input-box row">
                <input name="forbidGuestVoice" type="checkbox" checked={channel.forbidGuestVoice} onChange={handleForbidGuestVoiceChange} readOnly={isReadOnly} />
                <div className="label">{t('forbid-guest-voice-label')}</div>
              </div>
            </div>
          </div>
        </div>
        <div className="popup-content" style={activeTabIndex === 4 ? {} : { display: 'none' }}>
          <div className="col">
            <div className="label-header">
              <div className="label">{t('text-permission')}</div>
            </div>
            <div className="col">
              <div className="input-box row">
                <input name="forbid-text" type="checkbox" checked={channel.forbidText} onChange={handleForbidTextChange} readOnly={isReadOnly} />
                <div className="label">{t('forbid-only-admin-text-label')}</div>
              </div>
              <div className="input-box row">
                <input name="forbid-guest-text" type="checkbox" checked={channel.forbidGuestText} onChange={handleForbidGuestTextChange} readOnly={isReadOnly} />
                <div className="label">{t('forbid-guest-text-label')}</div>
              </div>
              <div className="input-box row">
                <input name="forbid-guest-url" type="checkbox" checked={channel.forbidGuestUrl} onChange={handleForbidGuestUrlChange} readOnly={isReadOnly} />
                <div className="label">{t('forbid-guest-url-label')}</div>
              </div>
              <div className="input-box row">
                <div className="label">
                  {t('guest-text-max-length-label')}
                  <input
                    name="guest-text-max-length"
                    type="number"
                    value={channel.guestTextMaxLength}
                    min={0}
                    max={MEMBER_TEXT_MAX_LENGTH}
                    onChange={handleGuestTextMaxLengthChange}
                    className="w-[60px]"
                    readOnly={isReadOnly}
                  />
                  {t('characters')}
                </div>
              </div>
              <div className="input-box row">
                <div className="label">
                  {t('guest-text-wait-time-label')}
                  <input
                    name="guest-text-wait-time"
                    type="number"
                    value={channel.guestTextWaitSeconds}
                    min={0}
                    max={GUEST_TEXT_WAIT_MAX_SECONDS}
                    onChange={handleGuestTextWaitTimeChange}
                    className="w-[60px]"
                    readOnly={isReadOnly}
                  />
                  {t('second')}
                </div>
              </div>
              <div className="input-box row">
                <div className="label">
                  {t('guest-text-gap-time-label')}
                  <input
                    name="guest-text-gap-time"
                    type="number"
                    value={channel.guestTextGapSeconds}
                    min={0}
                    max={GUEST_TEXT_GAP_MAX_SECONDS}
                    onChange={handleGuestTextGapTimeChange}
                    className="w-[60px]"
                    readOnly={isReadOnly}
                  />
                  {t('second')}
                </div>
              </div>
            </div>
          </div>
        </div>
        <div className="popup-content" style={activeTabIndex === 5 ? {} : { display: 'none' }}>
          <div className="col flex-1 min-h-0">
            <div className="input-box row justify-between">
              <div className="label">{`${t('channel-management')} (${totalModeratorsCount})`}</div>
              <div className="search-box">
                <div className="search-icon" />
                <input name="search-query" type="text" className="search-input" placeholder={t('search-placeholder')} value={moderatorQuery} onChange={handleModeratorQueryChange} />
              </div>
            </div>
            <div className="input-box col flex-1 min-h-0">
              <table className="flex-1 min-h-0">
                <thead>
                  <tr>
                    {MEMBER_MANAGEMENT_TABLE_FIELDS.map((field, index) => (
                      <th key={field.key} style={{ width: `${moderatorColumnWidths[index]}px` }} onClick={() => handleModeratorSort(field.key)}>
                        {`${t(field.translationKey)} ${getSortIndicator(moderatorSortField === field.key, moderatorSortDirection)}`}
                        <div className="resizer" onPointerDown={(e) => handleModeratorColumnHandleDown(e, index)} onPointerMove={(e) => handleModeratorColumnHandleMove(e, index)} />
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="table">
                  {sortedModerators.map((moderator) => (
                    <ChannelSettingModeratorRow
                      key={moderator.userId}
                      user={user}
                      server={server}
                      channel={channel}
                      moderator={moderator}
                      permissionLevel={permissionLevel}
                      columnWidths={moderatorColumnWidths}
                    />
                  ))}
                </tbody>
              </table>
              <div className="note-text">{t('right-click-to-process')}</div>
            </div>
          </div>
        </div>
        <div className="popup-content" style={activeTabIndex === 6 ? {} : { display: 'none' }}>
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
                    <ChannelSettingBlockedMemberRow key={member.userId} server={server} channel={channel} member={member} columnWidths={blockMemberColumnWidths} />
                  ))}
                </tbody>
              </table>
              <div className="note-text">{t('right-click-to-process')}</div>
            </div>
          </div>
        </div>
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
