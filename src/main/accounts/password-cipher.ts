import type { SafeStorage } from 'electron';

import Logger from '@/utils/logger';

export type PasswordCipher = {
  encrypt: (password: string) => string | null;
  decrypt: (encryptedPassword: string) => string | null;
};

type SystemStorage = Pick<SafeStorage, 'decryptString' | 'encryptString' | 'getSelectedStorageBackend' | 'isEncryptionAvailable'>;

function logCipherError(action: string, error: unknown): void {
  new Logger('ACCOUNTS').error(`${action} a saved password failed: ${error instanceof Error ? error.message : String(error)}`);
}

// On macOS nothing here may be called, not even isEncryptionAvailable: the first call after an update opens a Keychain dialog that blocks the main process until the user answers.
function isEncryptionAvailable(platform: NodeJS.Platform, systemStorage: SystemStorage): boolean {
  if (platform === 'win32') return systemStorage.isEncryptionAvailable();
  if (platform !== 'linux') return false;

  // Without a keyring Chromium encrypts with a key that is the same on every computer.
  if (['basic_text', 'unknown'].includes(systemStorage.getSelectedStorageBackend())) return false;

  return systemStorage.isEncryptionAvailable();
}

export function createPasswordCipher(platform: NodeJS.Platform, systemStorage: SystemStorage): PasswordCipher {
  return {
    encrypt: (password) => {
      try {
        return isEncryptionAvailable(platform, systemStorage) ? systemStorage.encryptString(password).toString('base64') : null;
      } catch (e) {
        logCipherError('Encrypting', e);
        return null;
      }
    },
    decrypt: (encryptedPassword) => {
      try {
        return isEncryptionAvailable(platform, systemStorage) ? systemStorage.decryptString(Buffer.from(encryptedPassword, 'base64')) : null;
      } catch (e) {
        logCipherError('Decrypting', e);
        return null;
      }
    },
  };
}
