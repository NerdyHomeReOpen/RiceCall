import React, { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import Image from 'next/image';

import type * as Types from '@/types';

import * as ipc from '@/main/ipc';

import { openAlertDialog, openImageCropper } from '@/actions';

import { DEFAULT_SERVER_AVATAR_URL, MAX_FILE_SIZE } from '@/constants';

import { SERVER_SLOGAN_MAX_LENGTH } from '@/shared/limits';

import { Env } from '@/utils/env';
import { showFailure } from '@/utils/show-failure';

interface ServerInfoPageProps {
  isVisible: boolean;
  server: Types.Server;
  isReadOnly: boolean;
  onServerChange: (update: Partial<Types.Server>) => void;
}

const ServerInfoPage: React.FC<ServerInfoPageProps> = React.memo(({ isVisible, server, isReadOnly, onServerChange }) => {
  const { t } = useTranslation();
  const isUploadingRef = useRef<boolean>(false);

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
            onServerChange({ avatar: imageName, avatarUrl: imageUrl });
          }

          isUploadingRef.current = false;
        });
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

  return (
    <div className="popup-content" style={isVisible ? {} : { display: 'none' }}>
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
  );
});

ServerInfoPage.displayName = 'ServerInfoPage';

export default ServerInfoPage;
