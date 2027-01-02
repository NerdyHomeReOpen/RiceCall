// electron-builder puts all of `dependencies` into the installer and nothing of `devDependencies`. The screens are already built into out/, so only the main process loads packages from there.
const fs = require('node:fs');

const { isBuiltin } = require('node:module');
const ts = require('typescript');
const readPackage = (directory) => JSON.parse(fs.readFileSync(`${directory}package.json`, 'utf8'));
const hidden = [];

// The same output as `yarn build:electron`: imports that are only types are gone.
function compileMainProcess() {
  const { config } = ts.readConfigFile('tsconfig.electron.json', ts.sys.readFile);
  const { fileNames, options } = ts.parseJsonConfigFileContent(config, ts.sys, process.cwd());
  const files = [];

  ts.createProgram(fileNames, { ...options, sourceMap: false }).emit(undefined, (name, text) => {
    if (name.endsWith('.js')) files.push(ts.createSourceFile(name, text, ts.ScriptTarget.ES2022));
  });

  return files;
}

// Covers import, export from, import(), require() and the functions made by createRequire(), whose names end in "Require".
function findLoadedModules(file) {
  const names = [];

  const visit = (node) => {
    if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier) names.push(node.moduleSpecifier.text);

    if (ts.isCallExpression(node)) {
      const [argument] = node.arguments;
      const callee = ts.isPropertyAccessExpression(node.expression) && node.expression.name.text === 'resolve' ? node.expression.expression : node.expression;
      const isImport = callee.kind === ts.SyntaxKind.ImportKeyword;
      const isRequire = ts.isIdentifier(callee) && /require$/i.test(callee.text);

      if ((isImport || isRequire) && argument && ts.isStringLiteralLike(argument)) names.push(argument.text);
      else if (isImport) hidden.push(file.fileName);
    }

    ts.forEachChild(node, visit);
  };

  visit(file);
  return names;
}

// electron-builder does not add the peers of a package, so they have to be in `dependencies` themselves.
function findPeers(name) {
  const { peerDependencies = {}, peerDependenciesMeta = {} } = readPackage(`node_modules/${name}/`);
  return Object.keys(peerDependencies).filter((peer) => peer !== 'electron' && !peerDependenciesMeta[peer]?.optional);
}

const loaded = compileMainProcess()
  .flatMap(findLoadedModules)
  .filter((name) => !name.startsWith('.') && !name.startsWith('@/') && !isBuiltin(name))
  .map((name) => name.match(/^(@[^/]+\/)?[^/]+/)[0])
  .filter((name) => name !== 'electron');

const needed = new Set([...loaded, ...loaded.flatMap(findPeers)]);
const dependencies = Object.keys(readPackage('').dependencies);

const problems = {
  'The main process needs these (move them to `dependencies` in package.json)': [...needed].filter((name) => !dependencies.includes(name)),
  'The main process does not need these (move them to `devDependencies` in package.json, or remove them)': dependencies.filter((name) => !needed.has(name)),
  'An import() without the name of its package written out, which this check cannot see': hidden,
};

for (const [title, names] of Object.entries(problems)) {
  if (!names.length) continue;
  process.stderr.write(`${title}:\n${names.map((name) => `  ${name}\n`).join('')}`);
  process.exitCode = 1;
}
