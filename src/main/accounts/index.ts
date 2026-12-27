import type * as Types from '@/types';

import { modules } from '@/main/modules';

export const accounts = {
  get: (): Record<string, Types.RememberedAccount> => {
    return modules.default.getAccounts();
  },
  getPassword: (account: string): string => {
    return modules.default.getAccountPassword(account);
  },
  add: (account: string, data: Types.RememberedAccount & { password: string }): void => {
    modules.default.addAccount(account, data);
  },
  delete: (account: string): void => {
    modules.default.deleteAccount(account);
  },
  onUpdate: (callback: (accounts: Record<string, Types.RememberedAccount>) => void): (() => void) => {
    return modules.default.listen('accounts', callback);
  },
};
