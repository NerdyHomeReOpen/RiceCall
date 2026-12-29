import type { ApiResult } from '@/shared/http';

import type * as Types from '@/types';

import { Env } from '@/utils/env';
import Logger from '@/utils/logger';

import { getLocale, getManifest } from '@/api/static-json';

const VERSION_KEY = 'i18n-version';
const CACHE_PREFIX = 'i18n-cache:';

export interface LocaleStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
  keys(): string[];
}

export type LocaleSource = {
  getBaseUrl: () => string;
  getManifest: () => Promise<ApiResult<Types.StaticManifest>>;
  getLocale: (request: Types.LocaleRequest) => Promise<ApiResult<Types.LocaleFile>>;
};

// The path of a file in StaticJson and its checksum.
type Checksums = Map<string, string>;

type Host = {
  baseUrl: string;
  checksums: Promise<Checksums>;
  // Only the files that are being downloaded and those that are kept too, so every other file is asked for again.
  files: Map<string, Promise<ApiResult<Types.LocaleStrings>>>;
};

const STATIC_JSON: LocaleSource = { getBaseUrl: () => Env.get().DOCS_BASE_URL, getManifest, getLocale };

function failureOf(e: unknown): ApiResult<never> {
  return { ok: false, error: { status: 0, message: e instanceof Error ? e.message : String(e) } };
}

function toChecksums(files: Types.StaticManifest['files']): Checksums {
  const checksums: Checksums = new Map();
  if (!Array.isArray(files)) return checksums;

  for (const file of files) {
    if (typeof file?.path === 'string' && typeof file.sha256 === 'string') checksums.set(file.path, file.sha256);
  }

  return checksums;
}

// The strings of the App: downloaded from StaticJson once, and kept for the next start until the manifest has another version.
export class LocaleFiles {
  private host: Host | null = null;

  constructor(
    private storage: LocaleStorage,
    private source: LocaleSource = STATIC_JSON,
  ) {}

  async read({ locale, namespace }: Types.StringsRequest): Promise<ApiResult<Types.LocaleStrings>> {
    const host = this.getHost();
    const checksums = await host.checksums;
    const key = `${locale}:${namespace}`;
    const file = host.files.get(key) ?? this.load(host, key, { locale, namespace, sha256: checksums.get(`locales/${locale}/${namespace}.json`) });
    host.files.set(key, file);
    return await file;
  }

  // The test server and production have strings of their own, and the App goes on running when the user changes between them.
  private getHost(): Host {
    const baseUrl = this.source.getBaseUrl();
    if (this.host?.baseUrl !== baseUrl) this.host = { baseUrl, checksums: this.readManifest(baseUrl), files: new Map() };
    return this.host;
  }

  private async readManifest(baseUrl: string): Promise<Checksums> {
    const result = await this.source.getManifest().catch(failureOf);

    if (!result.ok) {
      new Logger('I18N').warn(`Fetch manifest.json failed, using existing cache: ${result.error.message}`);
      return new Map();
    }

    if (this.source.getBaseUrl() === baseUrl) this.checkVersion(result.data);
    return toChecksums(result.data.files);
  }

  private checkVersion({ version }: Types.StaticManifest): void {
    if (typeof version !== 'string' || !version) {
      new Logger('I18N').warn('Skipped i18n cache invalidation: manifest.json missing version field');
      return;
    }

    if (this.storage.getItem(VERSION_KEY) === version) return;

    this.storage
      .keys()
      .filter((key) => key.startsWith(CACHE_PREFIX))
      .forEach((key) => this.storage.removeItem(key));

    this.keep(VERSION_KEY, version);
  }

  private async load(host: Host, key: string, request: Types.LocaleRequest): Promise<ApiResult<Types.LocaleStrings>> {
    const kept = this.readKept(CACHE_PREFIX + key);
    if (kept) return { ok: true, data: kept };
    const result = await this.source.getLocale(request).catch(failureOf);

    if (result.ok && !result.data.isMismatched) {
      if (this.source.getBaseUrl() === host.baseUrl) this.keep(CACHE_PREFIX + key, JSON.stringify(result.data.strings));
      return { ok: true, data: result.data.strings };
    }

    host.files.delete(key);
    if (!result.ok) return result;

    // Kept under the new version, the old strings would stay until the next update; without them the next window asks again.
    new Logger('I18N').warn(`Strings of ${key} are not the ones in manifest.json yet, not cached`);

    return { ok: true, data: result.data.strings };
  }

  private readKept(key: string): Types.LocaleStrings | null {
    try {
      const value = this.storage.getItem(key);
      return value ? (JSON.parse(value) as Types.LocaleStrings) : null;
    } catch {
      return null;
    }
  }

  private keep(key: string, value: string): void {
    try {
      this.storage.setItem(key, value);
    } catch (e) {
      new Logger('I18N').warn(`Storage write failed: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
}
