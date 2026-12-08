import { store, eventEmitter } from '@/main/web';

import { Env } from '@/utils/env';
import type { EnvType } from '@/utils/env';

export function changeEnv(enviroment: 'prod' | 'dev'): void {
  store.set('env', enviroment);
  Env.load(enviroment);
  eventEmitter.emit('env', enviroment);
}

export function getEnv(): EnvType {
  return Env.get();
}
