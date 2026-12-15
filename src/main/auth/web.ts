import { setToken, getToken, removeToken, isInvalidTokenError } from '@/api';

import { createPopup, store } from '@/main/web';
import { connectSocket, disconnectSocket, setSocketToken } from '@/main/socket/web';

import { login as _login, register as _register, autoLogin as _autoLogin } from './requests';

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
      const error = e instanceof Error ? e : new Error(String(e));
      createPopup('dialogError', 'dialogError', { error }, true);
      return { success: false };
    });
}

export async function logout(): Promise<void> {
  store.set('token', '');
  removeToken();
  disconnectSocket();
  window.location.href = '/auth';
}

export async function register(formData: { account: string; password: string; email: string; username: string; locale: string }): Promise<{ success: true; message: string } | { success: false }> {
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
      const error = e instanceof Error ? e : new Error(String(e));

      // The login screen is already showing, so a stale token needs no error on top of it.
      if (!isInvalidTokenError(error)) createPopup('dialogError', 'dialogError', { error }, true);

      return { success: false };
    });
}
