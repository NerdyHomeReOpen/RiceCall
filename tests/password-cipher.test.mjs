import assert from 'node:assert/strict';
import { test } from 'node:test';

import { captureErrors, createSafeStorage, untouchableSafeStorage } from './accounts-stubs.mjs';

const { createPasswordCipher } = await import('@/main/accounts/password-cipher');

for (const platform of ['win32', 'linux']) {
  test(`${platform} saves a password encrypted and reads it back`, () => {
    const cipher = createPasswordCipher(platform, createSafeStorage());
    const encrypted = cipher.encrypt('secret-密碼');
    assert.doesNotMatch(Buffer.from(encrypted, 'base64').toString(), /secret/);
    assert.equal(cipher.decrypt(encrypted), 'secret-密碼');
  });

  test(`${platform} without encryption keeps no password`, () => {
    const cipher = createPasswordCipher(platform, createSafeStorage({ isEncryptionAvailable: () => false }));
    assert.equal(cipher.encrypt('secret'), null);
    assert.equal(cipher.decrypt('c2VjcmV0'), null);
  });
}

for (const backend of ['basic_text', 'unknown']) {
  test(`linux with the ${backend} backend keeps no password`, () => {
    const cipher = createPasswordCipher('linux', createSafeStorage({ getSelectedStorageBackend: () => backend }));
    assert.equal(cipher.encrypt('secret'), null);
    assert.equal(cipher.decrypt('c2VjcmV0'), null);
  });
}

test('macOS keeps no password and never touches safeStorage', (t) => {
  const logged = captureErrors(t);
  const cipher = createPasswordCipher('darwin', untouchableSafeStorage);
  assert.equal(cipher.encrypt('secret'), null);
  assert.equal(cipher.decrypt('c2VjcmV0'), null);
  assert.deepEqual(logged, []);
});

test('a saved password that cannot be decrypted reads as none', (t) => {
  const logged = captureErrors(t);
  const cipher = createPasswordCipher('win32', createSafeStorage());
  for (const damaged of ['', 'c2VjcmV0', 'not base64 at all', 7]) assert.equal(cipher.decrypt(damaged), null, String(damaged));
  assert.equal(logged.length, 4);
});

test('a password that cannot be encrypted is not saved, and the log does not show it', (t) => {
  const logged = captureErrors(t);

  const encryptString = () => {
    throw new Error('Error while encrypting the text provided to safeStorage.encryptString.');
  };

  assert.equal(createPasswordCipher('win32', createSafeStorage({ encryptString })).encrypt('secret'), null);
  assert.equal(logged.length, 1);
  assert.doesNotMatch(logged[0], /secret/);
});
