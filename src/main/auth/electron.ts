import { ipcMain } from 'electron';

import { setToken, getToken, removeToken, isLoginRequired, setTokenRenewer } from '@/api';

import { createApiFailureHandler, toFailure } from '@/utils/api-failure-table';

import { createPopup, closeAllPopups, mainWindow, authWindow, store, setTrayDetail } from '@/main/electron';
import { runRequiredUpdate } from '@/main/app-update/electron';
import { connectSocket, disconnectSocket, setSocketToken } from '@/main/socket/electron';

import { login as _login, register as _register, autoLogin as _autoLogin } from './requests';

// Login, register and auto login fail in the main process, so they use the shared table with the main process's own actions.
const handleFailure = createApiFailureHandler({
  logout,
  openUpdate: () => void runRequiredUpdate(),
  openAlert: (message, parameter) => void createPopup('dialogAlert', 'dialogAlert', { message, parameter }, true),
  openError: (message, parameter) => void createPopup('dialogError', 'dialogError', { message, parameter }, true),
});

async function register(formData: { account: string; password: string; email: string; name: string; locale: string }) {
  return await _register(formData).catch((e: unknown) => {
    void handleFailure(toFailure(e), { method: 'POST' });
    return { success: false };
  });
}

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
      void handleFailure(toFailure(e), { method: 'POST' });
      return { success: false };
    });
}

// Without a session there is nothing to end: renewal and the screens' handler may both log out, and before login it would close the login screen's popups.
export async function logout(): Promise<void> {
  if (!getToken()) return;
  store.set('token', '');
  removeToken();
  disconnectSocket();
  setTrayDetail(false);
  mainWindow?.reload();
  mainWindow?.hide();
  authWindow?.showInactive();
  closeAllPopups();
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
    if (!isLoginRequired(e)) return false;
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

      // No session exists yet, so a stale token opens nothing; the login screen is already showing.
      void handleFailure(toFailure(e), { method: 'POST' });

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

  ipcMain.handle('auth-register', async (_, formData: { account: string; password: string; email: string; name: string; locale: string }) => {
    return await register(formData);
  });

  ipcMain.handle('auth-auto-login', async (_, token: string) => {
    return await autoLogin(token);
  });
}
