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
    files: ['src/**/*.tsx'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: 'JSXOpeningElement[name.type="JSXIdentifier"][name.name=/^([a-z]|Image$)/] > JSXAttribute[name.name="title"]',
          message: 'The browser draws a title in its own way. Use data-tooltip, which @/components/ui/tooltip shows, and aria-label for an icon.',
        },
      ],
    },
  },
  {
    files: ['src/**'],
    rules: {
      'no-empty': 'error',
    },
  },
  {
    // Synced from RiceCallBlueprint/shared/ by scripts/sync-shared.mjs.
    files: ['src/shared/**'],
    rules: {
      '@typescript-eslint/consistent-type-imports': 'off',
      'no-empty': 'off',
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
