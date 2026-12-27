import React, { useEffect, useRef } from 'react';
import Image from 'next/image';
import { shallowEqual } from 'react-redux';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';

import * as ipc from '@/main/ipc';

import { useContextMenu } from '@/providers/ContextMenu';

import { useAppSelector } from '@/hooks/useStore';

import BadgeList from '@/components/features/badge-list';
import LevelIcon from '@/components/features/level-icon';

import { DEFAULT_USER_AVATAR_URL } from '@/constants';

const FriendPageHeader: React.FC = React.memo(() => {
  const { t } = useTranslation();
  const { showEmojiPicker } = useContextMenu();
  const signatureInputRef = useRef<HTMLTextAreaElement>(null);
  const isComposingRef = useRef<boolean>(false);

  const user = useAppSelector(
    (state) => ({
      userId: state.user.data.userId,
      avatarUrl: state.user.data.avatarUrl,
      name: state.user.data.name,
      signature: state.user.data.signature,
      vip: state.user.data.vip,
      badges: state.user.data.badges,
      level: state.user.data.level,
      xp: state.user.data.xp,
      requiredXp: state.user.data.requiredXp,
    }),
    shallowEqual,
  );

  const userHasVip = user.vip > 0;
  const userBadges = user.badges;
  const userWealth = 0; // TODO(backlog#8): get user wealth

  const changeSignature = (signature: Types.User['signature']) => {
    if (signature === user.signature) return;
    ipc.socket.send('editUser', { update: { signature } });
  };

  const handleSignatureInputBlur = (e: React.FocusEvent<HTMLTextAreaElement>) => {
    changeSignature(e.target.value);
  };

  const handleSignatureInputKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key !== 'Enter') return;
    else e.preventDefault();

    if (isComposingRef.current || !signatureInputRef.current) return;
    signatureInputRef.current.blur();
  };

  const handleSignatureInputCompositionStart = () => {
    isComposingRef.current = true;
  };

  const handleSignatureInputCompositionEnd = () => {
    isComposingRef.current = false;
  };

  const handleEmojiPickerClick = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const { left: x, bottom: y } = e.currentTarget.getBoundingClientRect();

    showEmojiPicker(x, y, 'right-bottom', e.currentTarget as HTMLElement, false, undefined, undefined, (_, full) => {
      signatureInputRef.current?.focus();
      document.execCommand('insertText', false, full);
    });
  };

  useEffect(() => {
    signatureInputRef.current!.value = user.signature;
  }, [user.signature]);

  return (
    <>
      <div className="shrink-0 w-[40px] h-[40px] p-px bg-avatar-frame">
        <Image src={user.avatarUrl || DEFAULT_USER_AVATAR_URL} alt="user_avatar" width={38} height={38} loading="lazy" draggable="false" />
      </div>
      <div className="flex shrink-0 flex-col w-[240px] pt-[2px] pl-[3px]">
        <div className="flex gap-[7px] h-[22px]">
          <div className="min-w-[16px] h-[16px] bg-[url('/im/LV.png')]" />
          <LevelIcon level={user.level} xp={user.xp} requiredXp={user.requiredXp} showTooltip={true} />
          <div className="min-w-[16px] h-[16px] ml-[35px] bg-[url('/silver_pea.png')]" />
          <div className="leading-[16px] text-text-bottom-bar">{userWealth}</div>
          {userHasVip && <div className={`vip-icon vip-${user.vip} ml-[42px]`} />}
        </div>
        <div className="flex items-center h-[22px]">
          <BadgeList badges={userBadges} position="left-bottom" direction="right-bottom" maxDisplay={5} />
        </div>
      </div>
      <div className="group/signature flex flex-1 gap-[5px] items-center min-w-0 h-[30px] px-[2px] mt-[5px] mr-[80px] ml-[105px] bg-card-background border border-card-background rounded-[3px] focus-within:border-border">
        <textarea
          ref={signatureInputRef}
          className="z-1 w-full h-full leading-[14px] resize-none empty:before:block empty:before:pointer-events-none empty:before:content-[attr(data-placeholder-text)]"
          defaultValue={user.signature}
          maxLength={100}
          placeholder={t('signature-placeholder')}
          onBlur={handleSignatureInputBlur}
          onKeyDown={handleSignatureInputKeyDown}
          onCompositionStart={handleSignatureInputCompositionStart}
          onCompositionEnd={handleSignatureInputCompositionEnd}
        />
        <div
          className="hidden group-focus-within/signature:flex w-[18px] h-[18px] before:block before:min-w-[18px] before:min-h-[18px] before:cursor-pointer before:content-[''] before:bg-[url('/channel/FaceButton.png')] before:bg-no-repeat before:bg-position-[0_0] hover:before:bg-position-[-18px_0] active:before:bg-position-[-36px_0]"
          onMouseDown={handleEmojiPickerClick}
        />
      </div>
    </>
  );
});

FriendPageHeader.displayName = 'FriendPageHeader';

export default FriendPageHeader;
