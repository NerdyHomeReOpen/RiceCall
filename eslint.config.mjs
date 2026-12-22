import { dirname } from 'path';
import { fileURLToPath } from 'url';
import { FlatCompat } from '@eslint/eslintrc';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const compat = new FlatCompat({
  baseDirectory: __dirname,
});

const eslintConfig = [
  ...compat.extends('next/core-web-vitals', 'next/typescript'),
  {
    rules: {
      '@typescript-eslint/explicit-module-boundary-types': 'error',
      '@typescript-eslint/consistent-type-imports': ['error', { prefer: 'type-imports' }],
      'eqeqeq': ['error', 'always'],
    },
  },
  {
    // Synced from RiceCallBlueprint/shared/ by scripts/sync-shared.mjs.
    files: ['src/shared/**'],
    rules: {
      '@typescript-eslint/consistent-type-imports': 'off',
    },
  },
  {
    files: ['src/**'],
    ignores: ['src/api/**'],
    rules: {
      'no-restricted-globals': ['error', { name: 'fetch', message: 'Send requests from src/api/.' }],
      'no-restricted-properties': [
        'error',
        { object: 'window', property: 'fetch', message: 'Send requests from src/api/.' },
        { object: 'globalThis', property: 'fetch', message: 'Send requests from src/api/.' },
      ],
    },
  },
  {
    // The Electron renderer has no login token, so screens go through ipc.
    files: ['src/**'],
    ignores: ['src/api/**', 'src/main/**'],
    rules: {
      'no-restricted-imports': ['error', { patterns: [{ group: ['@/api', '@/api/*'], message: 'Only src/main/ imports the api layer; screens call ipc.*.' }] }],
    },
  },
];

export default eslintConfig;
