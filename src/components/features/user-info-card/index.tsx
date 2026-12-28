import React, { useState, useLayoutEffect, useRef } from 'react';
import Image from 'next/image';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';

import BadgeList from '@/components/features/badge-list';
import LevelIcon from '@/components/features/level-icon';

import { getPermissionText } from '@/utils/language';

import { DEFAULT_USER_AVATAR_URL } from '@/constants';

interface UserInfoCardProps {
  x: number;
  y: number;
  direction: 'left-top' | 'left-bottom' | 'right-top' | 'right-bottom';
  member: Types.OnlineMember;
}

const VIP_BACKGROUNDS: Record<number, string> = {
  1: "bg-[url('/channel/ucard_vip1_bg.png')]",
  2: "bg-[url('/channel/ucard_vip2_bg.png')]",
  3: "bg-[url('/channel/ucard_vip3_bg.png')]",
  4: "bg-[url('/channel/ucard_vip4_bg.png')]",
  5: "bg-[url('/channel/ucard_vip5_bg.png')]",
};

const UserInfoCard: React.FC<UserInfoCardProps> = React.memo(({ x, y, direction, member }) => {
  const { t } = useTranslation();
  const cardRef = useRef<HTMLDivElement>(null);
  const [isVisible, setIsVisible] = useState(false);
  const [cardX, setCardX] = useState(x);
  const [cardY, setCardY] = useState(y);
  const vipBoost = Math.min(2, 1 + member.vip * 0.2);
  const hasVip = member.vip > 0;
  const badges = member.badges;

  useLayoutEffect(() => {
    if (!cardRef.current) return;
    const { offsetWidth: cardWidth, offsetHeight: cardHeight } = cardRef.current;
    const { innerWidth: windowWidth, innerHeight: windowHeight } = window;
    const marginEdge = 10;
    let newPositionX = x;
    let newPositionY = y;

    if (direction === 'left-top' || direction === 'right-top') {
      newPositionY -= cardHeight;
    }

    if (direction === 'left-top' || direction === 'left-bottom') {
      newPositionX -= cardWidth;
    }

    if (newPositionX + cardWidth + marginEdge > windowWidth) {
      newPositionX = windowWidth - cardWidth - marginEdge;
    }

    if (newPositionX < marginEdge) {
      newPositionX = marginEdge;
    }

    if (newPositionY + cardHeight + marginEdge > windowHeight) {
      newPositionY = windowHeight - cardHeight - marginEdge;
    }

    if (newPositionY < marginEdge) {
      newPositionY = marginEdge;
    }

    setCardX(newPositionX);
    setCardY(newPositionY);
    setIsVisible(true);
  }, [x, y, direction]);

  if (!hasVip) {
    return (
      <div
        ref={cardRef}
        className="user-info-card-container absolute z-10000 flex flex-col w-[275px] h-[190px] pt-[11px] overflow-hidden bg-user-card-background border border-(--tinted-user-card-border) rounded-[3px]"
        style={isVisible ? { top: cardY, left: cardX } : { opacity: 0 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 gap-[5px] items-start h-[85px] px-[10px]">
          <Image
            className="shrink-0 box-border w-[72px] h-[72px] p-px user-card-avatar"
            src={member.avatarUrl || DEFAULT_USER_AVATAR_URL}
            alt="user_avatar"
            width={70}
            height={70}
            loading="lazy"
            draggable="false"
          />
          <div className="shrink-0 w-[157px] pl-[5px] leading-[16px]">
            <div className="h-[20px] truncate text-user-card-name">{member.name}</div>
            <div className="line-clamp-3 break-words text-user-card-note">{member.signature}</div>
          </div>
          <LevelIcon level={member.level} xp={member.xp} requiredXp={member.requiredXp} />
        </div>
        <div className="shrink-0 h-px mx-[5px] bg-popup-line" />
        <div className="shrink-0 h-[65px] px-[10px] pt-[5px]">
          {member.properties.nickname && (
            <div className="flex gap-[5px] items-start h-[20px] leading-[16px]">
              <div className="shrink-0 w-[16px] h-[16px] bg-[url('/groupcard.png')] bg-no-repeat bg-center" />
              <div className="truncate text-user-card-name">{member.properties.nickname}</div>
            </div>
          )}
          <div className="flex gap-[5px] items-center h-[20px]">
            <div className={`shrink-0 mr-[2px] permission-${member.gender} permission-lv-${member.properties.effectivePermissionLevel}`} />
            <div className="truncate text-user-card-role before:content-['['] after:content-[']']">{getPermissionText(member.properties.effectivePermissionLevel)}</div>
          </div>
          <div className="flex items-center h-[20px]">
            <div>{t('card-contribution')}:</div>
            <div className="text-user-card-note">{member.properties.contribution}</div>
          </div>
        </div>
        <div className="shrink-0 h-[26px] p-[5px] bg-(--tinted-user-card-badges) [--badge-gap:5px]">
          <BadgeList badges={badges} position="left-bottom" direction="right-bottom" maxDisplay={12} />
        </div>
      </div>
    );
  }

  return (
    <div
      ref={cardRef}
      className={`user-info-card-container absolute z-10000 flex flex-col w-[275px] h-[190px] bg-background bg-no-repeat bg-center bg-cover ${VIP_BACKGROUNDS[member.vip] ?? ''}`}
      style={isVisible ? { top: cardY, left: cardX } : { opacity: 0 }}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex flex-1 flex-col justify-between h-[164px] px-[12px] pt-[11px] pb-[5px]">
        <div className="flex items-center justify-start w-full h-[98px]">
          <Image src={member.avatarUrl || DEFAULT_USER_AVATAR_URL} alt="user_avatar" width={98} height={98} loading="lazy" draggable="false" />
          <div className="flex flex-1 flex-col justify-between h-full pl-[10px] overflow-hidden">
            <div className="flex flex-col gap-[5px]">
              <div className="flex items-center justify-between">
                <div className="truncate text-text-vip-name">{member.name}</div>
                <LevelIcon level={member.level} xp={member.xp} requiredXp={member.requiredXp} showTooltip={false} />
              </div>
              <div className={`vip-icon-big vip-${member.vip}`} />
              <div className="text-text-warning">{t('vip-upgrade-boost-message', { '0': vipBoost.toString() })}</div>
            </div>
            <div className="flex flex-col">
              <div className="text-text-color-quaternary">{`${t('level')} ${member.level} (${member.xp}/${member.requiredXp})`}</div>
              <div className="h-[5px] bg-xp-bar-track border border-xp-bar-border rounded-[2.5px]">
                <div className="h-full bg-xp-bar-fill rounded-[2px]" style={{ width: `${(member.xp / member.requiredXp) * 100}%` }} />
              </div>
            </div>
          </div>
        </div>
        <div className="flex flex-col">
          <div className="flex items-center mb-[5px] not-empty:before:block not-empty:before:min-w-[16px] not-empty:before:min-h-[16px] not-empty:before:mr-[5px] not-empty:before:content-[''] not-empty:before:object-cover not-empty:before:bg-(image:--tinted-user-card-nickname) not-empty:before:bg-no-repeat not-empty:before:bg-position-[0_0] not-empty:before:bg-contain">
            {member.properties.nickname && <div className="truncate text-text-username">{member.properties.nickname}</div>}
          </div>
          <div className="flex items-center">
            <div className="flex items-center">
              <div className={`permission-${member.gender} permission-lv-${member.properties.effectivePermissionLevel}`} />
              <div className="text-text-permission before:content-['['] after:content-[']']">{getPermissionText(member.properties.effectivePermissionLevel)}</div>
            </div>
            <div className="min-w-[2px] min-h-[12px] mx-[5px] bg-[url('/icon_v_split.png')] bg-no-repeat bg-position-[0_0] bg-auto" />
            <div className="flex items-center">
              <div>{t('card-contribution')}:</div>
              <div className="text-text-color-quaternary">{member.properties.contribution}</div>
            </div>
          </div>
        </div>
      </div>
      <div className="flex items-center justify-start w-full h-[26px] px-[5px]">
        <BadgeList badges={badges} position="left-bottom" direction="right-bottom" maxDisplay={13} />
      </div>
    </div>
  );
});

UserInfoCard.displayName = 'UserInfoCard';

export default UserInfoCard;
