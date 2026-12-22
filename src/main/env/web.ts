import { store, eventEmitter } from '@/main/web';

import { Env } from '@/utils/env';
import type { EnvType } from '@/utils/env';

export async function changeEnvironment(environment: 'prod' | 'dev'): Promise<void> {
  store.set('env', environment);
  await Env.load(environment);
  eventEmitter.emit('env', environment);
}

export function getEnv(): EnvType {
  return Env.get();
}
