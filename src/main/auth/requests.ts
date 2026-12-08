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
  const response = await post('/account/register', formData);
  if (!response || typeof response !== 'object' || !('message' in response) || typeof response.message !== 'string') return { success: false };
  return { success: true, message: response.message };
}

export async function login(formData: LoginForm): Promise<{ success: true; token: string } | { success: false }> {
  const response = await post('/account/login', { ...formData, version: packageJson.version });
  if (!response || typeof response !== 'object' || !('token' in response) || typeof response.token !== 'string') return { success: false };
  return { success: true, token: response.token };
}

export async function autoLogin(token: string): Promise<{ success: true; token: string } | { success: false }> {
  const response = await post('/token/verify', { token, version: packageJson.version });
  if (!response || typeof response !== 'object' || !('token' in response) || typeof response.token !== 'string') return { success: false };
  return { success: true, token: response.token };
}
