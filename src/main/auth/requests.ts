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
  const { message } = await post('/account/register', formData);
  return { success: true, message };
}

export async function login(formData: LoginForm): Promise<{ success: true; token: string } | { success: false }> {
  const { data } = await post('/account/login', { ...formData, version: packageJson.version });
  return { success: true, token: data.token };
}

export async function autoLogin(token: string): Promise<{ success: true; token: string } | { success: false }> {
  const { data } = await post('/token/verify', { token, version: packageJson.version });
  return { success: true, token: data.token };
}
