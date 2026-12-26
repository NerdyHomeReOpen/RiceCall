import React, { useRef, useState } from 'react';
import { shallowEqual } from 'react-redux';
import { useTranslation } from 'react-i18next';
import Image from 'next/image';

import type * as Types from '@/types';

import * as ipc from '@/main/ipc';

import { createServer, openImageCropper, openAlertDialog } from '@/actions';

import { MAX_FILE_SIZE, SERVER_TYPES, DEFAULT_SERVER_AVATAR_URL } from '@/constants';

import { SERVER_SLOGAN_MAX_LENGTH, getOwnedServerMaxCount } from '@/shared/limits';

import { usePopupSubmit } from '@/hooks/usePopupSubmit';
import { useAppSelector } from '@/hooks/useStore';

import { getDefaultServer } from '@/utils/default';
import { showFailure } from '@/utils/show-failure';

type CreateServerPopupProps = Types.PopupProps<'createServer'>;

const CreateServerPopup: React.FC<CreateServerPopupProps> = React.memo(({ id }) => {
  const { t } = useTranslation();
  const submitAndClose = usePopupSubmit(id);

  const user = useAppSelector(
    (state) => ({
      level: state.user.data.level,
    }),
    shallowEqual,
  );

  const servers = useAppSelector((state) => state.servers.data, shallowEqual);
  const isUploadingRef = useRef<boolean>(false);
  const [section, setSection] = useState<number>(0);
  const [serverType, setServerType] = useState<Types.Server['type']>(getDefaultServer().type);
  const [serverName, setServerName] = useState<Types.Server['name']>(getDefaultServer().name);
  const [serverSlogan, setServerSlogan] = useState<Types.Server['slogan']>(getDefaultServer().slogan);
  const [serverAvatar, setServerAvatar] = useState<Types.Server['avatar']>(getDefaultServer().avatar);
  const [serverAvatarUrl, setServerAvatarUrl] = useState<Types.Server['avatarUrl']>(getDefaultServer().avatarUrl);
  const ownedServerCount = servers.filter((s) => s.properties.isOwned).length;
  const remainingServers = Math.max(0, getOwnedServerMaxCount(user.level) - ownedServerCount);
  const canSubmit = remainingServers > 0 && serverName.trim().length > 0;

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const image = e.target.files?.[0];
    if (!image || isUploadingRef.current) return;

    image.arrayBuffer().then((arrayBuffer) => {
      openImageCropper(new Uint8Array(arrayBuffer), async (imageUint8Array) => {
        isUploadingRef.current = true;

        if (imageUint8Array.length > MAX_FILE_SIZE) {
          openAlertDialog(t('image-too-large', { '0': '5MB' }), () => {});
          isUploadingRef.current = false;
          return;
        }

        ipc.api.uploadImage({ folder: 'server', imageName: serverAvatar, imageUint8Array }).then((result) => {
          if (!result.ok) {
            showFailure(result.error);
          } else if (result.data) {
            setServerAvatar(result.data.imageName);
            setServerAvatarUrl(result.data.imageUrl);
          }

          isUploadingRef.current = false;
        });
      });
    });
  };

  const handleServerNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setServerName(e.target.value);
  };

  const handleServerSloganChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setServerSlogan(e.target.value);
  };

  const handlePreviousButtonClick = () => {
    setSection(0);
  };

  const handleConfirmButtonClick = () => {
    if (!canSubmit) return;
    submitAndClose(() => createServer({ name: serverName, avatar: serverAvatar, avatarUrl: serverAvatarUrl, slogan: serverSlogan, type: serverType }));
  };

  const handleCloseButtonClick = () => {
    ipc.popup.close(id);
  };

  return (
    <>
      <div className="popup-wrapper" style={section === 0 ? {} : { display: 'none' }}>
        <div className="popup-tabs">
          <div className="popup-tab active">{t('select-server-type')}</div>
          <div className="popup-tab">{t('fill-info')}</div>
        </div>
        <div className="popup-body">
          <div className="flex flex-col justify-center w-full h-full p-[15px]">
            <div className="p-[8px] mb-[15px] text-[12px] text-text-color-quaternary bg-notification-toaster-background border border-notification-toaster-border">
              {t('remaining-server', { '0': remainingServers.toString() })}
            </div>
            <div className="font-bold text-text-color-quaternary">{t('please-select-server-type')}</div>
            <div className="flex flex-col gap-[10px] items-center p-[30px]">
              {SERVER_TYPES.map((type) => (
                <div
                  key={type.value}
                  className="w-1/2 p-[10px] text-center cursor-pointer bg-button-background border border-border rounded-[4px] hover:bg-hover active:bg-selected"
                  onClick={() => {
                    setServerType(type.value as Types.Server['type']);
                    setSection(1);
                  }}
                >
                  {t(type.translationKey)}
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="popup-footer">
          <div className="button" onClick={handleCloseButtonClick}>
            {t('cancel')}
          </div>
        </div>
      </div>
      <div className="popup-wrapper" style={section === 1 ? {} : { display: 'none' }}>
        <div className="popup-tabs">
          <div className="popup-tab">{t('select-server-type')}</div>
          <div className="popup-tab active">{t('fill-info')}</div>
        </div>
        <div className="popup-body">
          <div className="flex flex-col justify-evenly w-full h-full p-[15px]">
            <div className="flex flex-col items-center justify-center w-full h-auto">
              <div className="relative w-[100px] h-[100px]">
                <Image src={serverAvatarUrl || DEFAULT_SERVER_AVATAR_URL} alt="server_avatar" width={100} height={100} loading="lazy" draggable="false" />
              </div>
              <input name="avatar" type="file" id="avatar-upload" className="hidden" accept="image/png, image/jpg, image/jpeg, image/webp, image/gif" onChange={handleImageChange} />
              <label htmlFor="avatar-upload" className="button mt-[10px]">
                {t('upload-avatar')}
              </label>
            </div>
            <div className="col">
              <div className="input-box row">
                <div className="label w-[100px]">{t('server-type')}</div>
                <input name="type" type="text" disabled value={t(serverType as keyof typeof t)} />
              </div>
              <div className="input-box row">
                <div className="label w-[100px]">{t('server-name')}</div>
                <input name="server-name" type="text" placeholder={t('server-name-placeholder')} maxLength={32} onChange={handleServerNameChange} />
              </div>
              <div className="input-box row">
                <div className="label w-[100px]">{t('server-slogan')}</div>
                <input name="server-slogan" type="text" placeholder={t('server-slogan-placeholder')} maxLength={SERVER_SLOGAN_MAX_LENGTH} onChange={handleServerSloganChange} />
              </div>
            </div>
          </div>
        </div>
        <div className="popup-footer">
          <div className="button" onClick={handlePreviousButtonClick}>
            {t('previous')}
          </div>
          <div className={`button ${!canSubmit ? 'disabled' : ''}`} onClick={handleConfirmButtonClick}>
            {t('confirm')}
          </div>
          <div className="button" onClick={handleCloseButtonClick}>
            {t('cancel')}
          </div>
        </div>
      </div>
    </>
  );
});

CreateServerPopup.displayName = 'CreateServerPopup';

export default CreateServerPopup;
