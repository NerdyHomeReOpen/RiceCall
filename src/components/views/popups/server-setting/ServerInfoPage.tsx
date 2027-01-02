import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Image from 'next/image';

import type * as Types from '@/types';

import * as ipc from '@/main/ipc';

import { openAlertDialog, openImageCropper } from '@/actions';

import { DEFAULT_SERVER_AVATAR_URL } from '@/constants';

import { IMAGE_MAX_SIZE_BYTES, SERVER_DESCRIPTION_MAX_LENGTH, SERVER_NAME_MAX_LENGTH, SERVER_SLOGAN_MAX_LENGTH } from '@/shared/limits';

import { Env } from '@/utils/env';
import { showFailure } from '@/utils/show-failure';

// How much of the end of the address always shows: the ID of the group.
const LINK_END_LENGTH = 12;

const COPIED_DURATION_MS = 2000;

interface ServerInfoPageProps {
  isVisible: boolean;
  serverId: Types.Server['serverId'];
  server: Types.Server | null | undefined;
  isReadOnly: boolean;
  isUploading: boolean;
  onUploadingChange: (isUploading: boolean) => void;
  onServerChange: (update: Partial<Types.Server>) => void;
}

const ServerInfoPage: React.FC<ServerInfoPageProps> = React.memo(({ isVisible, serverId, server, isReadOnly, isUploading, onUploadingChange, onServerChange }) => {
  const { t } = useTranslation();
  const [isLinkCopied, setIsLinkCopied] = useState<boolean>(false);
  const serverLink = server ? `${Env.get().WEBSITE_PUBLIC_URL}/join?serverDisplayId=${server.specialId || server.displayId}` : '';

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || isUploading) return;

    openImageCropper(file, async (imageUint8Array) => {
      if (imageUint8Array.length > IMAGE_MAX_SIZE_BYTES) {
        openAlertDialog('image-too-large', {}, () => {});
        return;
      }

      onUploadingChange(true);

      ipc.api.uploadImage({ folder: 'server', imageName: serverId, imageUint8Array }).then((result) => {
        if (!result.ok) {
          showFailure(result.error);
        } else if (result.data) {
          const { imageName, imageUrl } = result.data;
          onServerChange({ avatar: imageName, avatarUrl: imageUrl });
        }

        onUploadingChange(false);
      });
    });
  };

  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onServerChange({ name: e.target.value });
  };

  const handleSloganChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onServerChange({ slogan: e.target.value });
  };

  const handleTypeChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    onServerChange({ type: e.target.value as Types.Server['type'] });
  };

  const handleDescriptionChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    onServerChange({ description: e.target.value });
  };

  const handleCopyLinkClick = () => {
    navigator.clipboard.writeText(serverLink).then(() => setIsLinkCopied(true));
  };

  useEffect(() => {
    if (!isLinkCopied) return;
    const timer = setTimeout(() => setIsLinkCopied(false), COPIED_DURATION_MS);
    return () => clearTimeout(timer);
  }, [isLinkCopied]);

  return (
    <div className="setting-page pt-[10px] pr-[17px] pl-[17px]" inert={!server} style={isVisible ? {} : { display: 'none' }}>
      <div className="flex shrink-0 gap-[10px] min-h-[109px]">
        <div className="flex flex-col w-[285px]">
          <div className="flex gap-[10px] items-end">
            <div className="flex flex-1 flex-col min-w-0">
              <div className="setting-label">{t('name')}</div>
              <input name="name" type="text" className="field h-[23px]" value={server?.name ?? ''} maxLength={SERVER_NAME_MAX_LENGTH} onChange={handleNameChange} readOnly={isReadOnly} />
            </div>
            <div className="flex shrink-0 flex-col w-[90px] pr-[10px]">
              <div className="setting-label">{t('id')}</div>
              <input name="server-display-id" type="text" className="field h-[23px]" value={server ? server.specialId || server.displayId : ''} readOnly />
            </div>
          </div>
          <div className="setting-label mt-[5px]">{t('slogan')}</div>
          <input name="slogan" type="text" className="field w-[275px] h-[25px]" value={server?.slogan ?? ''} maxLength={SERVER_SLOGAN_MAX_LENGTH} onChange={handleSloganChange} readOnly={isReadOnly} />
        </div>
        <div className="shrink-0 w-[104px] h-[104px] p-px border border-setting-avatar-border">
          {server && <Image src={server.avatarUrl || DEFAULT_SERVER_AVATAR_URL} alt="server_avatar" width={100} height={100} loading="lazy" draggable="false" />}
        </div>
      </div>
      <div className="flex shrink-0 items-end justify-between w-[392px] min-h-[25px]">
        <div className="setting-label">{t('type')}</div>
        <input name="avatar" type="file" id="avatar-upload" className="hidden" accept="image/png, image/jpg, image/jpeg, image/webp, image/gif" onChange={handleImageChange} />
        {!isReadOnly && (
          <label htmlFor="avatar-upload" className="button min-w-[90px] h-[24px] mb-px">
            {t('change-avatar')}
          </label>
        )}
      </div>
      <div className="select-box shrink-0 w-[110px] mb-[2px]">
        <select name="type" className="h-[24px]" value={server?.type ?? ''} onChange={handleTypeChange} datatype={isReadOnly ? 'read-only' : ''}>
          {/* Without it the browser would show the first type as if it had been chosen. */}
          {!server && <option value="" hidden />}
          <option value="other">{t('other')}</option>
          <option value="game">{t('game')}</option>
          <option value="entertainment">{t('entertainment')}</option>
        </select>
      </div>
      <div className="flex shrink-0 gap-[30px] items-end">
        <div className="flex shrink-0 flex-col w-[80px]">
          <div className="setting-label">{t('level')}</div>
          <input name="level" type="text" className="field h-[23px]" value={server?.level ?? ''} readOnly />
        </div>
        <div className="flex shrink-0 flex-col min-w-[136px]">
          <div className="setting-label">{t('create-at')}</div>
          <input name="created-at" type="text" className="field h-[23px] px-[3px] [field-sizing:content]" value={server ? new Date(server.foundedAt).toLocaleString() : ''} readOnly />
        </div>
        <div className="flex shrink-0 flex-col w-[100px]">
          <div className="setting-label">
            {t('wealth')}
            <div className="shrink-0 w-[16px] h-[16px] ml-[6px] bg-[url('/golden_pea.png')] bg-cover" />
          </div>
          <input name="wealth" type="text" className="field h-[23px]" value={server?.wealth ?? ''} readOnly />
        </div>
      </div>
      <div className="flex shrink-0 items-center mt-[7px]">
        <div className="setting-label">{t('server-link')}</div>
        {/* An address that is too long loses its middle: its first part is cut, and the ID of the group behind it stays. */}
        <div className="flex min-w-0 px-[3px] leading-[15px] whitespace-nowrap" data-tooltip={serverLink}>
          <div className="truncate">{serverLink.slice(0, -LINK_END_LENGTH)}</div>
          <div>{serverLink.slice(-LINK_END_LENGTH)}</div>
        </div>
        <div className="link-text shrink-0 px-[3px] ml-[10px] leading-[15px] text-text-popup-link" onClick={handleCopyLinkClick}>
          {isLinkCopied ? t('copied') : t('copy')}
        </div>
      </div>
      <div className="setting-label">{t('description')}</div>
      <textarea
        name="description"
        className="field shrink-0 w-[378px] h-[40px] px-[4px] py-[2px] resize-none"
        value={server?.description ?? ''}
        maxLength={SERVER_DESCRIPTION_MAX_LENGTH}
        onChange={handleDescriptionChange}
        readOnly={isReadOnly}
      />
      <div className="setting-label disabled mt-[8px]">{t('share-server')}</div>
    </div>
  );
});

ServerInfoPage.displayName = 'ServerInfoPage';

export default ServerInfoPage;
