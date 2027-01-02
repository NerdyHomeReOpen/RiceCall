import Image from 'next/image';
import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { shallowEqual } from 'react-redux';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';
import { Permission, RelationStatus } from '@/types';

import * as ipc from '@/main/ipc';

import { openImageCropper, openAlertDialog, editUser, openApplyFriend, openDirectMessage } from '@/actions';

import { DEFAULT_USER_AVATAR_URL } from '@/constants';

import { IMAGE_MAX_SIZE_BYTES, USER_ABOUT_MAX_LENGTH, USER_NAME_MAX_LENGTH, USER_SIGNATURE_MAX_LENGTH } from '@/shared/limits';

import { useContextMenu } from '@/providers/ContextMenu';

import { useAppSelector } from '@/hooks/useStore';
import { useLoaded } from '@/hooks/useLoaded';
import { useWindowName } from '@/hooks/useWindowName';

import LevelIcon from '@/components/features/level-icon';

import { objectDiff } from '@/utils';
import { showFailure } from '@/utils/show-failure';

import BadgeRow from './BadgeRow';
import ServerCard from './ServerCard';

type ServerListName = 'recent' | 'joined' | 'favorite';
type UserInfoPopupProps = Types.PopupProps<'userInfo'>;

// Main Service answers these three lists of anybody else, as far as they share them. The signed-in user sees all of their own groups.
const byPermission = (a: Types.MyServer, b: Types.MyServer) => b.properties.serverPermissionLevel - a.properties.serverPermissionLevel;

const getOwnRecentServers = (servers: Types.MyServer[]) =>
  servers
    .filter((s) => s.properties.isRecent)
    .sort((a, b) => b.properties.lastConnectedAt - a.properties.lastConnectedAt)
    .slice(0, 4);

const getOwnJoinedServers = (servers: Types.MyServer[]) =>
  servers.filter((s) => s.properties.serverPermissionLevel >= Permission.Member && s.properties.serverPermissionLevel < Permission.ServerAdmin).sort(byPermission);

const getOwnFavoriteServers = (servers: Types.MyServer[]) => servers.filter((s) => s.properties.isFavorite && s.properties.serverPermissionLevel < Permission.ServerAdmin).sort(byPermission);

// While the year or the month is empty, no day is left out that some year or month has.
const getDaysInMonth = ({ birthYear, birthMonth }: Pick<Types.User, 'birthYear' | 'birthMonth'>) => new Date(birthYear ?? 2000, birthMonth ?? 1, 0).getDate();

const toBirthField = (value: string) => (value ? Number(value) : null);

const UserInfoPopup: React.FC<UserInfoPopupProps> = React.memo(({ id, targetId }) => {
  const { t } = useTranslation();
  const { showEmojiPicker } = useContextMenu();
  const signatureInputRef = useRef<HTMLInputElement>(null);
  const isUploadingRef = useRef<boolean>(false);
  const friends = useAppSelector((state) => state.friends.data, shallowEqual);
  const servers = useAppSelector((state) => state.servers.data, shallowEqual);
  const user = useAppSelector((state) => state.user.data);
  const isSelf = user.userId === targetId;
  const friend = friends.find((f) => f.userId === targetId);
  const relation = friend?.properties;
  const isFriend = relation?.relationStatus === RelationStatus.Friend;

  // Main Service sends every change of the user, and of a friend who is not blocked. What the App has of anybody else can be old.
  const heldFriend = isFriend && !relation?.isBlocked ? friend : null;

  const heldTarget = isSelf ? user : heldFriend;
  const loadedTarget = useLoaded(ipc.api.fetchUser, { userId: targetId }, heldTarget);

  // What was saved since the window opened, and what is being edited on top of it.
  const [savedChanges, setSavedChanges] = useState<Partial<Types.User>>({});

  const [changes, setChanges] = useState<Partial<Types.User>>({});
  const target = useMemo(() => loadedTarget && { ...loadedTarget, ...savedChanges }, [loadedTarget, savedChanges]);
  const editedTarget = useMemo(() => target && { ...target, ...changes }, [target, changes]);
  const [serversView, setServersView] = useState<'joined' | 'favorite'>('joined');
  const [selectedTabId, setSelectedTabId] = useState<'about' | 'servers' | 'edit'>('about');
  const currentYear = new Date().getFullYear();
  const currentMonth = new Date().getMonth() + 1;
  const currentDay = new Date().getDate();
  const yearOptions = Array.from({ length: currentYear - 1900 + 1 }, (_, i) => currentYear - i);
  const monthOptions = Array.from({ length: 12 }, (_, i) => i + 1);
  const dayOptions = Array.from({ length: editedTarget ? getDaysInMonth(editedTarget) : 0 }, (_, i) => i + 1);
  const isAboutTab = selectedTabId === 'about';
  const isServersTab = selectedTabId === 'servers';
  const isEditTab = selectedTabId === 'edit';

  // Main Service takes a whole birth date or none.
  const emptyBirthFieldCount = editedTarget ? [editedTarget.birthYear, editedTarget.birthMonth, editedTarget.birthDay].filter((part) => part === null).length : 0;

  const canSubmit =
    !!editedTarget &&
    editedTarget.name.trim().length > 0 &&
    editedTarget.gender.trim().length > 0 &&
    editedTarget.country.trim().length > 0 &&
    (emptyBirthFieldCount === 0 || emptyBirthFieldCount === 3);

  // Each list of somebody else is read when it is looked at first.
  const others = { userId: targetId };

  const isJoinedView = serversView === 'joined';
  const loadedRecentServers = useLoaded(ipc.api.fetchRecentServers, isSelf ? null : others);
  const loadedJoinedServers = useLoaded(ipc.api.fetchJoinedServers, !isSelf && isServersTab && isJoinedView ? others : null);
  const loadedFavoriteServers = useLoaded(ipc.api.fetchFavoriteServers, !isSelf && isServersTab && !isJoinedView ? others : null);
  const recentServers = useMemo(() => (isSelf ? getOwnRecentServers(servers) : loadedRecentServers), [isSelf, servers, loadedRecentServers]);
  const joinedServers = useMemo(() => (isSelf ? getOwnJoinedServers(servers) : loadedJoinedServers), [isSelf, servers, loadedJoinedServers]);
  const favoriteServers = useMemo(() => (isSelf ? getOwnFavoriteServers(servers) : loadedFavoriteServers), [isSelf, servers, loadedFavoriteServers]);
  const countries = useLoaded(ipc.api.fetchCountries, isEditTab ? {} : null) ?? [];
  useWindowName(target?.name);

  const getUserAge = ({ birthYear, birthMonth, birthDay }: Types.User) => {
    if (birthYear === null || birthMonth === null || birthDay === null) return null;
    const isBeforeBirthday = currentMonth < birthMonth || (currentMonth === birthMonth && currentDay < birthDay);

    // The date that is stored can be in the future.
    return Math.max(0, currentYear - birthYear - (isBeforeBirthday ? 1 : 0));
  };

  const isFutureDate = useCallback(
    (year: number, month: number, day: number) => {
      if (year > currentYear) return true;
      if (year === currentYear && month > currentMonth) return true;
      const isFutureDayInCurrentMonth = year === currentYear && month === currentMonth && day > currentDay;
      if (isFutureDayInCurrentMonth) return true;
      return false;
    },
    [currentYear, currentMonth, currentDay],
  );

  const handleServerSelect = (server: Types.Server) => {
    ipc.server.select({ serverDisplayId: server.specialId || server.displayId, serverId: server.serverId, sentAt: Date.now() });
  };

  const handleAvatarClick = () => {
    if (!isSelf || !target) return;
    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = 'image/png, image/jpg, image/jpeg, image/webp, image/gif';

    fileInput.onchange = (e) => {
      const image = (e.target as HTMLInputElement).files?.[0];
      if (!image || isUploadingRef.current) return;

      openImageCropper(image, async (imageUint8Array) => {
        isUploadingRef.current = true;

        if (imageUint8Array.length > IMAGE_MAX_SIZE_BYTES) {
          openAlertDialog('image-too-large', {}, () => {});
          isUploadingRef.current = false;
          return;
        }

        ipc.api.uploadImage({ folder: 'user', imageName: targetId, imageUint8Array }).then((result) => {
          if (!result.ok) {
            showFailure(result.error);
          } else if (result.data) {
            // The picture is saved at once, so it is no change that "confirm" still has to send.
            const picture = { avatar: result.data.imageName, avatarUrl: result.data.imageUrl };

            setSavedChanges((prev) => ({ ...prev, ...picture }));
            editUser(picture);
          }

          isUploadingRef.current = false;
        });
      });
    };

    fileInput.click();
  };

  const handleAccountTextClick = () => {
    if (target) navigator.clipboard.writeText(target.displayId);
  };

  const handleAboutTabClick = () => {
    setSelectedTabId('about');
  };

  const handleServersTabClick = () => {
    setSelectedTabId('servers');
  };

  const handleEditProfileButtonClick = () => {
    setChanges({});
    setSelectedTabId('edit');
  };

  const handleCancelButtonClick = () => {
    setChanges({});
    setSelectedTabId('about');
  };

  const handleConfirmButtonClick = async () => {
    if (!target || !editedTarget || !canSubmit) return;

    // Without success the fields stay as they are, to be confirmed again.
    const result = await editUser(objectDiff(editedTarget, target));

    if (!result.ok) return;
    setSavedChanges((prev) => ({ ...prev, ...changes }));
    setChanges({});
    setSelectedTabId('about');
  };

  const handleApplyFriendButtonClick = () => {
    openApplyFriend(user.userId, targetId);
  };

  const handleChatButtonClick = () => {
    openDirectMessage(targetId);
  };

  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setChanges((prev) => ({ ...prev, name: e.target.value }));
  };

  const handleGenderChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setChanges((prev) => ({ ...prev, gender: e.target.value as Types.User['gender'] }));
  };

  const handleCountryChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setChanges((prev) => ({ ...prev, country: e.target.value }));
  };

  const handleBirthYearChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setChanges((prev) => ({ ...prev, birthYear: toBirthField(e.target.value) }));
  };

  const handleBirthMonthChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setChanges((prev) => ({ ...prev, birthMonth: toBirthField(e.target.value) }));
  };

  const handleBirthDayChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setChanges((prev) => ({ ...prev, birthDay: toBirthField(e.target.value) }));
  };

  const handleSignatureChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setChanges((prev) => ({ ...prev, signature: e.target.value }));
  };

  const handleAboutChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setChanges((prev) => ({ ...prev, about: e.target.value }));
  };

  const handleServersViewChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setServersView(e.target.value as 'joined' | 'favorite');
  };

  const handleEmojiPickerClick = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const { left: x, top: y } = e.currentTarget.getBoundingClientRect();

    showEmojiPicker(x, y, 'left-top', e.currentTarget as HTMLElement, false, undefined, undefined, (_, full) => {
      signatureInputRef.current?.focus();
      document.execCommand('insertText', false, full as string);
    });
  };

  const handleMinimizeButtonClick = () => {
    ipc.window.minimize(id);
  };

  const handleCloseButtonClick = () => {
    ipc.popup.close(id);
  };

  useEffect(() => {
    if (!editedTarget) return;
    const { birthYear, birthMonth, birthDay } = editedTarget;
    if (birthDay === null) return;
    const daysInMonth = getDaysInMonth(editedTarget);
    if (birthDay > daysInMonth) setChanges((prev) => ({ ...prev, birthDay: daysInMonth }));

    if (birthYear !== null && birthMonth !== null && isFutureDate(birthYear, birthMonth, birthDay)) {
      setChanges((prev) => ({ ...prev, birthYear: currentYear, birthMonth: currentMonth, birthDay: currentDay }));
    }
  }, [editedTarget, currentYear, currentMonth, currentDay, isFutureDate]);

  const age = target ? getUserAge(target) : null;

  const renderTip = (lines: string[]) => (
    <div className="profile-tip">
      {lines.map((line) => (
        <div key={line}>{line}</div>
      ))}
    </div>
  );

  const renderServerList = (
    servers: Types.SharedServer[] | null | undefined,
    hiddenTipKey: `hidden-${ServerListName}-servers`,
    emptyTipKey: `no-${ServerListName}-servers`,
    renderDetails: (server: Types.SharedServer) => React.ReactNode,
  ) => {
    if (servers === undefined) return null;
    if (!servers) return renderTip(t(hiddenTipKey).split('\n'));
    if (!servers.length) return renderTip([t(emptyTipKey)]);

    return (
      <div className="grid grid-cols-2 gap-x-[5px] gap-y-[7px]">
        {servers.map((server) => (
          <ServerCard key={server.serverId} server={server} onServerSelect={handleServerSelect}>
            {renderDetails(server)}
          </ServerCard>
        ))}
      </div>
    );
  };

  const renderServerId = (server: Types.SharedServer) => (
    <>
      {isSelf && server.ownerId === targetId && server.properties.isOwned && <div className="shrink-0 w-[13px] h-[15px] mr-[5px] bg-[url('/icon_creator.png')] bg-contain" />}
      <div className="shrink-0 w-[12px] h-[12px] mr-[3px] bg-[url('/card/icon_id.jpg')]" />
      {server.specialId || server.displayId}
    </>
  );

  const renderServerRole = (server: Types.SharedServer) => (
    <>
      <div className={`permission-${target?.gender ?? 'male'} permission-lv-${server.properties.serverPermissionLevel}`} />
      <div className="shrink-0 w-[12px] h-[12px] mr-[2px] ml-auto bg-[url('/card/icon_contribu.png')]" />
      {server.properties.contribution}
    </>
  );

  return (
    <div className="popup-wrapper">
      <div
        data-draggable
        className="relative flex shrink-0 flex-col items-center w-full h-[255px] pt-[24px] text-text-inverse bg-[url('/im/wallpaper.png')] bg-no-repeat bg-position-[-1px_-1px] [-webkit-app-region:drag]"
      >
        <div className="absolute top-[6px] right-[7px] flex gap-[10px] [-webkit-app-region:no-drag]">
          <div
            className="w-[14px] h-[14px] cursor-pointer bg-no-repeat bg-position-[0_0] hover:bg-position-[-14px_0] active:bg-position-[-28px_0] bg-[url('/im/btn-min.png')]"
            onClick={handleMinimizeButtonClick}
          />
          <div
            className="w-[14px] h-[14px] cursor-pointer bg-no-repeat bg-position-[0_0] hover:bg-position-[-14px_0] active:bg-position-[-28px_0] bg-[url('/im/btn-close.png')]"
            onClick={handleCloseButtonClick}
          />
        </div>
        <div className={`profile-avatar -ml-px [-webkit-app-region:no-drag] ${isSelf ? 'own cursor-pointer' : ''}`} onClick={handleAvatarClick}>
          {target && <Image src={target.avatarUrl || DEFAULT_USER_AVATAR_URL} alt="user_avatar" width={71} height={71} loading="lazy" draggable="false" />}
        </div>
        <div className="flex shrink-0 gap-[3px] items-center max-w-full h-[27px] px-[20px] mt-[3px]">
          <p className="min-w-0 truncate text-[19px] leading-[27px] cursor-text select-text [-webkit-app-region:no-drag]">{target?.name}</p>
          {target && target.vip > 0 && <div className={`vip-icon vip-${target.vip}`} />}
          {target && <LevelIcon level={target.level} xp={target.xp} requiredXp={target.requiredXp} />}
          {target?.isVerified ? (
            <div
              className="shrink-0 w-[17px] h-[16px] [image-rendering:auto] bg-[url('/official.svg')] bg-no-repeat bg-center bg-cover"
              aria-label={t('is-official')}
              data-tooltip={t('is-official')}
            />
          ) : null}
        </div>
        <p className="shrink-0 leading-[18px] cursor-pointer select-text [-webkit-app-region:no-drag]" onClick={handleAccountTextClick}>
          {target ? `@${target.displayId}` : '\u00a0'}
        </p>
        <p className="shrink-0 leading-[20px] pl-[10px] whitespace-pre [-webkit-app-region:no-drag]">
          {target ? [t(target.gender.toLowerCase()), ...(age === null ? [] : [age]), t(target.country, { ns: 'country' })].join(' . ') : '\u00a0'}
        </p>
        <div className="flex shrink-0 items-center justify-center w-[420px] h-[28px]">
          <p className="max-w-full line-clamp-2 leading-[14px] text-center wrap-anywhere cursor-text select-text [-webkit-app-region:no-drag]" data-tooltip={target?.signature}>
            {target?.signature}
          </p>
        </div>
        <div className="absolute bottom-0 flex w-full [-webkit-app-region:no-drag]" role="tablist">
          <button
            type="button"
            role="tab"
            className="profile-tab before:w-[13px] before:h-[14px] before:bg-[url('/im/icon-about.png')]"
            aria-selected={isAboutTab || isEditTab}
            disabled={isEditTab}
            onClick={handleAboutTabClick}
          >
            <span className="truncate">{t('about-me')}</span>
          </button>
          <button
            type="button"
            role="tab"
            className="profile-tab before:w-[18px] before:h-[14px] before:bg-[url('/im/icon-group.png')]"
            aria-selected={isServersTab}
            disabled={isEditTab}
            onClick={handleServersTabClick}
          >
            <span className="truncate">{t('servers')}</span>
          </button>
          <button type="button" role="tab" className="profile-tab unavailable before:w-[16px] before:h-[14px] before:bg-[url('/im/icon_profile_song.png')]" aria-selected={false} disabled>
            <span className="truncate">{t('songs')}</span>
          </button>
        </div>
      </div>
      <div className="profile-buttons" style={isSelf && !isServersTab ? {} : { display: 'none' }}>
        {isEditTab ? (
          <>
            <div className={`button button-primary ${!canSubmit ? 'disabled' : ''}`} onClick={handleConfirmButtonClick}>
              {t('confirm')}
            </div>
            <div className="button button-silver" onClick={handleCancelButtonClick}>
              {t('cancel')}
            </div>
          </>
        ) : (
          <div className={`button button-silver ${target ? '' : 'disabled'}`} onClick={handleEditProfileButtonClick}>
            {t('edit-profile')}
          </div>
        )}
      </div>
      <div className="profile-page" style={isAboutTab ? {} : { display: 'none' }}>
        {target?.about && (
          <div className="flex gap-[10px] px-px py-[17px] pb-[20px] mb-[3px] leading-[19px] text-text-color-quinary border-b border-profile-card-border before:shrink-0 before:w-[23px] before:h-[19px] before:content-[''] before:bg-[url('/card/bg_left_quote.png')] after:shrink-0 after:self-end after:w-[23px] after:h-[19px] after:content-[''] after:bg-[url('/card/bg_right_quote.png')]">
            <div className="flex-1 min-w-0 text-center whitespace-pre-wrap wrap-anywhere cursor-text select-text">{target.about}</div>
          </div>
        )}
        <div className="profile-title">{t('recent-servers')}</div>
        {/* The two rows that the groups can take are always free, so the badges below stay where they are. */}
        <div className="min-h-[103px]">{renderServerList(recentServers, 'hidden-recent-servers', 'no-recent-servers', renderServerId)}</div>
        <div className="profile-title">{t('recent-earned')}</div>
        <BadgeRow badges={target?.badges ?? []} />
      </div>
      <div className="profile-page" style={isServersTab ? {} : { display: 'none' }}>
        <div className="flex mt-[8px] mb-[13px]">
          <div className="relative flex max-w-full after:absolute after:top-[5px] after:right-0 after:w-[7px] after:h-[8px] after:pointer-events-none after:content-[''] after:bg-[url('/card/icon_arrow_down.png')]">
            <select
              className="max-w-full h-[18px] pr-[14px] text-text-color-secondary appearance-none field-sizing-content cursor-pointer"
              aria-label={t('servers')}
              value={serversView}
              onChange={handleServersViewChange}
            >
              <option value="joined">{t('joined-servers')}</option>
              <option value="favorite">{t('favorited-servers')}</option>
            </select>
          </div>
        </div>
        {isJoinedView
          ? renderServerList(joinedServers, 'hidden-joined-servers', 'no-joined-servers', renderServerRole)
          : renderServerList(favoriteServers, 'hidden-favorite-servers', 'no-favorite-servers', renderServerRole)}
      </div>
      {editedTarget && (
        <div className="flex-1 min-h-0 px-[19px] pt-[5px] pb-[10px] overflow-x-hidden overflow-y-auto bg-card-background" style={isEditTab ? {} : { display: 'none' }}>
          <div className="grid grid-cols-[190px_190px] gap-x-[20px] gap-y-[18px] leading-[20px] text-text-color-secondary">
            <label className="profile-field">
              <span>{t('nickname')}</span>
              <input name="name" type="text" className="field" value={editedTarget.name} maxLength={USER_NAME_MAX_LENGTH} onChange={handleNameChange} />
            </label>
            <label className="profile-field">
              <span>{t('gender')}</span>
              <div className="select-box">
                <select value={editedTarget.gender} onChange={handleGenderChange}>
                  <option value="male">{t('male')}</option>
                  <option value="female">{t('female')}</option>
                </select>
              </div>
            </label>
            <label className="profile-field">
              <span>{t('country')}</span>
              <div className="select-box">
                <select value={editedTarget.country} onChange={handleCountryChange}>
                  {/* Without it the browser would show the first country as if it had been chosen. */}
                  {!countries.includes(editedTarget.country) && (
                    <option value={editedTarget.country} hidden={!editedTarget.country}>
                      {t(editedTarget.country, { ns: 'country' })}
                    </option>
                  )}
                  {countries.map((country) => (
                    <option key={country} value={country}>
                      {t(country, { ns: 'country' })}
                    </option>
                  ))}
                </select>
              </div>
            </label>
            <div className="profile-field">
              <span>{t('birthdate')}</span>
              <div className="flex gap-[3px]">
                <div className="select-box flex-[78]">
                  <select id="birthYear" value={editedTarget.birthYear ?? ''} onChange={handleBirthYearChange}>
                    <option value="" />
                    {yearOptions.map((year) => (
                      <option key={year} value={year} disabled={year > currentYear}>
                        {year}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="select-box flex-[53]">
                  <select id="birthMonth" value={editedTarget.birthMonth ?? ''} onChange={handleBirthMonthChange}>
                    <option value="" />
                    {monthOptions.map((month) => (
                      <option key={month} value={month} disabled={editedTarget.birthYear === currentYear && month > currentMonth}>
                        {month.toString().padStart(2, '0')}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="select-box flex-[51]">
                  <select id="birthDay" value={editedTarget.birthDay ?? ''} onChange={handleBirthDayChange}>
                    <option value="" />
                    {dayOptions.map((day) => (
                      <option key={day} value={day} disabled={editedTarget.birthYear === currentYear && editedTarget.birthMonth === currentMonth && day > currentDay}>
                        {day.toString().padStart(2, '0')}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
            <div className="profile-field col-span-2">
              <label htmlFor="signature">{t('signature')}</label>
              <div className="relative flex items-center">
                <input
                  ref={signatureInputRef}
                  id="signature"
                  name="signature"
                  type="text"
                  className="field h-[30px] pr-[28px]"
                  value={editedTarget.signature}
                  maxLength={USER_SIGNATURE_MAX_LENGTH}
                  onChange={handleSignatureChange}
                />
                <div
                  className="absolute right-[5px] w-[18px] h-[18px] cursor-pointer bg-[url('/channel/FaceButton.png')] bg-no-repeat bg-position-[0_0] hover:bg-position-[-18px_0] active:bg-position-[-36px_0]"
                  onMouseDown={handleEmojiPickerClick}
                />
              </div>
            </div>
            <label className="profile-field col-span-2">
              <span>{t('about-me')}</span>
              <textarea
                name="about"
                className="text-box h-[51px] leading-[16px] bg-card-background border-profile-line"
                value={editedTarget.about}
                maxLength={USER_ABOUT_MAX_LENGTH}
                onChange={handleAboutChange}
              />
            </label>
          </div>
        </div>
      )}
      <div className="profile-footer">
        {!isFriend && !isSelf && !relation?.isBlocked && (
          <div className="button button-success" onClick={handleApplyFriendButtonClick}>
            {t('apply-friend')}
          </div>
        )}
        {!isSelf && (
          <div className="button button-silver" onClick={handleChatButtonClick}>
            {t('chat')}
          </div>
        )}
        <div className="button button-silver" onClick={handleCloseButtonClick}>
          {t('close')}
        </div>
      </div>
    </div>
  );
});

UserInfoPopup.displayName = 'UserInfoPopup';

export default UserInfoPopup;
