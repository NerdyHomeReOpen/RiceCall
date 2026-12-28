import React, { useState, useLayoutEffect, useRef } from 'react';
import Image from 'next/image';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';

interface BadgeInfoCardProps {
  x: number;
  y: number;
  direction: 'left-top' | 'left-bottom' | 'right-top' | 'right-bottom';
  badge: Types.User['badges'][number];
}

const BadgeInfoCard: React.FC<BadgeInfoCardProps> = React.memo(({ x, y, direction, badge }) => {
  const { t } = useTranslation();
  const cardRef = useRef<HTMLDivElement>(null);
  const [isVisible, setIsVisible] = useState(false);
  const [cardX, setCardX] = useState(x);
  const [cardY, setCardY] = useState(y);
  const isPermanent = badge.properties.showEndsAt <= 0;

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

  return (
    <div
      ref={cardRef}
      className="badge-info-card-container user-info-card-container fixed z-10000 flex flex-col gap-[3px] w-[275px] min-h-[135px] px-[10px] pt-[5px] leading-[16px] bg-user-card-background border border-(--tinted-user-card-border) rounded-[3px]"
      style={isVisible ? { top: cardY, left: cardX } : { opacity: 0 }}
    >
      <div className="flex shrink-0 gap-[10px] min-h-[100px]">
        <div className="flex shrink-0 flex-col gap-[4px] items-center w-[64px] pt-[5px]">
          <Image src={badge.iconUrl} alt="badge_icon" width={64} height={64} loading="lazy" draggable="false" />
          <div className="leading-[20px] whitespace-nowrap text-text-vip-name">{`[${t('rare')}]`}</div>
        </div>
        <div className="flex-1 min-w-0 pt-[3px]">
          <div className="mb-[2px] truncate text-[14px] font-bold leading-[20px] text-badge-card-title">{t(badge.name)}</div>
          <div className="break-words text-user-card-note">{t(badge.description, { nickname: badge.properties.displayNickname })}</div>
        </div>
      </div>
      <div className="h-[20px] leading-[20px] truncate text-user-card-note">{t('show-to', { '0': isPermanent ? t('permanent') : new Date(badge.properties.showEndsAt).toLocaleDateString() })}</div>
    </div>
  );
});

BadgeInfoCard.displayName = 'BadgeInfoCard';

export default BadgeInfoCard;
