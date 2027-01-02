import type * as Types from '@/types';

import Logger from '@/utils/logger';

// The browser has its own menu for text fields.
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- Parameter kept to match Electron IPC handler signature
export function editText(_command: Types.TextFieldCommand): void {
  new Logger('TEXT_FIELD').info('The menu of text fields is only available in the desktop version');
}
