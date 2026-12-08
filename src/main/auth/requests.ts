import { post } from '@/api';

import packageJson from '../../../package.json' with { type: 'json' };

type RegisterForm = {
  account: string;
  password: string;
  email: string;
  username: string;
  locale: string;
};

type LoginForm = {
  account: string;
  password: string;
};

export async function register(formData: RegisterForm): Promise<{ success: true; message: string } | { success: false }> {
  const res = await post('/account/register', formData);
  if (!res || typeof res !== 'object' || !('message' in res) || typeof res.message !== 'string') return { success: false };
  return { success: true, message: res.message };
}

export async function login(formData: LoginForm): Promise<{ success: true; token: string } | { success: false }> {
  const res = await post('/account/login', { ...formData, version: packageJson.version });
  if (!res || typeof res !== 'object' || !('token' in res) || typeof res.token !== 'string') return { success: false };
  return { success: true, token: res.token };
}

export async function autoLogin(token: string): Promise<{ success: true; token: string } | { success: false }> {
  const res = await post('/token/verify', { token, version: packageJson.version });
  if (!res || typeof res !== 'object' || !('token' in res) || typeof res.token !== 'string') return { success: false };
  return { success: true, token: res.token };
}
