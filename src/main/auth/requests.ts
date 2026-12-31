import type { ApiResult } from '@/shared/http';

import { post } from '@/api';

import packageJson from '../../../package.json' with { type: 'json' };

type RegisterForm = {
  account: string;
  password: string;
  email: string;
  name: string;
  locale: string;
};

type LoginForm = {
  account: string;
  password: string;
};

export async function register(formData: RegisterForm): Promise<ApiResult<null>> {
  const result = await post('/account/register', formData);
  return result.ok ? { ...result, data: null } : result;
}

export async function login(formData: LoginForm): Promise<ApiResult<{ token: string }>> {
  return await post('/account/login', { ...formData, version: packageJson.version }, { isSessionCheck: true });
}

export async function autoLogin(token: string): Promise<ApiResult<{ token: string }>> {
  return await post('/token/verify', { token, version: packageJson.version }, { isSessionCheck: true });
}
