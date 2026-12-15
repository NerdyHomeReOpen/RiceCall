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
    files: ['src/types/database/**'],
    rules: {
      '@typescript-eslint/consistent-type-imports': 'off',
    },
  },
];

export default eslintConfig;
