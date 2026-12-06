import { ipcMain } from 'electron';

import { setToken, getToken, removeToken, isInvalidTokenError, setTokenRenewer } from '@/api';

import { login as _login, register as _register, autoLogin as _autoLogin } from '@/services';

import { createPopup, closeAllPopups, mainWindow, authWindow, store, setTrayDetail } from '@/main/electron';
import { connectSocket, disconnectSocket, setSocketToken } from '@/main/socket/electron';

export async function login(formData: { account: string; password: string }): Promise<{ success: true; token: string } | { success: false }> {
  return await _login(formData)
    .then((res) => {
      if (res.success) {
        store.set('token', res.token);
        setToken(res.token);
        connectSocket(res.token);
        setTrayDetail(true);
        mainWindow?.showInactive();
        authWindow?.hide();
      }

      return res;
    })
    .catch((e) => {
      const error = e instanceof Error ? e : new Error('Unknown error');
      createPopup('dialogError', 'dialogError', { error }, true);
      return { success: false };
    });
}

export async function logout(): Promise<void> {
  store.set('token', '');
  removeToken();
  disconnectSocket();
  setTrayDetail(false);
  mainWindow?.reload();
  mainWindow?.hide();
  authWindow?.showInactive();
  closeAllPopups();
}

async function register(formData: { account: string; password: string; email: string; username: string; locale: string }) {
  return await _register(formData).catch((e) => {
    const error = e instanceof Error ? e : new Error('Unknown error');
    createPopup('dialogError', 'dialogError', { error }, true);
    return { success: false };
  });
}

// Renews a rejected token through /token/verify, as auto-login does. A token that cannot be renewed ends the session
// and opens the login screen; other failures, such as a network error, leave the session alone.
export async function renewToken(): Promise<boolean> {
  const token = getToken();

  try {
    const res = token ? await _autoLogin(token) : { success: false as const };

    if (res.success) {
      store.set('token', res.token);
      setToken(res.token);
      setSocketToken(res.token);
      return true;
    }
  } catch (e) {
    if (!(e instanceof Error && isInvalidTokenError(e))) return false;
  }

  await logout();
  return false;
}

export async function autoLogin(token: string): Promise<{ success: true; token: string } | { success: false }> {
  return await _autoLogin(token)
    .then((res) => {
      if (res.success) {
        store.set('token', res.token);
        setToken(res.token);
        connectSocket(res.token);
        setTrayDetail(true);
        mainWindow?.showInactive();
        authWindow?.hide();
      } else {
        store.set('token', '');
        removeToken();
      }

      return res;
    })
    .catch((e) => {
      store.set('token', '');
      const error = e instanceof Error ? e : new Error('Unknown error');

      // The login screen is already showing, so a stale token needs no error on top of it.
      if (!isInvalidTokenError(error)) createPopup('dialogError', 'dialogError', { error }, true);

      return { success: false };
    });
}

export function registerAuthHandlers(): void {
  setTokenRenewer(renewToken);

  ipcMain.handle('auth-login', async (_, formData: { account: string; password: string }) => {
    return await login(formData);
  });

  ipcMain.handle('auth-logout', async () => {
    return await logout();
  });

  ipcMain.handle('auth-register', async (_, formData: { account: string; password: string; email: string; username: string; locale: string }) => {
    return await register(formData);
  });

  ipcMain.handle('auth-auto-login', async (_, token: string) => {
    return await autoLogin(token);
  });
}
