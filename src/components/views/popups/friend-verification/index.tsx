import React from 'react';
import { shallowEqual } from 'react-redux';
import { useTranslation } from 'react-i18next';
import Image from 'next/image';

import type * as Types from '@/types';

import { rejectAllFriendApplication, openApproveFriend, openDirectMessage, openUserInfo, rejectFriendApplication } from '@/actions';

import { useAppSelector } from '@/hooks/useStore';

import { getFormatTimestamp, getFormatTimeDiff } from '@/utils/language';

import { DEFAULT_USER_AVATAR_URL } from '@/constants';

interface FriendApplicationItemProps {
  application: Types.FriendApplication;
}

const FriendApplicationItem: React.FC<FriendApplicationItemProps> = React.memo(({ application }) => {
  const { t } = useTranslation();

  const handleSenderAvatarClick = () => {
    openUserInfo(application.sender.userId);
  };

  const handleAcceptButtonClick = () => {
    openApproveFriend(application.sender.userId);
  };

  const handleRejectButtonClick = () => {
    rejectFriendApplication(application.sender.userId, application.sender.name);
  };

  const handleDirectMessageButtonClick = () => {
    openDirectMessage(application.sender.userId);
  };

  return (
    <div className="flex justify-center w-full">
      <div className="relative w-[40px] h-[40px] mr-[15px] cursor-pointer" onClick={handleSenderAvatarClick}>
        <Image src={application.sender.avatarUrl || DEFAULT_USER_AVATAR_URL} alt="sender_avatar" width={40} height={40} loading="lazy" draggable="false" />
      </div>
      <div className="flex-1">
        <div className="flex items-center justify-between">
          <div className="font-bold">{application.sender.name}</div>
          <div className="text-text-color-quaternary" title={getFormatTimestamp(application.sentAt)}>
            {getFormatTimeDiff(application.sentAt)}
          </div>
        </div>
        <div className="flex flex-row items-start justify-between h-[80px] p-[2px] bg-background-secondary border border-border">
          <div className="col">
            <div className="flex overflow-y-auto text-text-color-quaternary break-all">{t('request-to-add-you-as-a-friend')}</div>
            <div className="flex overflow-y-auto text-text-color-quaternary break-all">
              {t('note')}: {application.description}
            </div>
          </div>
          <div className="row self-end">
            <div className="flex items-center justify-end min-w-max h-[28px] cursor-pointer">
              <div className="flex items-center justify-center h-[23px] p-[3px] mb-[2px] bg-background border border-border hover:bg-hover active:bg-selected" onClick={handleAcceptButtonClick}>
                {t('accept')}
              </div>
              <div className="flex items-center justify-center h-[23px] p-[3px] mb-[2px] bg-background border border-border hover:bg-hover active:bg-selected" onClick={handleRejectButtonClick}>
                {t('reject')}
              </div>
            </div>
            <div className="w-[30px] h-[28px] cursor-pointer" onClick={handleDirectMessageButtonClick}>
              <div className="w-full h-full bg-[url('/icon_notice_chat.svg')] bg-position-[0_0] bg-auto hover:bg-position-[-30px_0] active:bg-position-[-60px_0]" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});

FriendApplicationItem.displayName = 'FriendApplicationItem';

const FriendVerificationPopup: React.FC = React.memo(() => {
  const { t } = useTranslation();
  const friendApplications = useAppSelector((state) => state.friendApplications.data, shallowEqual);

  const handleRejectAllButtonClick = () => {
    rejectAllFriendApplication(friendApplications);
  };

  return (
    <div className="popup-wrapper" tabIndex={0}>
      <div className="popup-body flex-col">
        <div className="z-1 flex justify-between w-full p-[10px]">
          <div>
            {t('unprocessed')}
            <span>({friendApplications.length})</span>
          </div>
          <div className="cursor-pointer hover:text-text-color-quaternary active:text-text-color-senary" onClick={handleRejectAllButtonClick}>
            {t('reject-all')}
          </div>
        </div>
        <div className="flex flex-col gap-[5px] items-center justify-start w-full h-auto p-[15px] overflow-y-scroll">
          {friendApplications.map((application) => (
            <FriendApplicationItem key={application.sender.userId} application={application} />
          ))}
        </div>
      </div>
    </div>
  );
});

FriendVerificationPopup.displayName = 'FriendVerificationPopup';

export default FriendVerificationPopup;
