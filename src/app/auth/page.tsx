'use client';

import dynamic from 'next/dynamic';
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import * as ipc from '@/main/ipc';

import AuthHeader from '@/components/auth-header';

import LoginPage from '@/page-components/login';
import RegisterPage from '@/page-components/register';
import ChangeEnvironmentPage from '@/page-components/change-environment';

const AuthPageComponent: React.FC = React.memo(() => {
  const { t } = useTranslation();
  const [section, setSection] = useState<'register' | 'login' | 'change-environment'>('login');
  const isDisplayLoginPage = section === 'login';
  const isDisplayRegisterPage = section === 'register';
  const isDisplayChangeEnvironmentPage = section === 'change-environment';

  const handleBackToLoginButtonClick = () => {
    setSection('login');
  };

  const handleRegisterButtonClick = () => {
    setSection('register');
  };

  const handleChangeEnvironmentButtonClick = () => {
    setSection('change-environment');
  };

  const handleMinimizeButtonClick = () => {
    ipc.window.minimize();
  };

  const handleCloseButtonClick = () => {
    ipc.window.close();
  };

  useEffect(() => {
    ipc.discord.updatePresence({
      details: t('rpc:login-page'),
      state: `${t('rpc:un-login')}`,
      largeImageKey: 'app_icon',
      largeImageText: 'RiceCall',
      smallImageKey: 'login_icon',
      smallImageText: t('rpc:login-page'),
      timestamp: Date.now(),
      buttons: [
        {
          label: t('rpc:join-discord-server'),
          url: 'https://discord.gg/adCWzv6wwS',
        },
      ],
    });
  }, [t]);

  return (
    <>
      <AuthHeader onMinimize={handleMinimizeButtonClick} onClose={handleCloseButtonClick} />
      <LoginPage display={isDisplayLoginPage} onRegisterButtonClick={handleRegisterButtonClick} onChangeEnvironmentButtonClick={handleChangeEnvironmentButtonClick} />
      <RegisterPage display={isDisplayRegisterPage} onBackToLoginButtonClick={handleBackToLoginButtonClick} />
      <ChangeEnvironmentPage display={isDisplayChangeEnvironmentPage} onBackToLoginButtonClick={handleBackToLoginButtonClick} />
    </>
  );
});

AuthPageComponent.displayName = 'AuthPageComponent';

const AuthPage = dynamic(() => Promise.resolve(AuthPageComponent), { ssr: false });

export default AuthPage;
