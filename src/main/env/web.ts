import { loginToken } from '@/main/auth/web';
import { dropLoginRequest } from '@/main/auth/login-request';
import { store, eventEmitter } from '@/main/web';

import { Env } from '@/utils/env';
import type { EnvType } from '@/utils/env';

export async function changeEnvironment(environment: 'prod' | 'dev'): Promise<void> {
  // A login belongs to the server that gave it and is never sent to another one.
  if (environment !== store.get('env')) {
    loginToken.clear();
    dropLoginRequest();
  }

  store.set('env', environment);
  await Env.load(environment);
  eventEmitter.emit('env', environment);
}

export function getEnv(): EnvType {
  return Env.get();
}
