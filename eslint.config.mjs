import { dirname } from 'path';
import { fileURLToPath } from 'url';
import { FlatCompat } from '@eslint/eslintrc';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const compat = new FlatCompat({
  baseDirectory: __dirname,
});

const TITLE = {
  selector: 'JSXOpeningElement[name.type="JSXIdentifier"][name.name=/^([a-z]|Image$)/] > JSXAttribute[name.name="title"]',
  message: 'The browser draws a title in its own way. Use data-tooltip, which @/components/ui/tooltip shows, and aria-label for an icon.',
};

// What looks as if it could be clicked has a handler, on itself or around it, or is disabled.
const CLICKABLE = String.raw`/^(?!.*\bdisabled\b).*\b(cursor-pointer|link-text|server-app|[a-z-]*button)(?![\w-])/`;

const LOOKS_CLICKABLE = `:matches(Literal[value=${CLICKABLE}], TemplateElement[value.raw=${CLICKABLE}])`;
const WITH_HANDLER = 'JSXElement:has(> JSXOpeningElement:has(> JSXAttribute[name.name=/^on[A-Z]/]))';
const WORKS_ALONE = ':matches(JSXOpeningElement[name.name="label"], JSXOpeningElement:has(> JSXAttribute[name.name="disabled"]))';

const DEAD_ENTRIES = [
  {
    selector: `JSXAttribute[name.name="className"] ${LOOKS_CLICKABLE}:not(${WITH_HANDLER} *, ${WORKS_ALONE} *)`,
    message: 'This looks as if it could be clicked, and nothing happens. Give it a handler, the class disabled, or another look.',
  },
  {
    selector: ':matches(VariableDeclarator[id.name=/^handle[A-Z]/], JSXAttribute[name.name=/^on[A-Z]/] > JSXExpressionContainer) > ArrowFunctionExpression > BlockStatement[body.length=0]',
    message: 'This handler does nothing. Leave it out, and make the element grey with the class disabled if its function is not there yet.',
  },
];

const EXIT = {
  selector: 'CallExpression[callee.object.name=/^(app|process)$/][callee.property.name="exit"]:not(FunctionDeclaration[id.name="quitApp"] *)',
  message: 'This skips before-quit, and the user stays online until the connection times out. Call quitApp().',
};

// What only one file does, by that file.
const ONLY_IN = {
  'src/main/window/create-window.ts': { selector: 'NewExpression[callee.name="BrowserWindow"]', message: 'Call createWindow(), which isolates the page.' },
  'src/main/window/open-in-browser.ts': { selector: 'MemberExpression[object.name="shell"][property.name="openExternal"]', message: 'Call openInBrowser(), which opens only web addresses.' },
  'src/providers/Loading.tsx': {
    selector: 'CallExpression[callee.property.name="send"][arguments.0.value="connectServer"]',
    message: 'Call loadServer() of useLoading(), which shows the loading box.',
  },
};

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
    files: ['src/**'],
    rules: {
      'no-restricted-syntax': ['error', TITLE, EXIT, ...DEAD_ENTRIES, ...Object.values(ONLY_IN)],
    },
  },
  // The entry of a file replaces the one above, so it names the other rules again.
  ...Object.entries(ONLY_IN).map(([file, own]) => ({
    files: [file],
    rules: {
      'no-restricted-syntax': ['error', TITLE, EXIT, ...DEAD_ENTRIES, ...Object.values(ONLY_IN).filter((rule) => rule !== own)],
    },
  })),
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
