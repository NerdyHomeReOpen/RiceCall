import { setToken, getToken, removeToken, isLoginRequired } from '@/api';

import { createApiFailureHandler, toFailure } from '@/utils/api-failure-table';

import { createPopup, store } from '@/main/web';
import { appUpdateStartRequired } from '@/main/app-update/web';
import { connectSocket, disconnectSocket, setSocketToken } from '@/main/socket/web';

import { login as _login, register as _register, autoLogin as _autoLogin } from './requests';

// Same table as the screens use, with this module's own actions.
const handleFailure = createApiFailureHandler({
  logout,
  openUpdate: appUpdateStartRequired,
  openAlert: (message, parameter) => createPopup('dialogAlert', 'dialogAlert', { message, parameter }, true),
  openError: (message, parameter) => createPopup('dialogError', 'dialogError', { message, parameter }, true),
});

export async function login(formData: { account: string; password: string }): Promise<{ success: true; token: string } | { success: false }> {
  return await _login(formData)
    .then((response) => {
      if (response.success) {
        store.set('token', response.token);
        setToken(response.token);
        window.location.href = '/';
      }

      return response as { success: true; token: string };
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
  window.location.href = '/auth';
}

export async function register(formData: { account: string; password: string; email: string; name: string; locale: string }): Promise<{ success: true; message: string } | { success: false }> {
  return await _register(formData).catch((e: unknown) => {
    void handleFailure(toFailure(e), { method: 'POST' });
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
      } else {
        store.set('token', '');
        removeToken();
        window.location.href = '/auth';
      }

      return response;
    })
    .catch((e: unknown) => {
      store.set('token', '');
      removeToken();
      window.location.href = '/auth';

      // No session exists yet, so a stale token opens nothing; the login screen is already showing.
      void handleFailure(toFailure(e), { method: 'POST' });

      return { success: false };
    });
}
