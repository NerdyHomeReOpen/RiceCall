import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';

import * as ipc from '@/main/ipc';

import { useStaffList } from '@/hooks/useStaffList';

import MarkdownContent from '@/components/features/markdown-content';

import { Env } from '@/utils/env';

import packageJson from '../../../../../package.json';
import StaffCard from './StaffCard';

type AboutPopupProps = Types.PopupProps<'aboutUs'>;

const AboutPopup: React.FC<AboutPopupProps> = React.memo(({ id }) => {
  const { t } = useTranslation();
  const { staffList } = useStaffList();
  const [shouldHideNextTime, setShouldHideNextTime] = useState(false);
  const currentYear = new Date().getFullYear();

  const handleGetHelpLinkClick = () => {
    window.open('https://discord.com/invite/adCWzv6wwS', '_blank');
  };

  const handleProjectRepoLinkClick = () => {
    window.open('https://github.com/NerdyHomeReOpen/RiceCall', '_blank');
  };

  const handleOfficialWebsiteLinkClick = () => {
    window.open(Env.get().WEBSITE_PUBLIC_URL, '_blank');
  };

  const handleShowDisclaimerChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setShouldHideNextTime(e.target.checked);
  };

  const handleCloseButtonClick = () => {
    if (shouldHideNextTime) ipc.hideDisclaimerNextTime();
    ipc.popup.close(id);
  };

  return (
    <div className="popup-wrapper">
      <div className="flex flex-1 flex-col min-h-0 px-[30px] pt-[20px] pb-[20px] bg-popup-page">
        <div className="shrink-0 self-center w-[226px] h-[54px] bg-[url('/login_logo.png')]" />
        <div className="flex shrink-0 items-center h-[20px] mt-[32px] font-bold">{`RiceCall v${packageJson.version}`}</div>
        <div className="flex shrink-0 items-center h-[20px]">{`COPYRIGHT @ ${currentYear} ricecall.com ,ALL RIGHTS RESERVED.`}</div>
        <div className="flex shrink-0 gap-[10px] items-center h-[20px]">
          <div className="link-text" onClick={handleGetHelpLinkClick}>
            {t('get-help')}
          </div>
          <div className="link-text" onClick={handleProjectRepoLinkClick}>
            {t('project-repo')}
          </div>
          <div className="link-text" onClick={handleOfficialWebsiteLinkClick}>
            {t('official-website')}
          </div>
        </div>
        <div className="field flex flex-1 min-h-0 mt-[15px]">
          <div className="w-full p-[9px] overflow-y-auto">
            <MarkdownContent markdownText={t('readme')} />
            <p className="mt-[16px]">{t('team-members')}:</p>
            {staffList.map((staff) => (
              <StaffCard key={staff.contact} staff={staff} />
            ))}
          </div>
        </div>
      </div>
      <div className="popup-footer h-[38px] pr-[30px]">
        <div className="input-box row w-fit">
          <input type="checkbox" name="showDisclaimer" onChange={handleShowDisclaimerChange} />
          <div className="label">{t('dont-show-next-time')}</div>
        </div>
        <div className="button min-w-[100px] h-[26px]" onClick={handleCloseButtonClick}>
          {t('close')}
        </div>
      </div>
    </div>
  );
});

AboutPopup.displayName = 'AboutPopup';

export default AboutPopup;
