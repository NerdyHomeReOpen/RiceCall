import dynamic from 'next/dynamic';
import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import type * as Types from '@/types';

import * as ipc from '@/main/ipc';

import { Env } from '@/utils/env';
import { nextLoginPassword } from '@/utils/login-password';
import { showFailure } from '@/utils/show-failure';

interface LoginPageProps {
  isVisible: boolean;
  onRegisterButtonClick: () => void;
  onChangeEnvironmentButtonClick: () => void;
}

const LoginPageComponent: React.FC<LoginPageProps> = React.memo(({ isVisible, onRegisterButtonClick, onChangeEnvironmentButtonClick }) => {
  const { t } = useTranslation();
  const comboRef = useRef<HTMLDivElement>(null);
  const [account, setAccount] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [rememberAccount, setRememberAccount] = useState<boolean>(false);
  const [isAutoLoginEnabled, setIsAutoLoginEnabled] = useState<boolean>(false);
  const [accounts, setAccounts] = useState<Record<string, Types.RememberedAccount>>({});
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isAccountSelectBoxVisible, setIsAccountSelectBoxVisible] = useState<boolean>(false);

  const deleteAccount = (account: string) => {
    ipc.accounts.delete(account);
  };

  const readPassword = (account: string): string => {
    return accounts[account] ? ipc.accounts.getPassword(account) : '';
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value, checked } = e.target;

    if (name === 'account') {
      const match = accounts[value];
      setAccount(value);
      setPassword((password) => nextLoginPassword(password, { from: account, to: value, readPassword }));
      setRememberAccount(match?.rememberAccount ?? false);
      setIsAutoLoginEnabled(match?.isAutoLoginEnabled ?? false);
    } else if (name === 'password') {
      setPassword(value);
    } else if (name === 'isAutoLoginEnabled') {
      setIsAutoLoginEnabled(checked);
      setRememberAccount(checked ? true : rememberAccount);
    } else if (name === 'rememberAccount') {
      if (isAutoLoginEnabled && !checked) {
        setIsAutoLoginEnabled(false);
        setRememberAccount(false);
      }

      setRememberAccount(checked);
    }
  };

  const handleAccountSelectClick = (e: React.MouseEvent<HTMLDivElement>) => {
    e.stopPropagation();
    setIsAccountSelectBoxVisible((prev) => !prev);
  };

  const handleForgotPasswordClick = () => {
    window.open(`${Env.get().WEBSITE_PUBLIC_URL}/password/forget`, '_blank');
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!account || !password) return;
    setIsLoading(true);
    const result = await ipc.auth.login({ account, password });

    if (result.ok) {
      if (rememberAccount) ipc.accounts.add(account, { isAutoLoginEnabled, rememberAccount, password });
      else if (accounts[account]) ipc.accounts.delete(account);

      localStorage.setItem('login-account', account);
    } else {
      showFailure(result.error);
    }

    setIsLoading(false);
  };

  const handleChangeEnvironmentButtonClick = () => {
    onChangeEnvironmentButtonClick();
  };

  const handleRegisterButtonClick = () => {
    onRegisterButtonClick();
  };

  useEffect(() => {
    const loginAccount = localStorage.getItem('login-account') || '';
    setAccount(accounts[loginAccount] ? loginAccount : '');
    setPassword(accounts[loginAccount] ? ipc.accounts.getPassword(loginAccount) : '');
    setRememberAccount(!!accounts[loginAccount]?.rememberAccount);
    setIsAutoLoginEnabled(!!accounts[loginAccount]?.isAutoLoginEnabled);
  }, [accounts]);

  useEffect(() => {
    const changeAccounts = (accounts: Record<string, Types.RememberedAccount>) => {
      setAccounts(accounts);
    };

    changeAccounts(ipc.accounts.get());
    const unsubscribe = ipc.accounts.onUpdate(changeAccounts);
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (!comboRef.current?.contains(e.target as Node)) setIsAccountSelectBoxVisible(false);
    };

    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, []);

  return (
    <main className="flex flex-1 flex-col items-center justify-center min-w-0 min-h-0 bg-background" style={isVisible ? {} : { display: 'none' }}>
      <main className="flex flex-col gap-[10px] items-center justify-center w-[226px] h-full">
        <div className="block min-w-[226px] min-h-[54px] bg-[url('/login_logo.svg')] bg-no-repeat bg-center bg-contain" />
        <form className="flex flex-col gap-[10px] items-center justify-center w-full h-[60%]" onSubmit={handleSubmit}>
          {isLoading ? (
            <>
              <div className="text-[12px] text-text-color-secondary">{`${t('logining')}...`}</div>
              <div className="flex items-center justify-center w-[256px] h-[12px] bg-[url('/icon_loading.gif')] bg-no-repeat bg-center bg-auto" />
            </>
          ) : (
            <>
              <div className="flex flex-col w-full max-w-[400px]">
                <div className="block w-auto mb-[5px] text-text-color-secondary text-left">{t('account')}</div>
                <div className="group relative flex border border-border shadow-input-inset hover:border-border-secondary" ref={comboRef}>
                  <input
                    type="text"
                    name="account"
                    autoComplete="username"
                    value={account}
                    onChange={handleInputChange}
                    placeholder={t('please-input-account')}
                    className="relative flex-1 h-[29px] p-[8px] transition-shadow duration-300 ease-[ease]"
                  />
                  <div
                    className="relative flex items-center justify-center w-[25px] h-full before:w-[2px] before:h-[20px] before:mr-[3px] before:content-[''] before:bg-[url('/channel/icon_v_split.svg')] before:bg-no-repeat before:bg-[position:0_0] after:w-[20px] after:h-[12px] after:content-[''] after:bg-[url('/login_combobox_triangle.svg')] after:bg-no-repeat after:bg-[position:-7px_0] group-hover:bg-[linear-gradient(to_bottom,var(--select-gradient-start)_0%,var(--select-gradient-mid)_50%,var(--select-gradient-end)_100%)] group-hover:after:bg-[position:-33px_0] active:bg-[linear-gradient(to_bottom,var(--select-gradient-end)_0%,var(--select-gradient-mid)_50%,var(--select-gradient-start)_100%)] active:after:bg-[position:-59px_0]"
                    onClick={handleAccountSelectClick}
                  />
                  <div
                    className="absolute top-[30px] z-1 flex flex-col w-full h-[200px] overflow-y-auto bg-background border border-border"
                    style={isAccountSelectBoxVisible ? {} : { display: 'none' }}
                  >
                    {Object.entries(accounts).map(([account, { isAutoLoginEnabled, rememberAccount }]) => (
                      <div
                        key={account}
                        className="relative flex shrink-0 items-center justify-between w-full h-[25px] px-[3px] hover:bg-hover"
                        onClick={() => {
                          setAccount(account);
                          setRememberAccount(rememberAccount);
                          setIsAutoLoginEnabled(isAutoLoginEnabled);
                          setPassword(ipc.accounts.getPassword(account));
                          setIsAccountSelectBoxVisible(false);
                        }}
                      >
                        {account}
                        <div
                          className="min-w-[18px] min-h-[18px] cursor-pointer bg-[url('/loading_close.svg')] bg-[position:0_0] bg-cover hover:bg-[position:-18px_0] active:bg-[position:-36px_0]"
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteAccount(account);
                          }}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              <div className="flex flex-col w-full max-w-[400px]">
                <div className="block w-auto mb-[5px] text-text-color-secondary text-left">{t('password')}</div>
                <div className="group relative flex border border-border shadow-input-inset hover:border-border-secondary">
                  <input
                    type="password"
                    name="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={handleInputChange}
                    placeholder={t('please-input-password')}
                    className="relative flex-1 h-[29px] p-[8px] transition-shadow duration-300 ease-[ease]"
                  />
                </div>
              </div>
              <div className="flex items-center justify-between w-full max-w-[400px] text-[12px] text-text-color-quaternary">
                <div className="flex items-center">
                  <input
                    type="checkbox"
                    name="rememberAccount"
                    checked={rememberAccount}
                    onChange={handleInputChange}
                    className="appearance-none cursor-pointer before:block before:min-w-[18px] before:min-h-[18px] before:content-[''] before:bg-[url('/ctrl/checkbox_icon.svg')] before:bg-[position:0_0] before:bg-auto checked:before:bg-[position:0_-18px] hover:before:bg-[position:-18px_0] hover:checked:before:bg-[position:-18px_-18px]"
                    tabIndex={-1}
                  />
                  {t('remember-account')}
                </div>
                <div className="flex items-center">
                  <input
                    type="checkbox"
                    name="isAutoLoginEnabled"
                    checked={isAutoLoginEnabled}
                    onChange={handleInputChange}
                    className="appearance-none cursor-pointer before:block before:min-w-[18px] before:min-h-[18px] before:content-[''] before:bg-[url('/ctrl/checkbox_icon.svg')] before:bg-[position:0_0] before:bg-auto checked:before:bg-[position:0_-18px] hover:before:bg-[position:-18px_0] hover:checked:before:bg-[position:-18px_-18px]"
                    tabIndex={-1}
                  />
                  {t('auto-login')}
                </div>
              </div>
              <button
                className="w-[200px] h-[42px] mt-[10px] text-text-inverse cursor-pointer bg-button-auth rounded-[4px] hover:bg-button-auth-hover active:bg-button-auth disabled:cursor-not-allowed disabled:bg-button-auth disabled:opacity-60"
                type="submit"
                tabIndex={-1}
                disabled={!account || !password}
              >
                {t('login')}
              </button>
            </>
          )}
        </form>
      </main>
      <div className="flex items-center justify-between w-full px-[15px] py-[10px] text-[12px] text-text-color-quaternary bg-footer-background border-t border-t-border">
        <div className="flex gap-[10px] items-center">
          <div
            className="flex items-end no-underline cursor-pointer hover:text-main-color before:min-w-[14px] before:min-h-[14px] before:mr-[5px] before:align-middle before:content-[''] before:bg-cover before:bg-[url('/icon_createaccount.svg')] before:bg-no-repeat before:bg-[position:0_0]"
            onClick={handleRegisterButtonClick}
          >
            {t('register-account')}
          </div>
          {'/'}
          <div className="flex items-end no-underline cursor-pointer hover:text-main-color" onClick={handleChangeEnvironmentButtonClick}>
            {t('change-server')}
          </div>
        </div>
        <div
          className="flex items-end no-underline cursor-pointer hover:text-main-color before:min-w-[14px] before:min-h-[14px] before:mr-[5px] before:align-middle before:content-[''] before:bg-cover before:bg-[url('/icon_getpass.svg')] before:bg-no-repeat before:bg-[position:0_0]"
          onClick={handleForgotPasswordClick}
        >
          {t('forgot-password')}
        </div>
      </div>
    </main>
  );
});

LoginPageComponent.displayName = 'LoginPageComponent';

const LoginPage = dynamic(() => Promise.resolve(LoginPageComponent), { ssr: false });

export default LoginPage;
