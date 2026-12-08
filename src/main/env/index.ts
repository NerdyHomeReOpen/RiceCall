import { modules } from '@/main/modules';

export const env = {
  change: (environment: 'prod' | 'dev'): void => {
    modules.default.changeEnvironment(environment);
  },
};
