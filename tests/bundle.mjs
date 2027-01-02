// Puts files of the source into one script with everything they import. Running it again gives modules of their own, and takes a small part of the time that loading every file again would.
import { fileURLToPath } from 'node:url';
import { Script } from 'node:vm';
import { build } from 'esbuild';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const OWN_FILE = /^(\.|\/|@\/)/;

// Gives a function that runs the files, named from src/, and answers with the exports of each. A stub takes the place of everything that is imported by its name.
export async function bundle(files, stubs = {}) {
  const packages = {};

  // Every run shares the packages with the test, as two copies of React would not work together.
  const loadPackage = async ({ path }) => {
    packages[path] = await import(path);
    const names = Object.keys(packages[path]).filter((name) => /^[\w$]+$/.test(name) && name !== 'default');
    const source = `packages[${JSON.stringify(path)}]`;
    return { contents: `export const { ${names.join()} } = ${source}; export default ${source}.default;` };
  };

  const { outputFiles } = await build({
    stdin: { contents: files.map((file, index) => `export * as file${index} from './src/${file}';`).join('\n'), resolveDir: ROOT, loader: 'ts' },
    bundle: true,
    write: false,
    platform: 'node',
    format: 'cjs',
    jsx: 'automatic',
    tsconfig: `${ROOT}tsconfig.json`,
    define: { 'import.meta.url': '"file:///main.js"' },
    plugins: [
      {
        name: 'shared',
        setup: ({ onResolve, onLoad }) => {
          onResolve({ filter: /.*/ }, ({ path }) => {
            if (stubs[path]) return { path, namespace: 'stub' };
            return OWN_FILE.test(path) ? undefined : { path, namespace: 'package' };
          });

          onLoad({ filter: /.*/, namespace: 'stub' }, ({ path }) => ({ contents: stubs[path] }));
          onLoad({ filter: /.*/, namespace: 'package' }, loadPackage);
        },
      },
    ],
  });

  const script = new Script(`(function (packages, module) {${outputFiles[0].text}\n})`, { filename: `${ROOT}bundle.js` });

  return () => {
    const module = {};
    script.runInThisContext()(packages, module);
    return Object.fromEntries(files.map((file, index) => [file, module.exports[`file${index}`]]));
  };
}
