import dynamic from 'next/dynamic';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';

import * as ipc from '@/main/ipc';

import { openAlertDialog } from '@/actions';

import {
  ACCOUNT_MAX_LENGTH,
  ACCOUNT_MIN_LENGTH,
  ACCOUNT_PATTERN,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  PASSWORD_PATTERN,
  USER_NAME_MAX_LENGTH,
  USER_NAME_MIN_LENGTH,
  USER_NAME_PATTERN,
} from '@/shared/limits';

import { showFailure } from '@/utils/show-failure';

interface RegisterPageProps {
  isVisible: boolean;
  onBackToLoginButtonClick: () => void;
}

const RegisterPageComponent: React.FC<RegisterPageProps> = React.memo(({ isVisible, onBackToLoginButtonClick }) => {
  const { t } = useTranslation();
  const [account, setAccount] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [username, setUsername] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [confirmPassword, setConfirmPassword] = useState<string>('');
  const [accountError, setAccountError] = useState<string>('');
  const [passwordError, setPasswordError] = useState<string>('');
  const [confirmPasswordError, setConfirmPasswordError] = useState<string>('');
  const [emailError, setEmailError] = useState<string>('');
  const [usernameError, setUsernameError] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);

  const canSubmit =
    !!account.trim() &&
    !!password.trim() &&
    !!username.trim() &&
    !!email.trim() &&
    !!confirmPassword.trim() &&
    !accountError &&
    !passwordError &&
    !confirmPasswordError &&
    !usernameError &&
    !emailError;

  function validateAccount(value: string): string {
    const trimmed = value.trim();
    if (!trimmed) return t('account-required');
    if (trimmed.length < ACCOUNT_MIN_LENGTH) return t('account-min-length');
    if (trimmed.length > ACCOUNT_MAX_LENGTH) return t('account-max-length');
    if (!ACCOUNT_PATTERN.test(trimmed)) return t('account-invalid-format');
    return '';
  }

  // Not trimmed: the password is submitted as typed, and Main Service rejects surrounding spaces.
  function validatePassword(value: string): string {
    if (!value) return t('password-required');
    if (value.length < PASSWORD_MIN_LENGTH) return t('password-min-length');
    if (value.length > PASSWORD_MAX_LENGTH) return t('password-max-length');
    if (!PASSWORD_PATTERN.test(value)) return t('password-invalid-format');
    return '';
  }

  function validateConfirmPassword(value: string, check: string): string {
    if (value !== check) return t('passwords-do-not-match');
    return '';
  }

  function validateEmail(value: string): string {
    if (!value) return t('email-required');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return t('email-invalid-format');
    return '';
  }

  function validateUsername(value: string): string {
    const trimmed = value.trim();
    if (!trimmed) return t('username-required');
    if (trimmed.length < USER_NAME_MIN_LENGTH) return t('username-min-length');
    if (trimmed.length > USER_NAME_MAX_LENGTH) return t('username-max-length');
    if (!USER_NAME_PATTERN.test(trimmed)) return t('username-invalid-format');
    return '';
  }

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;

    if (name === 'account') {
      setAccount(value);
      setAccountError(validateAccount(value));
    } else if (name === 'password') {
      setPassword(value);
      setPasswordError(validatePassword(value));
      if (confirmPassword) {
        setConfirmPasswordError(validateConfirmPassword(confirmPassword, value));
      }
    } else if (name === 'confirmPassword') {
      setConfirmPassword(value);
      setConfirmPasswordError(validateConfirmPassword(value, password));
    } else if (name === 'email') {
      setEmail(value);
      setEmailError(validateEmail(value));
    } else if (name === 'username') {
      setUsername(value);
      setUsernameError(validateUsername(value));
    }
  };

  const handleInputBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    const { name, value } = e.target;

    if (name === 'account') {
      setAccountError(validateAccount(value));
    } else if (name === 'password') {
      setPasswordError(validatePassword(value));
    } else if (name === 'confirmPassword') {
      setConfirmPasswordError(validateConfirmPassword(value, password));
    } else if (name === 'username') {
      setUsernameError(validateUsername(value));
    } else if (name === 'email') {
      setEmailError(validateEmail(value));
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement> | React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();

    if (!account.trim()) {
      setAccountError(t('please-input-account'));
    }

    if (!password.trim()) {
      setPasswordError(t('please-input-password'));
    }

    if (!username.trim()) {
      setUsernameError(t('please-input-nickname'));
    }

    if (!confirmPassword.trim()) {
      setConfirmPasswordError(t('please-input-password-again'));
    }

    if (!email.trim()) {
      setEmailError(t('please-input-email'));
    }

    if (confirmPassword && password !== confirmPassword) {
      setConfirmPasswordError(t('passwords-do-not-match'));
      return;
    }

    if (!canSubmit) return;
    setIsLoading(true);
    const result = await ipc.auth.register({ account, password, email, name: username, locale: ipc.systemSettings.locale.get() });

    if (result.ok) openAlertDialog(t(result.message ?? '', { '0': email }), onBackToLoginButtonClick);
    else showFailure(result.error);

    setIsLoading(false);
  };

  const handleBackToLoginButtonClick = () => {
    onBackToLoginButtonClick();
  };

  return (
    <main className="flex flex-1 flex-col items-center justify-center bg-background-secondary" style={isVisible ? {} : { display: 'none' }}>
      <main className="flex flex-1 flex-col items-center justify-center w-full h-[60%]">
        <form className="flex flex-col gap-[10px] items-center justify-center w-[300px]" onSubmit={handleSubmit}>
          {isLoading ? (
            <>
              <div className="text-[12px] text-text-color-secondary">{`${t('registering')}...`}</div>
              <div className="flex items-center justify-center w-[256px] h-[12px] bg-[url('/icon_loading.gif')] bg-no-repeat bg-center bg-cover" />
            </>
          ) : (
            <>
              <div className="flex flex-col gap-[3px] w-full">
                <div className="flex items-center w-full">
                  <div className="inline-block w-[80px] pr-[10px] text-[12px] text-text-color-secondary text-right">{t('account')}</div>
                  <input
                    type="text"
                    name="account"
                    value={account}
                    onChange={handleInputChange}
                    onBlur={handleInputBlur}
                    placeholder={t('please-input-account')}
                    className="relative flex-1 h-[29px] p-[8px] bg-background border border-border shadow-input-inset hover:border-border-secondary transition-shadow duration-300 ease-[ease]"
                    style={accountError ? { borderColor: 'var(--text-warning)' } : {}}
                  />
                </div>
                {accountError ? <div className="ml-[80px] text-text-warning">{accountError}</div> : <div className="ml-[80px] text-text-color-quaternary">{t('account-hint')}</div>}
              </div>
              <div className="flex flex-col gap-[3px] w-full">
                <div className="flex items-center w-full">
                  <div className="inline-block w-[80px] pr-[10px] text-[12px] text-text-color-secondary text-right">{t('password')}</div>
                  <input
                    type="password"
                    name="password"
                    value={password}
                    onChange={handleInputChange}
                    onBlur={handleInputBlur}
                    placeholder={t('please-input-password')}
                    className="relative flex-1 h-[29px] p-[8px] bg-background border border-border shadow-input-inset hover:border-border-secondary transition-shadow duration-300 ease-[ease]"
                    style={passwordError ? { borderColor: 'var(--text-warning)' } : {}}
                  />
                </div>
                {passwordError ? <div className="ml-[80px] text-text-warning">{passwordError}</div> : <div className="ml-[80px] text-text-color-quaternary">{t('password-hint')}</div>}
              </div>
              <div className="flex flex-col gap-[3px] w-full">
                <div className="flex items-center w-full">
                  <div className="inline-block w-[80px] pr-[10px] text-[12px] text-text-color-secondary text-right">{t('confirm-password')}</div>
                  <input
                    type="password"
                    name="confirmPassword"
                    value={confirmPassword}
                    onChange={handleInputChange}
                    onBlur={handleInputBlur}
                    placeholder={t('please-input-password-again')}
                    className="relative flex-1 h-[29px] p-[8px] bg-background border border-border shadow-input-inset hover:border-border-secondary transition-shadow duration-300 ease-[ease]"
                    style={confirmPasswordError ? { borderColor: 'var(--text-warning)' } : {}}
                  />
                </div>
                {confirmPasswordError ? (
                  <div className="ml-[80px] text-text-warning">{confirmPasswordError}</div>
                ) : (
                  <div className="ml-[80px] text-text-color-quaternary">{t('repeat-password-hint')}</div>
                )}
              </div>
              <div className="flex flex-col gap-[3px] w-full">
                <div className="flex items-center w-full">
                  <div className="inline-block w-[80px] pr-[10px] text-[12px] text-text-color-secondary text-right">{t('email')}</div>
                  <input
                    type="email"
                    name="email"
                    value={email}
                    onChange={handleInputChange}
                    onBlur={handleInputBlur}
                    placeholder={t('please-input-email')}
                    className="relative flex-1 h-[29px] p-[8px] bg-background border border-border shadow-input-inset hover:border-border-secondary transition-shadow duration-300 ease-[ease]"
                    style={emailError ? { borderColor: 'var(--text-warning)' } : {}}
                  />
                </div>
                {emailError ? <div className="ml-[80px] text-text-warning">{emailError}</div> : <div className="ml-[80px] text-text-color-quaternary">{t('email-hint')}</div>}
              </div>
              <div className="flex flex-col gap-[3px] w-full">
                <div className="flex items-center w-full">
                  <div className="inline-block w-[80px] pr-[10px] text-[12px] text-text-color-secondary text-right">{t('nickname')}</div>
                  <input
                    name="username"
                    value={username}
                    onChange={handleInputChange}
                    onBlur={handleInputBlur}
                    placeholder={t('please-input-nickname')}
                    className="relative flex-1 h-[29px] p-[8px] bg-background border border-border shadow-input-inset hover:border-border-secondary transition-shadow duration-300 ease-[ease]"
                    style={usernameError ? { borderColor: 'var(--text-warning)' } : {}}
                  />
                </div>
                {usernameError ? <div className="ml-[80px] text-text-warning">{usernameError}</div> : <div className="ml-[80px] text-text-color-quaternary">{t('nickname-hint')}</div>}
              </div>
              <button
                className="w-[200px] h-[42px] mt-[10px] text-text-inverse cursor-pointer bg-button-auth rounded-[4px] hover:bg-button-auth-hover active:bg-button-auth disabled:cursor-not-allowed disabled:bg-button-auth disabled:opacity-60"
                onClick={handleSubmit}
                disabled={!canSubmit}
              >
                {t('register')}
              </button>
            </>
          )}
        </form>
      </main>
      <div className="flex items-center justify-start w-full px-[15px] py-[10px] mt-auto text-[12px] text-text-color-quaternary bg-footer-background border-t border-t-border">
        <div
          className="flex items-end no-underline cursor-pointer hover:text-main-color before:min-w-[14px] before:min-h-[14px] before:mr-[5px] before:align-middle before:content-[''] before:bg-no-repeat before:bg-[position:0_0]"
          onClick={handleBackToLoginButtonClick}
        >
          {t('back-to-login')}
        </div>
      </div>
    </main>
  );
});

RegisterPageComponent.displayName = 'RegisterPageComponent';

const RegisterPage = dynamic(() => Promise.resolve(RegisterPageComponent), { ssr: false });

export default RegisterPage;
