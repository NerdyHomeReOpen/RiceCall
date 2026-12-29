'use client';

import dynamic from 'next/dynamic';
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import * as ipc from '@/main/ipc';

import { isElectron } from '@/utils/platform';

import AuthHeader from '@/components/layout/auth-header';
import WindowFrame from '@/components/layout/window-frame';
import LoginPage from '@/components/views/pages/login';
import RegisterPage from '@/components/views/pages/register';
import ChangeEnvironmentPage from '@/components/views/pages/change-environment';

const AuthPageComponent: React.FC = React.memo(() => {
  const { t } = useTranslation();
  const [section, setSection] = useState<'register' | 'login' | 'change-environment'>('login');
  const isLoginPageVisible = section === 'login';
  const isRegisterPageVisible = section === 'register';
  const isChangeEnvironmentPageVisible = section === 'change-environment';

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
      <AuthHeader title={isRegisterPageVisible ? t('register-account') : undefined} onMinimize={handleMinimizeButtonClick} onClose={handleCloseButtonClick} />
      <LoginPage isVisible={isLoginPageVisible} onRegisterButtonClick={handleRegisterButtonClick} onChangeEnvironmentButtonClick={handleChangeEnvironmentButtonClick} />
      <RegisterPage isVisible={isRegisterPageVisible} onBackToLoginButtonClick={handleBackToLoginButtonClick} />
      <ChangeEnvironmentPage isVisible={isChangeEnvironmentPageVisible} onBackToLoginButtonClick={handleBackToLoginButtonClick} />
      {isElectron() && <WindowFrame />}
    </>
  );
});

AuthPageComponent.displayName = 'AuthPageComponent';

const AuthPage = dynamic(() => Promise.resolve(AuthPageComponent), { ssr: false });

export default AuthPage;
