import { modules } from '@/main/modules';

import { isMain, isRenderer } from './platform';
import Logger from './logger';

export type EnvType = {
  MAIN_SERVICE_URL: string;
  MAIN_SERVICE_WS_URL: string;
  DOCS_BASE_URL: string;
  WEBSITE_PUBLIC_URL: string;
  SHOW_PUBLIC_URL: string;
  ERROR_SUBMISSION_URL: string | null;
};

const DEFAULT_ENV: EnvType = {
  MAIN_SERVICE_URL: '',
  MAIN_SERVICE_WS_URL: '',
  DOCS_BASE_URL: '',
  WEBSITE_PUBLIC_URL: '',
  SHOW_PUBLIC_URL: '',
  ERROR_SUBMISSION_URL: null,
};

let currentEnvironment: EnvType | null = null;
let latestLoad = 0;

function pickEnv(source: Record<string, string | null | undefined>, fallback: EnvType = DEFAULT_ENV): EnvType {
  return {
    MAIN_SERVICE_URL: (source.MAIN_SERVICE_URL ?? fallback.MAIN_SERVICE_URL) || '',
    MAIN_SERVICE_WS_URL: (source.MAIN_SERVICE_WS_URL ?? fallback.MAIN_SERVICE_WS_URL) || '',
    DOCS_BASE_URL: (source.DOCS_BASE_URL ?? fallback.DOCS_BASE_URL) || '',
    WEBSITE_PUBLIC_URL: (source.WEBSITE_PUBLIC_URL ?? fallback.WEBSITE_PUBLIC_URL) || '',
    SHOW_PUBLIC_URL: (source.SHOW_PUBLIC_URL ?? fallback.SHOW_PUBLIC_URL) || '',
    ERROR_SUBMISSION_URL: (source.ERROR_SUBMISSION_URL ?? fallback.ERROR_SUBMISSION_URL) || null,
  };
}

async function loadEnv(environment: 'dev' | 'prod' = 'prod') {
  const load = ++latestLoad;

  // Next.js puts a value into the web build only where process.env.NAME is written out, so these are not read through pickEnv.
  let loadedEnvironment: EnvType = {
    ...pickEnv(process.env),
    MAIN_SERVICE_URL: process.env.MAIN_SERVICE_URL || '',
    MAIN_SERVICE_WS_URL: process.env.MAIN_SERVICE_WS_URL || '',
    DOCS_BASE_URL: process.env.DOCS_BASE_URL || '',
    WEBSITE_PUBLIC_URL: process.env.WEBSITE_PUBLIC_URL || '',
    SHOW_PUBLIC_URL: process.env.SHOW_PUBLIC_URL || '',
  };

  // The web build has no .env.dev to read, so its test environment endpoints are built in under the *_DEV_URL names.
  if (!isMain() && environment === 'dev') {
    loadedEnvironment = {
      ...loadedEnvironment,
      MAIN_SERVICE_URL: process.env.MAIN_SERVICE_DEV_URL || '',
      MAIN_SERVICE_WS_URL: process.env.MAIN_SERVICE_WS_DEV_URL || '',
      DOCS_BASE_URL: process.env.DOCS_BASE_DEV_URL || '',
      WEBSITE_PUBLIC_URL: process.env.WEBSITE_PUBLIC_DEV_URL || '',
      SHOW_PUBLIC_URL: process.env.SHOW_PUBLIC_DEV_URL || '',
    };
  }

  if (isMain()) {
    try {
      const createRequire = await import(/* webpackIgnore: true */ 'module').then((module) => module.createRequire).then((createRequire) => createRequire(import.meta.url));
      const electron = createRequire('electron');
      const path = createRequire('path');
      const dotenv = createRequire('dotenv');
      const expand = createRequire('dotenv-expand').expand;
      const app = electron.app || (electron.remote && electron.remote.app);
      const envPaths: string[] = [];
      const root = process.cwd();

      if (app && app.isPackaged) {
        const resourcesPath = process.resourcesPath;
        envPaths.push(path.join(resourcesPath, 'app.env'));
        if (environment === 'dev') envPaths.push(path.join(resourcesPath, 'app.env.dev'));
      } else {
        envPaths.push(path.join(root, '.env'));
        if (environment === 'dev') envPaths.push(path.join(root, '.env.dev'));
      }

      const config = dotenv.config({ path: envPaths, override: true });
      expand(config);
      loadedEnvironment = pickEnv((config.parsed ?? {}) as Record<string, string | undefined>, loadedEnvironment);
    } catch (e) {
      new Logger('ENV').error(`Failed to load Electron env files: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  // The prod load started at import can finish after a later dev load and must not replace it.
  if (load === latestLoad) currentEnvironment = loadedEnvironment;
}

loadEnv();

export class Env {
  static async load(environment: 'prod' | 'dev' = 'prod'): Promise<void> {
    await loadEnv(environment);
  }

  static get(): EnvType {
    // Renderer windows use the main process env so the prod/dev switch reaches them without a reload.
    if (isRenderer()) return modules.default.getEnv();

    if (!currentEnvironment) {
      new Logger('ENV').error('Env is not loaded');
      return { ...DEFAULT_ENV };
    }

    return currentEnvironment;
  }
}
