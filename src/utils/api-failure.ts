import { createApiFailureHandler } from '@/utils/api-failure-table';

import { appUpdate } from '@/main/app-update';
import { auth } from '@/main/auth';
import { popup } from '@/main/popup';

export const handleApiFailure = createApiFailureHandler({
  logout: () => auth.logout(),
  openUpdate: () => appUpdate.startRequired(),
  openAlert: (message, parameter) => void popup.open('dialogAlert', 'dialogAlert', { message, parameter }),
  openError: (message, parameter) => void popup.open('dialogError', 'dialogError', { message, parameter }),
});
