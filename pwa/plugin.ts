import { createHash } from 'node:crypto';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Plugin } from 'vite';

const sha256 = (data: string | Buffer) => createHash('sha256').update(data).digest('hex');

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
