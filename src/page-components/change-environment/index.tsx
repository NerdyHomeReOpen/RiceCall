import dynamic from 'next/dynamic';
import React from 'react';
import { useTranslation } from 'react-i18next';

import * as ipc from '@/main/ipc';

import { openAlertDialog } from '@/actions';

import { ENVIRONMENT_OPTIONS } from '@/constants';

import EnvironmentOption from './EnvironmentOption';

interface ChangeEnvironmentPageProps {
  isVisible: boolean;
  onBackToLoginButtonClick: () => void;
}

const ChangeEnvironmentPageComponent: React.FC<ChangeEnvironmentPageProps> = React.memo(({ isVisible, onBackToLoginButtonClick }) => {
  const { t } = useTranslation();

  const handleEnvironmentSelect = (value: 'prod' | 'dev') => {
    if (value === 'dev') {
      openAlertDialog(t('confirm-change-server-to-dev'), () => {
        ipc.env.change(value);
        onBackToLoginButtonClick();
      });
    } else {
      ipc.env.change(value);
      onBackToLoginButtonClick();
    }
  };

  const handleBackToLoginButtonClick = () => {
    onBackToLoginButtonClick();
  };

  return (
    <main className="flex flex-1 flex-col items-center justify-center bg-background-secondary" style={isVisible ? {} : { display: 'none' }}>
      <main className="flex flex-col gap-[10px] items-center justify-center w-[226px] h-full">
        <div className="block min-w-[226px] min-h-[54px] bg-[url('/login_logo.svg')] bg-no-repeat bg-center bg-contain" />
        <div className="grid grid-cols-[repeat(1,1fr)] gap-[10px] justify-items-center w-full max-w-[400px]">
          {ENVIRONMENT_OPTIONS.map((option) => (
            <EnvironmentOption key={option.value} option={option} onEnvironmentSelect={handleEnvironmentSelect} />
          ))}
        </div>
      </main>
      <div className="flex items-center justify-start w-full px-[15px] py-[10px] mt-auto text-[0.9rem] text-text-color-quaternary bg-footer-background border-t border-t-border">
        <div
          className="flex items-end no-underline cursor-pointer hover:text-[#0073c6] before:min-w-[14px] before:min-h-[14px] before:mr-[5px] before:align-middle before:content-[''] before:bg-no-repeat before:bg-[position:0_0]"
          onClick={handleBackToLoginButtonClick}
        >
          {t('back-to-login')}
        </div>
      </div>
    </main>
  );
});

ChangeEnvironmentPageComponent.displayName = 'ChangeEnvironmentPageComponent';

const ChangeEnvironmentPage = dynamic(() => Promise.resolve(ChangeEnvironmentPageComponent), { ssr: false });

export default ChangeEnvironmentPage;
