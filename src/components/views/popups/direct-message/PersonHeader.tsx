import React from 'react';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';

import { openApplyFriend, blockUser, unblockUser } from '@/actions';

import { Env } from '@/utils/env';

import WindowButtons from './WindowButtons';

interface PersonHeaderProps {
  id: string;
  userId: Types.User['userId'];
  targetId: Types.User['userId'];
  target: Types.User | null | undefined;
  isFriend: boolean;
  isBlocked: boolean;
  isSending: boolean;
  onFileButtonClick: () => void;
}

const BUTTON_CLASS = 'tool-button px-0 bg-no-repeat bg-center disabled:opacity-50 [-webkit-app-region:no-drag]';

const PersonHeader: React.FC<PersonHeaderProps> = React.memo(({ id, userId, targetId, target, isFriend, isBlocked, isSending, onFileButtonClick }) => {
  const { t } = useTranslation();

  const handleApplyFriendButtonClick = () => {
    openApplyFriend(userId, targetId);
  };

  const handleBlockUserButtonClick = () => {
    if (target) blockUser(targetId, target.name);
  };

  const handleUnblockUserButtonClick = () => {
    if (target) unblockUser(targetId, target.name);
  };

  const handleReportButtonClick = () => {
    window.open(`${Env.get().WEBSITE_PUBLIC_URL}/report?type=user&id=${encodeURIComponent(targetId)}`, '_blank');
  };

  const buttonSize = isFriend ? 'w-[34px] h-[34px]' : 'w-[32px] h-[32px]';

  return (
    <header
      className="relative flex shrink-0 gap-[2px] items-start h-[90px] pt-[8px] pl-[10px] overflow-hidden text-title-color bg-main-color bg-(image:--header-image) bg-no-repeat bg-position-[0_0] bg-cover [-webkit-app-region:drag]"
      data-draggable
    >
      <div className="shrink-0 w-[14px] h-[14px] mt-[6px] bg-[url('/im/chat.png')] bg-no-repeat" />
      <div className="flex-1 min-w-0">
        <h1 className="h-[23px] mr-[84px] truncate text-[14px] font-bold leading-[23px]">{target?.name}</h1>
        <div className="h-[22px] mr-[10px] truncate leading-[22px]">{target?.signature}</div>
        <div className="flex gap-[5px]">
          <div className={`flex gap-[5px] ${isFriend ? 'w-[115px]' : 'w-[73px]'}`}>
            {isFriend ? (
              <button
                type="button"
                className={`${BUTTON_CLASS} ${buttonSize} bg-[url('/im/Fileshare.png')]`}
                aria-label={t('send-file')}
                data-tooltip={t('send-file')}
                disabled={isSending}
                onClick={onFileButtonClick}
              />
            ) : (
              <button
                type="button"
                className={`${BUTTON_CLASS} ${buttonSize} bg-[url('/im/AddContact.png')]`}
                aria-label={t('add-friend')}
                data-tooltip={t('add-friend')}
                disabled={!target || isBlocked}
                onClick={handleApplyFriendButtonClick}
              />
            )}
            {isBlocked ? (
              <button
                type="button"
                className={`${BUTTON_CLASS} ${buttonSize} bg-[url('/im/UnblockUser.PNG')]`}
                aria-label={t('unblock')}
                data-tooltip={t('unblock')}
                disabled={!target}
                onClick={handleUnblockUserButtonClick}
              />
            ) : (
              <button
                type="button"
                className={`${BUTTON_CLASS} ${buttonSize} ${isFriend ? "bg-[url('/im/BlockUser.png')]" : "bg-[url('/im/blacklist.png')]"}`}
                aria-label={t('block')}
                data-tooltip={t('block')}
                disabled={!target}
                onClick={handleBlockUserButtonClick}
              />
            )}
            {isFriend && (
              <button type="button" className={`${BUTTON_CLASS} ${buttonSize} bg-[url('/im/InviteTempGroup.png')]`} aria-label={t('temporary-chat')} data-tooltip={t('temporary-chat')} disabled />
            )}
          </div>
          <button type="button" className={`${BUTTON_CLASS} w-[32px] h-[32px] bg-[url('/im/report.png')]`} aria-label={t('report')} data-tooltip={t('report')} onClick={handleReportButtonClick} />
        </div>
      </div>
      <WindowButtons id={id} />
    </header>
  );
});

PersonHeader.displayName = 'PersonHeader';

export default PersonHeader;
