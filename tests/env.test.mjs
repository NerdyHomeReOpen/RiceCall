import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

Object.assign(process.env, {
  MAIN_SERVICE_URL: 'https://api.example',
  MAIN_SERVICE_WS_URL: 'wss://api.example',
  DOCS_BASE_URL: 'https://docs.example',
  WEBSITE_PUBLIC_URL: 'https://www.example',
  SHOW_PUBLIC_URL: 'https://show.example',
  MAIN_SERVICE_DEV_URL: 'https://api-dev.example',
  MAIN_SERVICE_WS_DEV_URL: 'wss://api-dev.example',
  DOCS_BASE_DEV_URL: 'https://docs-dev.example',
  WEBSITE_PUBLIC_DEV_URL: 'https://www-dev.example',
  SHOW_PUBLIC_DEV_URL: 'https://show-dev.example',
  SECRET_TOKEN: 'process-secret-token',
  AWS_SECRET_ACCESS_KEY: 'process-aws-secret',
});

delete process.env.ERROR_SUBMISSION_URL;

const ENV_KEYS = ['DOCS_BASE_URL', 'ERROR_SUBMISSION_URL', 'MAIN_SERVICE_URL', 'MAIN_SERVICE_WS_URL', 'SHOW_PUBLIC_URL', 'WEBSITE_PUBLIC_URL'];
const { Env } = await import('@/utils/env');

async function withElectronMainEnv(files, fn) {
  const require = createRequire(import.meta.url);
  const electronModulePath = require.resolve('electron');
  const hadElectronCache = Object.hasOwn(require.cache, electronModulePath);
  const originalElectronCache = require.cache[electronModulePath];
  const originalCwd = process.cwd();
  const originalElectronVersion = process.versions.electron;
  const originalProcessType = process.type;
  const trackedKeys = ['MAIN_SERVICE_URL', 'MAIN_SERVICE_WS_URL', 'DOCS_BASE_URL', 'WEBSITE_PUBLIC_URL', 'SHOW_PUBLIC_URL', 'ERROR_SUBMISSION_URL', 'SECRET_TOKEN', 'AWS_SECRET_ACCESS_KEY', 'HOST'];
  const originalEnv = Object.fromEntries(trackedKeys.map((key) => [key, process.env[key]]));
  const tempDir = mkdtempSync(join(tmpdir(), 'ricecall-env-test-'));

  try {
    for (const [name, content] of Object.entries(files)) {
      writeFileSync(join(tempDir, name), content, 'utf8');
    }

    require.cache[electronModulePath] = {
      id: electronModulePath,
      filename: electronModulePath,
      loaded: true,
      exports: { app: { isPackaged: false } },
    };

    process.chdir(tempDir);
    process.versions.electron = '39.0.0';
    process.type = 'browser';
    await fn();
  } finally {
    process.chdir(originalCwd);

    if (hadElectronCache) require.cache[electronModulePath] = originalElectronCache;
    else delete require.cache[electronModulePath];

    if (originalElectronVersion === undefined) delete process.versions.electron;
    else process.versions.electron = originalElectronVersion;

    if (originalProcessType === undefined) delete process.type;
    else process.type = originalProcessType;

    for (const key of trackedKeys) {
      if (originalEnv[key] === undefined) delete process.env[key];
      else process.env[key] = originalEnv[key];
    }

    rmSync(tempDir, { recursive: true, force: true });
  }
}

test('outside Electron the test environment uses the built-in dev endpoints', async () => {
  await Env.load('dev');

  assert.deepEqual(
    [Env.get().MAIN_SERVICE_URL, Env.get().MAIN_SERVICE_WS_URL, Env.get().DOCS_BASE_URL, Env.get().WEBSITE_PUBLIC_URL, Env.get().SHOW_PUBLIC_URL],
    ['https://api-dev.example', 'wss://api-dev.example', 'https://docs-dev.example', 'https://www-dev.example', 'https://show-dev.example'],
  );
});

test('switching back to the production environment uses the production endpoints again', async () => {
  await Env.load('dev');
  await Env.load('prod');
  assert.equal(Env.get().MAIN_SERVICE_URL, 'https://api.example');
});

test('unlisted process.env variables are not exposed by Env.get()', async () => {
  await Env.load('prod');
  const currentEnv = Env.get();
  assert.deepEqual(Object.keys(currentEnv).sort(), ENV_KEYS);
  assert.equal('SECRET_TOKEN' in currentEnv, false);
  assert.equal('AWS_SECRET_ACCESS_KEY' in currentEnv, false);
  assert.equal('MAIN_SERVICE_DEV_URL' in currentEnv, false);
});

test('ERROR_SUBMISSION_URL is null when unset or empty and preserves a non-empty URL outside Electron', async () => {
  const original = process.env.ERROR_SUBMISSION_URL;

  try {
    delete process.env.ERROR_SUBMISSION_URL;
    await Env.load('prod');
    assert.strictEqual(Env.get().ERROR_SUBMISSION_URL, null);
    process.env.ERROR_SUBMISSION_URL = '';
    await Env.load('prod');
    assert.strictEqual(Env.get().ERROR_SUBMISSION_URL, null);
    process.env.ERROR_SUBMISSION_URL = 'https://errors.example/submit';
    await Env.load('prod');
    assert.equal(Env.get().ERROR_SUBMISSION_URL, 'https://errors.example/submit');
    await Env.load('dev');
    assert.equal(Env.get().ERROR_SUBMISSION_URL, 'https://errors.example/submit');
  } finally {
    if (original === undefined) delete process.env.ERROR_SUBMISSION_URL;
    else process.env.ERROR_SUBMISSION_URL = original;
  }
});

test('Electron dotenv loading whitelists only EnvType keys and normalizes empty ERROR_SUBMISSION_URL to null', async () => {
  await withElectronMainEnv(
    {
      '.env': [
        'HOST=electron.example',
        'MAIN_SERVICE_URL=https://api.${HOST}',
        'MAIN_SERVICE_WS_URL=wss://ws.${HOST}',
        'DOCS_BASE_URL=https://docs.${HOST}',
        'WEBSITE_PUBLIC_URL=https://www.${HOST}',
        'SHOW_PUBLIC_URL=https://show.${HOST}',
        'ERROR_SUBMISSION_URL=',
        'SECRET_TOKEN=dotenv-secret-token',
        'AWS_SECRET_ACCESS_KEY=dotenv-aws-secret',
      ].join('\n'),
      '.env.dev': ['MAIN_SERVICE_URL=https://dev-api.electron.example', 'ERROR_SUBMISSION_URL=https://errors.electron.example'].join('\n'),
    },
    async () => {
      process.env.ERROR_SUBMISSION_URL = 'https://stale-process-error.example';
      await Env.load('prod');
      const prodEnv = Env.get();
      assert.deepEqual(Object.keys(prodEnv).sort(), ENV_KEYS);
      assert.equal(prodEnv.MAIN_SERVICE_URL, 'https://api.electron.example');
      assert.strictEqual(prodEnv.ERROR_SUBMISSION_URL, null);
      assert.equal('SECRET_TOKEN' in prodEnv, false);
      assert.equal('AWS_SECRET_ACCESS_KEY' in prodEnv, false);
      assert.equal('HOST' in prodEnv, false);
      await Env.load('dev');
      const devEnv = Env.get();
      assert.deepEqual(Object.keys(devEnv).sort(), ENV_KEYS);
      assert.equal(devEnv.MAIN_SERVICE_URL, 'https://dev-api.electron.example');
      assert.equal(devEnv.ERROR_SUBMISSION_URL, 'https://errors.electron.example');
      assert.equal('SECRET_TOKEN' in devEnv, false);
    },
  );
});

test('Env.get() fallback before loadEnv finishes returns ERROR_SUBMISSION_URL as null', async () => {
  await withElectronMainEnv({ '.env': 'MAIN_SERVICE_URL=https://fallback.example\n' }, async () => {
    const freshEnvModule = await import(`@/utils/env?fallback-test=${Date.now()}`);
    const fallbackEnv = freshEnvModule.Env.get();
    assert.deepEqual(Object.keys(fallbackEnv).sort(), ENV_KEYS);
    assert.strictEqual(fallbackEnv.ERROR_SUBMISSION_URL, null);
    await freshEnvModule.Env.load('prod');
  });
});
