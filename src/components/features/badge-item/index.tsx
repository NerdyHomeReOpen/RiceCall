import React from 'react';
import Image from 'next/image';

import type * as Types from '@/types';

import { useContextMenu } from '@/providers/ContextMenu';

import { useHoverCard } from '@/hooks/useHoverCard';

interface BadgeItemProps {
  badge: Types.User['badges'][number];
  position: 'left-top' | 'left-bottom' | 'right-top' | 'right-bottom';
  direction: 'left-top' | 'left-bottom' | 'right-top' | 'right-bottom';
}

const BadgeItem: React.FC<BadgeItemProps> = React.memo(({ badge, position, direction }) => {
  const { showBadgeInfoCard } = useContextMenu();

  const cardHover = useHoverCard(({ left, right, top, bottom }) => {
    const x = position === 'left-top' || position === 'left-bottom' ? left : right;
    const y = position === 'left-top' || position === 'right-top' ? top : bottom;
    return showBadgeInfoCard(x, y, direction, badge);
  });

  return <Image className="badge-info-card-container" {...cardHover} src={badge.iconUrl} alt="badge_icon" width={16} height={16} loading="lazy" draggable="false" />;
});

BadgeItem.displayName = 'BadgeItem';

export default BadgeItem;
