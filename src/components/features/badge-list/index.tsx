import React from 'react';

import type * as Types from '@/types';

import BadgeItem from '@/components/features/badge-item';

interface BadgeListProps {
  badges: Types.User['badges'];
  position?: 'left-top' | 'left-bottom' | 'right-top' | 'right-bottom';
  direction?: 'left-top' | 'left-bottom' | 'right-top' | 'right-bottom';
  maxDisplay?: number;
  isGridLayout?: boolean;
}

const BadgeList: React.FC<BadgeListProps> = React.memo(({ badges, position = 'left-top', direction = 'right-bottom', maxDisplay = 21, isGridLayout = false }) => {
  const sortedBadges = badges
    .filter((b) => b.properties.showEndsAt <= 0 || b.properties.showEndsAt >= Date.now())
    .sort((a, b) => a.properties.order - b.properties.order)
    .slice(0, maxDisplay);

  return (
    <div className={`gap-[var(--badge-gap,2px)] ${isGridLayout ? 'grid grid-cols-[repeat(auto-fill,minmax(17px,1fr))] auto-rows-[17px] w-full' : 'flex'}`}>
      {sortedBadges.map((badge) => (
        <BadgeItem key={badge.badgeId} badge={badge} position={position} direction={direction} />
      ))}
    </div>
  );
});

BadgeList.displayName = 'BadgeList';

export default BadgeList;
