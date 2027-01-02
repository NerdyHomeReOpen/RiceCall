// A component that shows a translated text uses useTranslation, so that it is drawn again when the language changes. The t of i18next itself does not tell a component about another language.
const fs = require('node:fs');

const path = require('node:path');
const ts = require('typescript');
const parse = (file) => ts.createSourceFile(file, fs.readFileSync(path.join('src', file), 'utf8'), ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);

function find(node, isMatch, found = []) {
  if (isMatch(node)) found.push(node);
  ts.forEachChild(node, (child) => void find(child, isMatch, found));
  return found;
}

const isCallOf = (names) => (node) => ts.isCallExpression(node) && ts.isIdentifier(node.expression) && names.includes(node.expression.text);

// The names under which a file has the t of i18next.
const importsOfT = (source) =>
  find(source, ts.isImportDeclaration)
    .filter(({ moduleSpecifier }) => moduleSpecifier.text === 'i18next')
    .flatMap((statement) => find(statement, ts.isImportSpecifier))
    .filter(({ name, propertyName }) => (propertyName ?? name).text === 't')
    .map(({ name }) => name.text);

// The functions that translate on their own.
const TRANSLATING = find(parse('utils/language.ts'), ts.isFunctionDeclaration)
  .filter((declaration) => !declaration.parameters.some(({ name }) => name.getText() === 't') && find(declaration, isCallOf(['t'])).length)
  .map(({ name }) => name.text);

if (!TRANSLATING.length) throw new Error('No function in src/utils/language.ts translates, so this check would miss its callers.');

const isFunction = (node) => ts.isArrowFunction(node) || ts.isFunctionExpression(node) || ts.isFunctionDeclaration(node);

// The component that a node is drawn by: the closest function that has a name with a capital letter, straight or through React.memo.
function componentOf(node) {
  for (let current = node; current; current = current.parent) {
    if (!isFunction(current)) continue;
    let holder = current.name ? current : current.parent;
    while (ts.isCallExpression(holder)) holder = holder.parent;
    const name = holder.name && ts.isIdentifier(holder.name) ? holder.name.text : '';
    if (/^[A-Z]/.test(name)) return { name, body: current };
  }

  return null;
}

const missing = new Set();

for (const file of fs.readdirSync('src', { recursive: true }).filter((name) => name.endsWith('.tsx'))) {
  const source = parse(file);

  for (const call of find(source, isCallOf([...TRANSLATING, ...importsOfT(source)]))) {
    const component = componentOf(call);
    if (!component) continue;
    const hasHook = find(component.body, isCallOf(['useTranslation'])).some((hook) => componentOf(hook).body === component.body);
    if (!hasHook) missing.add(`src/${file.replaceAll('\\', '/')}: ${component.name} calls ${call.expression.text}`);
  }
}

if (missing.size) {
  process.stderr.write(`Components that keep the old language (call useTranslation in them):\n${[...missing].map((line) => `  ${line}\n`).join('')}`);
  process.exitCode = 1;
}
