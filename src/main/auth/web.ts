import { SESSION_FAILURES, isFailureIn } from '@/shared/api-error';
import type { ApiFailure, ApiResult } from '@/shared/http';

import { setToken, getToken, removeToken } from '@/api';
import { emitApiFailure } from '@/api/failure-events';

import { toFailureDialog } from '@/utils/failure-message';

import { goToLoginPage, isLoginPage, openFailureDialog, store } from '@/main/web';
import { connectSocket, disconnectSocket, setSocketToken } from '@/main/socket/web';

import { OUTDATED_LOGIN, startLoginRequest } from './login-request';
import { createLoginToken } from './login-token';
import { renewSession } from './renewal';
import { login as _login, register as _register, autoLogin as _autoLogin } from './requests';
import { isLoginRefused } from './stored-login';

const TAB_TOKEN_KEY = 'login-token';

// The storage of the tab stays when the page is loaded again and ends with the tab.
export const loginToken = createLoginToken(() => store, {
  read: () => sessionStorage.getItem(TAB_TOKEN_KEY) ?? '',
  write: (token) => (token ? sessionStorage.setItem(TAB_TOKEN_KEY, token) : sessionStorage.removeItem(TAB_TOKEN_KEY)),
});

let pendingLogins = 0;

export async function login({ isAutoLoginEnabled, ...formData }: { account: string; password: string; isAutoLoginEnabled: boolean }): Promise<ApiResult<{ token: string }>> {
  const isLatest = startLoginRequest();
  pendingLogins++;
  const result = await _login(formData);
  pendingLogins--;
  if (!isLatest()) return OUTDATED_LOGIN;

  if (result.ok) {
    loginToken.start(result.data.token, isAutoLoginEnabled);
    setToken(result.data.token);
    window.location.href = '/';
  } else {
    emitApiFailure(result.error);
  }

  return result;
}

// Without a session there is nothing to end: the failure listener also runs for a refused login, and logging out then would close the login screen's popups.
export async function logout(reason?: ApiFailure): Promise<void> {
  if (!getToken()) return;
  loginToken.clear();
  removeToken();
  disconnectSocket();
  goToLoginPage();
  const dialog = reason && toFailureDialog(reason);
  if (dialog) openFailureDialog({ type: 'dialogError', data: dialog });
}

export async function register(formData: { account: string; password: string; email: string; name: string; locale: string }): Promise<ApiResult<null>> {
  return await _register(formData);
}

export async function renewToken(): Promise<ApiResult<null>> {
  return await renewSession(getToken(), {
    verify: _autoLogin,
    getStoredToken: loginToken.get,
    saveToken: (token) => {
      loginToken.renew(token);
      setToken(token);
      setSocketToken(token);
    },
  });
}

export async function autoLogin(token: string): Promise<ApiResult<{ token: string }>> {
  let isPageClosing = false;
  const handlePageClose = () => void (isPageClosing = true);
  window.addEventListener('beforeunload', handlePageClose);
  const result = await _autoLogin(token);
  window.removeEventListener('beforeunload', handlePageClose);

  // Reloading the page ends the request, and in Firefox and Safari going to the login page now would replace the reload. The next page asks again.
  if (isPageClosing && !result.ok) return result;

  // The answer is about a login that is no longer stored: the user logged in by hand or changed the server, or another tab stored a newer one.
  if (loginToken.get() !== token) {
    if (!isLoginPage()) goToLoginPage();
    return result;
  }

  if (result.ok) {
    loginToken.renew(result.data.token);

    if (!isLoginPage()) {
      setToken(result.data.token);
      connectSocket(result.data.token);
    } else if (!pendingLogins) {
      window.location.replace('/');
    }

    return result;
  }

  if (isLoginRefused(result.error)) loginToken.clear();
  if (!isLoginPage()) goToLoginPage();
  const dialog = toFailureDialog(result.error);

  // The login screen is already showing, so a stale token opens nothing.
  if (dialog) openFailureDialog({ type: 'dialogError', data: dialog });
  else if (!isFailureIn(result.error, SESSION_FAILURES)) emitApiFailure(result.error);

  return result;
}
