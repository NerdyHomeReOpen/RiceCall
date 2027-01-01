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
  const accountRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const [account, setAccount] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [rememberAccount, setRememberAccount] = useState<boolean>(false);
  const [isAutoLoginEnabled, setIsAutoLoginEnabled] = useState<boolean>(false);
  const [accounts, setAccounts] = useState<Record<string, Types.RememberedAccount>>({});
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isAccountSelectBoxVisible, setIsAccountSelectBoxVisible] = useState<boolean>(false);

  const deleteAccount = (name: string) => {
    ipc.accounts.delete(name);
    if (name !== account) return;
    setAccount('');
    setPassword('');
    setRememberAccount(false);
    setIsAutoLoginEnabled(false);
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

    if (!account || !password) {
      (account ? passwordRef : accountRef).current?.focus();
      return;
    }

    setIsLoading(true);
    const result = await ipc.auth.login({ account, password, isAutoLoginEnabled });

    if (result.ok) {
      if (rememberAccount) {
        ipc.accounts.add(account, { isAutoLoginEnabled, rememberAccount, password });

        // The page is there again after a logout, with what the computer keeps and not with what was typed.
        setPassword(ipc.accounts.getPassword(account));
      } else {
        if (accounts[account]) ipc.accounts.delete(account);
        setAccount('');
        setPassword('');
      }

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
    const changeAccounts = (accounts: Record<string, Types.RememberedAccount>) => {
      setAccounts(accounts);
    };

    const savedAccounts = ipc.accounts.get();
    changeAccounts(savedAccounts);

    // Only once: a list that changes later must not take away what the user is typing.
    const loginAccount = localStorage.getItem('login-account') ?? '';

    const lastAccount = savedAccounts[loginAccount];

    if (lastAccount) {
      setAccount(loginAccount);
      setPassword(ipc.accounts.getPassword(loginAccount));
      setRememberAccount(lastAccount.rememberAccount);
      setIsAutoLoginEnabled(lastAccount.isAutoLoginEnabled);
    }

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
    <main className="auth-page" style={isVisible ? {} : { display: 'none' }}>
      <div className="auth-scroll">
        <form className="auth-body" onSubmit={handleSubmit}>
          <div className="shrink-0 w-[226px] h-[54px] mt-[40px] mb-[27px] bg-[url('/login_logo.png')]" />
          {isLoading ? (
            <>
              <div className="flex shrink-0 items-center h-[30px] mt-[24px] text-[12px] text-text-color-secondary">{account}</div>
              <div className="flex shrink-0 items-center h-[30px] text-[12px] font-bold text-text-auth-loading">{`${t('logining')}...`}</div>
              <div className="shrink-0 w-[256px] h-[12px] bg-[url('/icon_loading.gif')]" />
            </>
          ) : (
            <>
              <div className="flex shrink-0 items-center w-[226px] h-[20px] pl-[3px] text-[12px] text-text-color-secondary">{t('account')}</div>
              <div className="account-box relative flex shrink-0 w-[226px] h-[31px]" ref={comboRef}>
                <input
                  ref={accountRef}
                  type="text"
                  name="account"
                  autoComplete="username"
                  value={account}
                  onChange={handleInputChange}
                  placeholder={t('please-input-account')}
                  className="flex-1 min-w-0 px-[6px] text-text-color-secondary"
                />
                <div className="account-box-button" onClick={handleAccountSelectClick} />
                <div
                  className="absolute top-[30px] left-0 z-1 flex flex-col w-full h-[200px] overflow-y-auto bg-background border border-list-border"
                  style={isAccountSelectBoxVisible ? {} : { display: 'none' }}
                >
                  {Object.entries(accounts).map(([name, { isAutoLoginEnabled, rememberAccount }]) => (
                    <div
                      key={name}
                      className={`relative flex shrink-0 items-center justify-between w-full h-[25px] px-[5px] hover:bg-list-hover ${name === account ? 'bg-list-selected' : ''}`}
                      onClick={() => {
                        setAccount(name);
                        setRememberAccount(rememberAccount);
                        setIsAutoLoginEnabled(isAutoLoginEnabled);
                        setPassword(ipc.accounts.getPassword(name));
                        setIsAccountSelectBoxVisible(false);
                      }}
                    >
                      {name}
                      <div
                        className="min-w-[18px] min-h-[18px] cursor-pointer bg-[url('/loading_close.png')] bg-[position:0_0] bg-cover hover:bg-[position:-18px_0] active:bg-[position:-36px_0]"
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteAccount(name);
                        }}
                      />
                    </div>
                  ))}
                </div>
              </div>
              <div className="flex shrink-0 items-center w-[226px] h-[20px] pl-[3px] mt-[11px] text-[12px] text-text-color-secondary">{t('password')}</div>
              <input
                ref={passwordRef}
                type="password"
                name="password"
                autoComplete="current-password"
                value={password}
                onChange={handleInputChange}
                placeholder={t('please-input-password')}
                className="field shrink-0 w-[226px] h-[31px] px-[4px] text-text-color-secondary"
              />
              <div className="flex shrink-0 gap-[15px] items-center justify-between w-max min-w-[226px] h-[20px] pr-[10px] pl-[8px] mt-[10px] text-[12px] text-text-auth">
                <div className="flex gap-[5px] items-center">
                  <input type="checkbox" name="rememberAccount" checked={rememberAccount} onChange={handleInputChange} tabIndex={-1} />
                  {t('remember-account')}
                </div>
                <div className="flex gap-[5px] items-center">
                  <input type="checkbox" name="isAutoLoginEnabled" checked={isAutoLoginEnabled} onChange={handleInputChange} tabIndex={-1} />
                  {t('auto-login')}
                </div>
              </div>
              <button className="auth-button mt-[18px]" type="submit" tabIndex={-1}>
                {t('login')}
              </button>
            </>
          )}
        </form>
      </div>
      <div className="auth-footer">
        <div className="flex gap-[10px] items-center">
          <div className="auth-link before:w-[14px] before:h-[14px] before:content-[''] before:bg-[url('/icon_createaccount.png')]" onClick={handleRegisterButtonClick}>
            {t('register-account')}
          </div>
          {'/'}
          <div className="auth-link" onClick={handleChangeEnvironmentButtonClick}>
            {t('change-server')}
          </div>
        </div>
        <div className="auth-link before:w-[14px] before:h-[14px] before:content-[''] before:bg-[url('/icon_getpass.png')]" onClick={handleForgotPasswordClick}>
          {t('forgot-password')}
        </div>
      </div>
    </main>
  );
});

LoginPageComponent.displayName = 'LoginPageComponent';

const LoginPage = dynamic(() => Promise.resolve(LoginPageComponent), { ssr: false });

export default LoginPage;
