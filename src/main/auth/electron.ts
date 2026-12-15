import { ipcMain } from 'electron';

import { setToken, getToken, removeToken, isInvalidTokenError, setTokenRenewer } from '@/api';

import { createPopup, closeAllPopups, mainWindow, authWindow, store, setTrayDetail } from '@/main/electron';
import { connectSocket, disconnectSocket, setSocketToken } from '@/main/socket/electron';

import { login as _login, register as _register, autoLogin as _autoLogin } from './requests';

export async function login(formData: { account: string; password: string }): Promise<{ success: true; token: string } | { success: false }> {
  return await _login(formData)
    .then((response) => {
      if (response.success) {
        store.set('token', response.token);
        setToken(response.token);
        connectSocket(response.token);
        setTrayDetail(true);
        mainWindow?.showInactive();
        authWindow?.hide();
      }

      return response;
    })
    .catch((e: unknown) => {
      const error = e instanceof Error ? e : new Error(String(e));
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
  return await _register(formData).catch((e: unknown) => {
    const error = e instanceof Error ? e : new Error(String(e));
    createPopup('dialogError', 'dialogError', { error }, true);
    return { success: false };
  });
}

// Only a rejected token ends the session; a network error must not log the user out.
export async function renewToken(): Promise<boolean> {
  const token = getToken();

  try {
    const response = token ? await _autoLogin(token) : { success: false as const };

    if (response.success) {
      store.set('token', response.token);
      setToken(response.token);
      setSocketToken(response.token);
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
    .then((response) => {
      if (response.success) {
        store.set('token', response.token);
        setToken(response.token);
        connectSocket(response.token);
        setTrayDetail(true);
        mainWindow?.showInactive();
        authWindow?.hide();
      } else {
        store.set('token', '');
        removeToken();
      }

      return response;
    })
    .catch((e: unknown) => {
      store.set('token', '');
      const error = e instanceof Error ? e : new Error(String(e));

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
