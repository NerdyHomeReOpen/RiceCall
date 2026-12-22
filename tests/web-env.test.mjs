import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { Script, createContext } from 'node:vm';
import typescript from 'typescript';

const URLS = {
  prod: {
    MAIN_SERVICE_URL: 'https://api.example',
    MAIN_SERVICE_WS_URL: 'wss://api.example',
    DOCS_BASE_URL: 'https://docs.example',
    WEBSITE_PUBLIC_URL: 'https://www.example',
    SHOW_PUBLIC_URL: 'https://show.example',
  },
  dev: {
    MAIN_SERVICE_URL: 'https://api-dev.example',
    MAIN_SERVICE_WS_URL: 'wss://api-dev.example',
    DOCS_BASE_URL: 'https://docs-dev.example',
    WEBSITE_PUBLIC_URL: 'https://www-dev.example',
    SHOW_PUBLIC_URL: 'https://show-dev.example',
  },
};

Object.assign(process.env, URLS.prod, Object.fromEntries(Object.entries(URLS.dev).map(([name, url]) => [name.replace(/_URL$/, '_DEV_URL'), url])));

const { default: nextConfig } = await import('../next.config.ts');

// What Next.js does to the web build: it puts a value in place of each process.env.NAME that is written out, and a browser has nothing else in process.env.
function buildForWeb(source) {
  const replaced = source.replace(/\bprocess\.env(?:\.(\w+))?/g, (_, name) => (name ? (JSON.stringify(nextConfig.env[name]) ?? 'undefined') : '({})')).replaceAll('import.meta.url', '""');
  return typescript.transpileModule(replaced, { compilerOptions: { module: typescript.ModuleKind.CommonJS, target: typescript.ScriptTarget.ES2022 } }).outputText;
}

function loadWebEnv() {
  const modules = {
    '@/main/modules': { modules: {} },
    './platform': { isMain: () => false, isRenderer: () => false },
    './logger': { default: class {}, __esModule: true },
  };

  const context = createContext({ exports: {}, require: (name) => modules[name] });
  new Script(buildForWeb(readFileSync(new URL('../src/utils/env.ts', import.meta.url), 'utf8'))).runInContext(context);
  return context.exports.Env;
}

test('the web build has the addresses of both environments', async () => {
  const Env = loadWebEnv();

  for (const environment of ['prod', 'dev', 'prod']) {
    await Env.load(environment);
    const { ERROR_SUBMISSION_URL: _, ...urls } = Env.get();
    assert.deepEqual({ ...urls }, URLS[environment], environment);
  }
});
