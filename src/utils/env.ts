import { modules } from '@/main/modules';

import { isMain, isRenderer } from '@/utils/platform';
import Logger from '@/utils/logger';

export type EnvType = {
  MAIN_SERVICE_URL: string;
  MAIN_SERVICE_WS_URL: string;
  DOCS_BASE_URL: string;
  WEBSITE_PUBLIC_URL: string;
  SHOW_PUBLIC_URL: string;
  ERROR_SUBMISSION_URL: string | undefined;
};

let env: EnvType | null = null;
let latestLoad = 0;

async function loadEnv(enviroment: 'dev' | 'prod' = 'prod') {
  const load = ++latestLoad;

  let envLoaded: Record<string, string> = {
    ...process.env,
    MAIN_SERVICE_URL: process.env.MAIN_SERVICE_URL || '',
    MAIN_SERVICE_WS_URL: process.env.MAIN_SERVICE_WS_URL || '',
    DOCS_BASE_URL: process.env.DOCS_BASE_URL || '',
    WEBSITE_PUBLIC_URL: process.env.WEBSITE_PUBLIC_URL || '',
    SHOW_PUBLIC_URL: process.env.SHOW_PUBLIC_URL || '',
    ERROR_SUBMISSION_URL: process.env.ERROR_SUBMISSION_URL || '',
  };

  // The web build has no .env.dev to read, so its test server endpoints are built in under the *_DEV_URL names.
  if (!isMain() && enviroment === 'dev') {
    envLoaded = {
      ...envLoaded,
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
        if (enviroment === 'dev') envPaths.push(path.join(resourcesPath, 'app.env.dev'));
      } else {
        envPaths.push(path.join(root, '.env'));
        if (enviroment === 'dev') envPaths.push(path.join(root, '.env.dev'));
      }

      const cfg = dotenv.config({ path: envPaths, override: true });
      expand(cfg);
      envLoaded = { ...envLoaded, ...(cfg.parsed ?? {}) };
    } catch (e) {
      new Logger('ENV').error(`Failed to load Electron env files: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  // The prod load started at import can finish after a later dev load and must not replace it.
  if (load === latestLoad) env = envLoaded as EnvType;
}

loadEnv();

export default class Env {
  static async load(enviroment: 'prod' | 'dev' = 'prod'): Promise<void> {
    await loadEnv(enviroment);
  }

  static get(): EnvType {
    // Renderer windows use the main process env so the prod/dev switch reaches them without a reload.
    if (isRenderer()) return modules.default.getEnv();

    if (!env) {
      new Logger('ENV').error('Env is not loaded');

      return {
        MAIN_SERVICE_URL: '',
        MAIN_SERVICE_WS_URL: '',
        DOCS_BASE_URL: '',
        WEBSITE_PUBLIC_URL: '',
        SHOW_PUBLIC_URL: '',
        ERROR_SUBMISSION_URL: undefined,
      };
    }

    return env;
  }
}
