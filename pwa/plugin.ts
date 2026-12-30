import { createHash } from 'node:crypto';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Plugin } from 'vite';

const sha256 = (data: string | Buffer) => createHash('sha256').update(data).digest('hex');

const RECIPES = 'src/data/recipes';
const SHAS = 'virtual:recipe-shas';

/**
 * The version of every recipe file in this build, by GitHub's own measure (a git blob hash). It tells the app
 * whether a change that was sent to GitHub is already part of what is published.
 */
export function recipeShas(): Plugin {
  let root = '';
  return {
    name: 'recipe-shas',
    configResolved(config) { root = config.root; },
    resolveId(id) { return id === SHAS ? `\0${SHAS}` : undefined; },
    async load(id) {
      if (id !== `\0${SHAS}`) return undefined;
      const files = (await readdir(join(root, RECIPES), { recursive: true })).filter(f => f.endsWith('.json'));
      const shas = await Promise.all(files.map(async f => {
        const data = await readFile(join(root, RECIPES, f));
        return [`${RECIPES}/${f.replaceAll('\\', '/')}`, createHash('sha1').update(`blob ${data.length}\0`).update(data).digest('hex')] as const;
      }));
      return `export default ${JSON.stringify(Object.fromEntries(shas))}`;
    },
  };
}

/** Writes sw.js into the finished build, with the list of everything the app needs offline. */
export function serviceWorker(): Plugin {
  let outDir = '';
  return {
    name: 'service-worker',
    apply: 'build',
    configResolved(config) { outDir = join(config.root, config.build.outDir); },
    async closeBundle() {
      const entries = await readdir(outDir, { recursive: true, withFileTypes: true });
      const files = entries
        .filter(e => e.isFile())
        .map(e => join(e.parentPath, e.name).slice(outDir.length + 1).replaceAll('\\', '/'))
        .filter(f => f !== 'sw.js' && f !== 'index.html')
        .sort();
      const index = await readFile(join(outDir, 'index.html'));
      const hashes = await Promise.all(files.map(async f => f + sha256(await readFile(join(outDir, f)))));
      const template = await readFile(join(import.meta.dirname, 'sw.js'), 'utf8');
      const version = sha256(template + sha256(index) + hashes.join()).slice(0, 12);
      await writeFile(join(outDir, 'sw.js'), template
        .replace('__VERSION__', version)
        .replace('__FILES__', JSON.stringify(files))
        .replace('__INDEX_HASH__', sha256(index)));
    },
  };
}
