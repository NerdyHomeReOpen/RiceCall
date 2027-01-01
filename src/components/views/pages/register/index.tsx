import dynamic from 'next/dynamic';
import React, { useRef, useState } from 'react';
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

import RegisterField from './RegisterField';

interface RegisterPageProps {
  isVisible: boolean;
  onBackToLoginButtonClick: () => void;
}

const RegisterPageComponent: React.FC<RegisterPageProps> = React.memo(({ isVisible, onBackToLoginButtonClick }) => {
  const { t } = useTranslation();
  const accountRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const confirmPasswordRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const usernameRef = useRef<HTMLInputElement>(null);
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
      if (confirmPassword) setConfirmPasswordError(validateConfirmPassword(confirmPassword, value));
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

    // From top to bottom, as the fields stand on the page.
    const checks = [
      { ref: accountRef, setError: setAccountError, error: account.trim() ? validateAccount(account) : t('please-input-account') },
      { ref: passwordRef, setError: setPasswordError, error: password.trim() ? validatePassword(password) : t('please-input-password') },
      { ref: confirmPasswordRef, setError: setConfirmPasswordError, error: confirmPassword.trim() ? validateConfirmPassword(confirmPassword, password) : t('please-input-password-again') },
      { ref: emailRef, setError: setEmailError, error: email.trim() ? validateEmail(email) : t('please-input-email') },
      { ref: usernameRef, setError: setUsernameError, error: username.trim() ? validateUsername(username) : t('please-input-nickname') },
    ];

    checks.forEach(({ setError, error }) => setError(error));
    const firstWrong = checks.find(({ error }) => error);

    if (firstWrong) {
      firstWrong.ref.current?.focus();
      return;
    }

    setIsLoading(true);
    const result = await ipc.auth.register({ account: account.trim(), password, email, name: username.trim(), locale: ipc.systemSettings.locale.get() });

    if (result.ok) openAlertDialog(result.message ?? '', { '0': email }, onBackToLoginButtonClick);
    else showFailure(result.error);

    setIsLoading(false);
  };

  const handleBackToLoginButtonClick = () => {
    onBackToLoginButtonClick();
  };

  return (
    <main className="auth-page" style={isVisible ? {} : { display: 'none' }}>
      <div className="auth-scroll">
        {isLoading ? (
          <div className="flex flex-col gap-[10px] items-center my-auto">
            <div className="text-[12px] font-bold text-text-auth-loading">{`${t('registering')}...`}</div>
            <div className="w-[256px] h-[12px] bg-[url('/icon_loading.gif')]" />
          </div>
        ) : (
          <form className="auth-body justify-evenly" onSubmit={handleSubmit}>
            <div className="flex flex-col gap-[6px] w-[610px] max-w-full">
              <RegisterField
                ref={accountRef}
                name="account"
                label={t('account')}
                value={account}
                placeholder={t('please-input-account')}
                hint={t('account-hint')}
                error={accountError}
                isValid={!accountError && !validateAccount(account)}
                onChange={handleInputChange}
                onBlur={handleInputBlur}
              />
              <RegisterField
                ref={passwordRef}
                name="password"
                type="password"
                label={t('password')}
                value={password}
                placeholder={t('please-input-password')}
                hint={t('password-hint')}
                error={passwordError}
                isValid={!passwordError && !validatePassword(password)}
                onChange={handleInputChange}
                onBlur={handleInputBlur}
              />
              <RegisterField
                ref={confirmPasswordRef}
                name="confirmPassword"
                type="password"
                label={t('confirm-password')}
                value={confirmPassword}
                placeholder={t('please-input-password-again')}
                hint={t('repeat-password-hint')}
                error={confirmPasswordError}
                isValid={!!confirmPassword && !confirmPasswordError && !validateConfirmPassword(confirmPassword, password)}
                onChange={handleInputChange}
                onBlur={handleInputBlur}
              />
              <RegisterField
                ref={emailRef}
                name="email"
                type="email"
                label={t('email')}
                value={email}
                placeholder={t('please-input-email')}
                hint={t('email-hint')}
                error={emailError}
                isValid={!emailError && !validateEmail(email)}
                onChange={handleInputChange}
                onBlur={handleInputBlur}
              />
              <RegisterField
                ref={usernameRef}
                name="username"
                label={t('nickname')}
                value={username}
                placeholder={t('please-input-nickname')}
                hint={t('nickname-hint')}
                error={usernameError}
                isValid={!usernameError && !validateUsername(username)}
                onChange={handleInputChange}
                onBlur={handleInputBlur}
              />
            </div>
            <button className="auth-button" onClick={handleSubmit}>
              {t('register-now')}
            </button>
          </form>
        )}
      </div>
      <div className="auth-footer">
        <div className="auth-link" onClick={handleBackToLoginButtonClick}>
          {t('back-to-login')}
        </div>
      </div>
    </main>
  );
});

RegisterPageComponent.displayName = 'RegisterPageComponent';

const RegisterPage = dynamic(() => Promise.resolve(RegisterPageComponent), { ssr: false });

export default RegisterPage;
