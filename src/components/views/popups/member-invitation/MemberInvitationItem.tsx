import React from 'react';
import { useTranslation } from 'react-i18next';
import Image from 'next/image';

import type * as Types from '@/types';

import { acceptMemberInvitation, rejectMemberInvitation } from '@/actions';

import { getFormatTimestamp, getFormatTimeDiff } from '@/utils/language';

import { DEFAULT_SERVER_AVATAR_URL } from '@/constants';

interface MemberInvitationItemProps {
  invitation: Types.MemberInvitation;
}

const MemberInvitationItem: React.FC<MemberInvitationItemProps> = React.memo(({ invitation }) => {
  const { t } = useTranslation();

  const handleAcceptButtonClick = () => {
    acceptMemberInvitation(invitation.server.serverId);
  };

  const handleRejectButtonClick = () => {
    rejectMemberInvitation(invitation.server.serverId);
  };

  return (
    <div className="flex justify-center w-full">
      <div className="w-[45px] h-[45px] mr-[15px] cursor-pointer bg-[url('/im/SecretaryLogo.svg')] bg-center bg-cover border border-border">
        <Image src={invitation.server.avatarUrl || DEFAULT_SERVER_AVATAR_URL} alt="sender_avatar" width={45} height={45} loading="lazy" draggable="false" />
      </div>
      <div className="flex-1">
        <div className="flex items-center justify-between">
          <div className="font-bold">{invitation.server.name}</div>
          <div className="text-text-color-quaternary" title={getFormatTimestamp(invitation.sentAt)}>
            {getFormatTimeDiff(invitation.sentAt)}
          </div>
        </div>
        <div className="flex flex-row items-start justify-between h-[80px] p-[2px] bg-background-secondary border border-border">
          <div className="col">
            <div className="flex overflow-y-auto text-text-color-quaternary break-all">{t('invite-you-to-be-member')}</div>
            <div className="flex overflow-y-auto text-text-color-quaternary break-all">
              {t('note')}: {invitation.description}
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
          </div>
        </div>
      </div>
    </div>
  );
});

MemberInvitationItem.displayName = 'MemberInvitationItem';

export default MemberInvitationItem;
