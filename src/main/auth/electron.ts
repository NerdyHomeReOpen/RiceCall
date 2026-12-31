import { ipcMain } from 'electron';

import { SESSION_FAILURES, isFailureIn } from '@/shared/api-error';
import type { ApiFailure, ApiResult } from '@/shared/http';

import { setToken, getToken, removeToken, setTokenRenewer } from '@/api';
import { emitApiFailure } from '@/api/failure-events';

import { toFailureDialog } from '@/utils/failure-message';

import { createPopup, closeAllPopups, mainWindow, authWindow, store, setTrayDetail, showMainWindow } from '@/main/electron';
import { connectSocket, disconnectSocket, setSocketToken } from '@/main/socket/electron';

import { OUTDATED_LOGIN, startLoginRequest } from './login-request';
import { renewSession } from './renewal';
import { login as _login, register as _register, autoLogin as _autoLogin } from './requests';
import { isLoginRefused } from './stored-login';

async function register(formData: { account: string; password: string; email: string; name: string; locale: string }): Promise<ApiResult<null>> {
  return await _register(formData);
}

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
    connectSocket(result.data.token);
    setTrayDetail(true);
    showMainWindow();
    authWindow?.hide();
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
  setTrayDetail(false);
  mainWindow?.reload();
  mainWindow?.hide();
  authWindow?.showInactive();
  closeAllPopups();
  const dialog = reason && toFailureDialog(reason);
  if (dialog) void createPopup('dialogError', 'dialogError', dialog, true);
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
  const result = await _autoLogin(token);

  // The answer is about a login that is no longer stored: the user logged in by hand or changed the server.
  if (store.get('token') !== token) return result;

  if (result.ok) {
    store.set('token', result.data.token);
    if (pendingLogins) return result;
    setToken(result.data.token);
    connectSocket(result.data.token);
    setTrayDetail(true);
    showMainWindow();
    authWindow?.hide();
    return result;
  }

  if (isLoginRefused(result.error)) store.set('token', '');
  const dialog = toFailureDialog(result.error);

  // The login screen is already showing, so a stale token opens nothing.
  if (dialog) void createPopup('dialogError', 'dialogError', dialog, true);
  else if (!isFailureIn(result.error, SESSION_FAILURES)) emitApiFailure(result.error);

  return result;
}

export function registerAuthHandlers(): void {
  setTokenRenewer(renewToken);

  ipcMain.handle('auth-login', async (_, formData: { account: string; password: string }) => {
    return await login(formData);
  });

  ipcMain.handle('auth-logout', async (_, reason?: ApiFailure) => {
    return await logout(reason);
  });

  ipcMain.handle('auth-register', async (_, formData: { account: string; password: string; email: string; name: string; locale: string }) => {
    return await register(formData);
  });

  ipcMain.handle('auth-auto-login', async (_, token: string) => {
    return await autoLogin(token);
  });
}
