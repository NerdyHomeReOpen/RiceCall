import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';

import BadgeItem from '@/components/features/badge-item';

const BADGES_PER_PAGE = 13;

interface BadgeRowProps {
  badges: Types.User['badges'];
}

const BadgeRow: React.FC<BadgeRowProps> = React.memo(({ badges }) => {
  const { t } = useTranslation();
  const [page, setPage] = useState<number>(0);
  const lastPage = Math.max(0, Math.ceil(badges.length / BADGES_PER_PAGE) - 1);

  // The badges can become fewer while the window is open.
  const currentPage = Math.min(page, lastPage);

  const pageBadges = badges.slice(currentPage * BADGES_PER_PAGE, (currentPage + 1) * BADGES_PER_PAGE);

  const handlePreviousButtonClick = () => {
    setPage(currentPage - 1);
  };

  const handleNextButtonClick = () => {
    setPage(currentPage + 1);
  };

  return (
    <div className="flex items-center h-[34px] pl-[5px] bg-profile-card border border-profile-card-border">
      {pageBadges.map((badge) => (
        <div key={badge.badgeId} className="flex shrink-0 items-center justify-center w-[28px] h-[26px] bg-no-repeat bg-center hover:bg-[url('/card/bg_medal_icon.png')]">
          <BadgeItem badge={badge} position="left-top" direction="right-top" />
        </div>
      ))}
      {lastPage > 0 && (
        <div className="flex mr-[4px] ml-auto">
          <button
            type="button"
            className="flex items-center justify-center w-[14px] h-[26px] cursor-pointer text-profile-arrow bg-transparent border-none disabled:[--disabled-text:var(--profile-arrow-disabled)] before:w-[10px] before:h-[10px] before:content-[''] before:bg-current before:[clip-path:polygon(100%_0,100%_100%,0_50%)]"
            aria-label={t('previous')}
            disabled={currentPage === 0}
            onClick={handlePreviousButtonClick}
          />
          <button
            type="button"
            className="flex items-center justify-center w-[14px] h-[26px] cursor-pointer text-profile-arrow bg-transparent border-none disabled:[--disabled-text:var(--profile-arrow-disabled)] before:w-[10px] before:h-[10px] before:content-[''] before:bg-current before:[clip-path:polygon(0_0,100%_50%,0_100%)]"
            aria-label={t('next')}
            disabled={currentPage === lastPage}
            onClick={handleNextButtonClick}
          />
        </div>
      )}
    </div>
  );
});

BadgeRow.displayName = 'BadgeRow';

export default BadgeRow;
