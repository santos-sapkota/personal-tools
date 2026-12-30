import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import type { Plugin } from 'vite';

/**
 * Writes dist/sw.js from build/serviceWorker.js, filling in the list of files to keep offline
 * and a version that changes whenever any of those files changes.
 */
export function offlineCopy(): Plugin {
  let outDir = 'dist';
  return {
    name: 'offline-copy',
    apply: 'build',
    configResolved: (config) => {
      outDir = config.build.outDir;
    },
    closeBundle: () => {
      const files = readdirSync(outDir, { recursive: true, withFileTypes: true })
        .filter((file) => file.isFile() && file.name !== 'sw.js')
        .map((file) => relative(outDir, join(file.parentPath, file.name)).split(sep).join('/'))
        .sort();

      const template = readFileSync('build/serviceWorker.js', 'utf8');
      const hash = createHash('sha256').update(template);
      for (const file of files) hash.update(file).update(readFileSync(join(outDir, file)));

      const worker = template
        .replace('__VERSION__', hash.digest('hex').slice(0, 10))
        .replace("['__FILES__']", JSON.stringify(['./', ...files]));
      writeFileSync(join(outDir, 'sw.js'), worker);
    },
  };
}
