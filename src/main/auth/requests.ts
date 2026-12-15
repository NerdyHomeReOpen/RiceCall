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

function hasStringProperty<K extends string>(value: unknown, key: K): value is Record<K, string> {
  return Boolean(value && typeof value === 'object' && key in value && typeof (value as Record<K, unknown>)[key] === 'string');
}

export async function register(formData: RegisterForm): Promise<{ success: true; message: string } | { success: false }> {
  const response = await post('/account/register', formData);
  if (!hasStringProperty(response, 'message')) return { success: false };
  return { success: true, message: response.message };
}

export async function login(formData: LoginForm): Promise<{ success: true; token: string } | { success: false }> {
  const response = await post('/account/login', { ...formData, version: packageJson.version });
  if (!hasStringProperty(response, 'token')) return { success: false };
  return { success: true, token: response.token };
}

export async function autoLogin(token: string): Promise<{ success: true; token: string } | { success: false }> {
  const response = await post('/token/verify', { token, version: packageJson.version });
  if (!hasStringProperty(response, 'token')) return { success: false };
  return { success: true, token: response.token };
}
