import React from 'react';
import { shallowEqual } from 'react-redux';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';

import { rejectAllFriendApplication, openApproveFriend, openDirectMessage, openUserInfo, rejectFriendApplication } from '@/actions';

import { useAppSelector } from '@/hooks/useStore';

import RequestList from '@/components/features/request-list';
import RequestItem from '@/components/features/request-list/RequestItem';

import { DEFAULT_USER_AVATAR_URL } from '@/constants';

interface FriendApplicationItemProps {
  application: Types.FriendApplication;
}

const FriendApplicationItem: React.FC<FriendApplicationItemProps> = React.memo(({ application }) => {
  const { t } = useTranslation();
  const { sender } = application;

  const handleSenderAvatarClick = () => {
    openUserInfo(sender.userId);
  };

  const handleAcceptButtonClick = () => {
    openApproveFriend(sender.userId);
  };

  const handleRejectButtonClick = () => {
    rejectFriendApplication(sender.userId, sender.name);
  };

  const handleDirectMessageButtonClick = () => {
    openDirectMessage(sender.userId);
  };

  return (
    <RequestItem
      avatarUrl={sender.avatarUrl || DEFAULT_USER_AVATAR_URL}
      name={sender.name}
      account={sender.displayId}
      sentAt={application.sentAt}
      content={t('request-to-add-you-as-a-friend')}
      noteTitle={t('note')}
      note={application.description}
      onAvatarClick={handleSenderAvatarClick}
      onAccept={handleAcceptButtonClick}
      onReject={handleRejectButtonClick}
    >
      <button
        type="button"
        className="w-[30px] h-[28px] cursor-pointer bg-transparent bg-[url('/icon_notice_chat.png')] bg-position-[0_0] border-none hover:bg-position-[-30px_0] active:bg-position-[-60px_0]"
        aria-label={t('chat')}
        onClick={handleDirectMessageButtonClick}
      />
    </RequestItem>
  );
});

FriendApplicationItem.displayName = 'FriendApplicationItem';

const FriendVerificationPopup: React.FC = React.memo(() => {
  const friendApplications = useAppSelector((state) => state.friendApplications.data, shallowEqual);

  const handleRejectAllButtonClick = () => {
    rejectAllFriendApplication(friendApplications);
  };

  return (
    <RequestList count={friendApplications.length} onRejectAll={handleRejectAllButtonClick}>
      {friendApplications.map((application) => (
        <FriendApplicationItem key={application.sender.userId} application={application} />
      ))}
    </RequestList>
  );
});

FriendVerificationPopup.displayName = 'FriendVerificationPopup';

export default FriendVerificationPopup;
