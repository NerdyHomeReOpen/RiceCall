import React from 'react';
import { useTranslation } from 'react-i18next';
import Image from 'next/image';

import type * as Types from '@/types';

import { openUserInfo } from '@/actions';

import { getFormatTimeDiff } from '@/utils/language';

import { DEFAULT_USER_AVATAR_URL } from '@/constants';

interface FriendActivityProps {
  friendActivity: Types.MyFriendActivity;
}

const FriendActivity: React.FC<FriendActivityProps> = React.memo(({ friendActivity }) => {
  // getFormatTimeDiff does not draw this again in another language by itself.
  useTranslation();

  const hasVip = friendActivity.user.vip > 0;

  const handleUserNameClick = () => {
    openUserInfo(friendActivity.user.userId);
  };

  return (
    <div className="flex shrink-0 gap-[10px] pt-[9px] pr-[8px] pb-[6px] pl-[10px] leading-[16px] border-0 border-b border-dotted border-b-friend-activity-line last:border-b-0">
      <div className="shrink-0 w-[30px] h-[30px]">
        <Image src={friendActivity.user.avatarUrl || DEFAULT_USER_AVATAR_URL} alt="friend_avatar" width={30} height={30} loading="lazy" draggable="false" />
      </div>
      <div className="flex flex-1 flex-col gap-[2px] min-w-0">
        <div className="flex gap-[3px] items-center h-[16px]">
          {hasVip && <div className={`vip-icon vip-${friendActivity.user.vip} shrink-0`} />}
          <div className="truncate text-text-username cursor-pointer hover:underline" onClick={handleUserNameClick}>
            {friendActivity.user.name}
          </div>
          <div className="shrink-0 ml-auto text-text-color-quinary">{getFormatTimeDiff(friendActivity.occurredAt)}</div>
        </div>
        <div className="min-h-[16px] text-text-color-quaternary select-text wrap-anywhere">{friendActivity.content}</div>
      </div>
    </div>
  );
});

FriendActivity.displayName = 'FriendActivity';

export default FriendActivity;
