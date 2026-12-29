import type * as Types from '@/types';

import { modules } from '@/main/modules';

export const textField = {
  edit: (command: Types.TextFieldCommand): void => {
    modules.default.editText(command);
  },
  onMenu: (callback: (state: Types.TextFieldMenuState) => void): (() => void) => {
    return modules.default.listen('text-field-menu', callback);
  },
};
