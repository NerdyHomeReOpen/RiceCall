import React from 'react';
import { useTranslation } from 'react-i18next';

import ServerSearchBar from './ServerSearchBar';

interface HomePageHeaderProps {
  isHomeSection: boolean;
  isPersonalExclusiveSection: boolean;
  onHomeSectionButtonClick: () => void;
  onCreateServerButtonClick: () => void;
  onPersonalExclusiveSectionButtonClick: () => void;
  onBackButtonClick: () => void;
}

const HomePageHeader: React.FC<HomePageHeaderProps> = React.memo(
  ({ isHomeSection, isPersonalExclusiveSection, onHomeSectionButtonClick, onCreateServerButtonClick, onPersonalExclusiveSectionButtonClick, onBackButtonClick }) => {
    const { t } = useTranslation();

    return (
      <>
        <div className="flex shrink-0 items-center justify-center w-[25px] h-[25px] cursor-pointer before:w-[16px] before:h-[16px] before:content-[''] before:bg-[url('/icon_left_arrow.png')] before:bg-position-[0_0] hover:before:bg-position-[-16px_0] active:before:bg-position-[-32px_0]" />
        <div className="flex shrink-0 items-center justify-center w-[25px] h-[25px] -ml-[2px] cursor-pointer before:w-[16px] before:h-[16px] before:content-[''] before:bg-[url('/icon_right_arrow.png')] before:bg-position-[0_0] hover:before:bg-position-[-16px_0] active:before:bg-position-[-32px_0]" />
        <ServerSearchBar />
        <div className="flex flex-1 items-center justify-center">
          <div
            className={`home-tab before:w-[16px] before:h-[16px] before:content-[''] before:bg-[url('/icon_home_page.png')] before:bg-contain ${isHomeSection ? 'selected' : ''}`}
            data-key="60060"
            onClick={onHomeSectionButtonClick}
          >
            {t('home')}
          </div>
        </div>
        <div className="home-button before:w-[12px] before:h-[12px] before:content-[''] before:bg-[url('/icon_create.png')]" data-key="30014" onClick={onCreateServerButtonClick}>
          {t('create-server')}
        </div>
        {!isPersonalExclusiveSection && (
          <div
            className="home-button ml-[5px] before:w-[12px] before:h-[11px] before:content-[''] before:bg-[url('/icon_person.png')]"
            data-key="60004"
            onClick={onPersonalExclusiveSectionButtonClick}
          >
            {t('personal-exclusive')}
          </div>
        )}
        {isPersonalExclusiveSection && (
          <div className="home-button ml-[5px] before:w-[12px] before:h-[11px] before:content-[''] before:bg-[url('/back.png')]" data-key="60005" onClick={onBackButtonClick}>
            {t('back')}
          </div>
        )}
      </>
    );
  },
);

HomePageHeader.displayName = 'HomePageHeader';

export default HomePageHeader;
