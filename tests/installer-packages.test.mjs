import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { isBuiltin } from 'node:module';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import typescript from 'typescript';

// electron-builder puts all of `dependencies` into the installer and nothing of `devDependencies`. The screens are already built into out/, so only the main process loads packages from there.

const ROOT = fileURLToPath(new URL('..', import.meta.url));

function readPackage(directory) {
  return JSON.parse(readFileSync(`${ROOT}${directory}package.json`, 'utf8'));
}

// The same output as `yarn build:electron`: imports that are only types are gone.
function compileMainProcess() {
  const { config } = typescript.readConfigFile(`${ROOT}tsconfig.electron.json`, typescript.sys.readFile);
  const { fileNames, options } = typescript.parseJsonConfigFileContent(config, typescript.sys, ROOT);
  const files = [];

  typescript.createProgram(fileNames, { ...options, sourceMap: false }).emit(undefined, (name, text) => {
    if (name.endsWith('.js')) files.push(typescript.createSourceFile(name, text, typescript.ScriptTarget.ES2022));
  });

  return files;
}

// Covers import, export from, import(), require() and the functions made by createRequire(), whose names end in "Require".
function findLoadedModules(file) {
  const names = [];

  const visit = (node) => {
    if ((typescript.isImportDeclaration(node) || typescript.isExportDeclaration(node)) && node.moduleSpecifier) names.push(node.moduleSpecifier.text);

    if (typescript.isCallExpression(node)) {
      const [argument] = node.arguments;
      const callee = typescript.isPropertyAccessExpression(node.expression) && node.expression.name.text === 'resolve' ? node.expression.expression : node.expression;
      const isImport = callee.kind === typescript.SyntaxKind.ImportKeyword;
      const isRequire = typescript.isIdentifier(callee) && /require$/i.test(callee.text);

      if ((isImport || isRequire) && argument && typescript.isStringLiteralLike(argument)) names.push(argument.text);
      else assert.ok(!isImport, `${file.fileName}: write the package name out in import(), so that this test can see it`);
    }

    typescript.forEachChild(node, visit);
  };

  visit(file);
  return names;
}

function findLoadedPackages() {
  const names = compileMainProcess().flatMap(findLoadedModules);
  const packages = names.filter((name) => !name.startsWith('.') && !name.startsWith('@/') && !isBuiltin(name)).map((name) => name.match(/^(@[^/]+\/)?[^/]+/)[0]);
  return [...new Set(packages)].filter((name) => name !== 'electron');
}

// electron-builder does not add the peers of a package, so they have to be in `dependencies` themselves: react-i18next does not load without react.
function findPeers(name) {
  const { peerDependencies = {}, peerDependenciesMeta = {} } = readPackage(`node_modules/${name}/`);
  return Object.keys(peerDependencies).filter((peer) => peer !== 'electron' && !peerDependenciesMeta[peer]?.optional);
}

const dependencies = Object.keys(readPackage('').dependencies);
const loaded = findLoadedPackages();
const needed = new Set([...loaded, ...loaded.flatMap(findPeers)]);

test('the installer has every package that the main process needs', () => {
  assert.deepEqual(
    [...needed].filter((name) => !dependencies.includes(name)),
    [],
    'Move these to `dependencies` in package.json',
  );
});

test('the installer has no package that the main process does not need', () => {
  assert.deepEqual(
    dependencies.filter((name) => !needed.has(name)),
    [],
    'Move these to `devDependencies` in package.json, or remove them',
  );
});
