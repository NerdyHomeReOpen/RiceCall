import { store, eventEmitter } from '@/main/web';

import { Env } from '@/utils/env';
import type { EnvType } from '@/utils/env';

export function changeEnvironment(environment: 'prod' | 'dev'): void {
  store.set('env', environment);
  Env.load(environment);
  eventEmitter.emit('env', environment);
}

export function getEnv(): EnvType {
  return Env.get();
}
