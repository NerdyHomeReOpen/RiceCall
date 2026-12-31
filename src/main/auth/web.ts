import { SESSION_FAILURES, isFailureIn } from '@/shared/api-error';
import type { ApiFailure, ApiResult } from '@/shared/http';

import { setToken, getToken, removeToken } from '@/api';
import { emitApiFailure } from '@/api/failure-events';

import { toFailureDialog } from '@/utils/failure-message';

import { goToLoginPage, isLoginPage, openFailureDialog, store } from '@/main/web';
import { connectSocket, disconnectSocket, setSocketToken } from '@/main/socket/web';

import { OUTDATED_LOGIN, startLoginRequest } from './login-request';
import { renewSession } from './renewal';
import { login as _login, register as _register, autoLogin as _autoLogin } from './requests';
import { isLoginRefused } from './stored-login';

let pendingLogins = 0;

export async function login(formData: { account: string; password: string }): Promise<ApiResult<{ token: string }>> {
  const isLatest = startLoginRequest();
  pendingLogins++;
  const result = await _login(formData);
  pendingLogins--;
  if (!isLatest()) return OUTDATED_LOGIN;

  if (result.ok) {
    store.set('token', result.data.token);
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
  store.set('token', '');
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
    getStoredToken: () => store.get('token'),
    saveToken: (token) => {
      store.set('token', token);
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
  if (store.get('token') !== token) {
    if (!isLoginPage()) goToLoginPage();
    return result;
  }

  if (result.ok) {
    store.set('token', result.data.token);

    if (!isLoginPage()) {
      setToken(result.data.token);
      connectSocket(result.data.token);
    } else if (!pendingLogins) {
      window.location.replace('/');
    }

    return result;
  }

  if (isLoginRefused(result.error)) store.set('token', '');
  if (!isLoginPage()) goToLoginPage();
  const dialog = toFailureDialog(result.error);

  // The login screen is already showing, so a stale token opens nothing.
  if (dialog) openFailureDialog({ type: 'dialogError', data: dialog });
  else if (!isFailureIn(result.error, SESSION_FAILURES)) emitApiFailure(result.error);

  return result;
}
