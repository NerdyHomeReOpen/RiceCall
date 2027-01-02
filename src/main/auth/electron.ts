import { BrowserWindow, ipcMain } from 'electron';

import { SESSION_FAILURES, isFailureIn } from '@/shared/api-error';
import type { ApiFailure, ApiResult } from '@/shared/http';

import { setToken, getToken, removeToken, setTokenRenewer } from '@/api';
import { emitApiFailure } from '@/api/failure-events';

import { toFailureDialog } from '@/utils/failure-message';
import Logger from '@/utils/logger';

import { createPopup, closeAllPopups, mainWindow, authWindow, store, setTrayDetail, showApp, showMainWindow, takeDeepLink } from '@/main/electron';
import { connectSocket, disconnectSocket } from '@/main/socket/electron';

import { OUTDATED_LOGIN, startLoginRequest } from './login-request';
import { convertStoredLogin, createLoginToken } from './login-token';
import { renewSession } from './renewal';
import { login as _login, register as _register, autoLogin as _autoLogin } from './requests';
import { isLoginRefused } from './stored-login';

let passingToken = '';

export const loginToken = createLoginToken(() => store, { read: () => passingToken, write: (token) => (passingToken = token) });

async function register(formData: { account: string; password: string; email: string; name: string; locale: string }): Promise<ApiResult<null>> {
  return await _register(formData);
}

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
    connectSocket();
    setTrayDetail(true);

    // Whoever has gone to another program since they pressed the button stays there.
    if (BrowserWindow.getFocusedWindow()) showApp();
    else showMainWindow();

    authWindow?.hide();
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

  // The next user does not go where this one was invited.
  takeDeepLink();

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
    getStoredToken: loginToken.get,
    saveToken: (token) => {
      loginToken.renew(token);
      setToken(token);
    },
  });
}

export async function autoLogin(token: string): Promise<ApiResult<{ token: string }>> {
  const result = await _autoLogin(token);

  // The answer is about a login that is no longer stored: the user logged in by hand or changed the server.
  if (loginToken.get() !== token) return result;

  if (result.ok) {
    loginToken.renew(result.data.token);
    if (pendingLogins) return result;
    setToken(result.data.token);
    connectSocket();
    setTrayDetail(true);
    showMainWindow();
    authWindow?.hide();
    return result;
  }

  if (isLoginRefused(result.error)) loginToken.clear();
  const dialog = toFailureDialog(result.error);

  // The login screen is already showing, so a stale token opens nothing.
  if (dialog) void createPopup('dialogError', 'dialogError', dialog, true);
  else if (!isFailureIn(result.error, SESSION_FAILURES)) emitApiFailure(result.error);

  return result;
}

// Without a login the login page, which is already shown, stays.
export async function openLogin(): Promise<void> {
  if (store.get('token')) {
    try {
      convertStoredLogin(store, loginToken, await authWindow?.webContents.executeJavaScript("localStorage.getItem('login-account')"));
    } catch (e) {
      // The login page did not load, so the next start asks it again.
      new Logger('AUTH').error(`Reading the last account failed: ${e instanceof Error ? e.message : String(e)}`);

      return;
    }
  }

  const token = loginToken.get();

  // The user may have logged in by hand while the page was asked.
  if (token && !getToken()) await autoLogin(token);
}

export function registerAuthHandlers(): void {
  setTokenRenewer(renewToken);

  ipcMain.handle('auth-login', async (_, formData: { account: string; password: string; isAutoLoginEnabled: boolean }) => {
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
