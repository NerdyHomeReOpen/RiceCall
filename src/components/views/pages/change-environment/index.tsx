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
      openAlertDialog('confirm-change-server-to-dev', {}, () => {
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
    <main className="auth-page" style={isVisible ? {} : { display: 'none' }}>
      <div className="auth-scroll">
        <div className="auth-body">
          <div className="shrink-0 w-[226px] h-[54px] mt-[40px] bg-[url('/login_logo.png')]" />
          <div className="flex flex-col gap-[18px] mt-[51px]">
            {ENVIRONMENT_OPTIONS.map((option) => (
              <EnvironmentOption key={option.value} option={option} onEnvironmentSelect={handleEnvironmentSelect} />
            ))}
          </div>
        </div>
      </div>
      <div className="auth-footer">
        <div className="auth-link" onClick={handleBackToLoginButtonClick}>
          {t('back-to-login')}
        </div>
      </div>
    </main>
  );
});

ChangeEnvironmentPageComponent.displayName = 'ChangeEnvironmentPageComponent';

const ChangeEnvironmentPage = dynamic(() => Promise.resolve(ChangeEnvironmentPageComponent), { ssr: false });

export default ChangeEnvironmentPage;
