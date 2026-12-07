import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/** Every file inside a folder, as paths relative to it, so the service worker can save them all. */
function listFiles(folder, root = folder) {
  return readdirSync(folder).flatMap((name) => {
    const fullPath = join(folder, name);
    return statSync(fullPath).isDirectory() ? listFiles(fullPath, root) : [relative(root, fullPath)];
  });
}

/**
 * After the build, writes the full list of app files into sw.js so the service worker saves every
 * one of them the first time the app opens. That makes the app work offline straight away, rather
 * than only for the files that happened to be visited. The cache name changes with the contents,
 * so a new deploy replaces the old copy.
 */
function offlinePrecachePlugin() {
  let outputFolder = 'dist';
  return {
    name: 'offline-precache',
    apply: 'build',
    configResolved(config) {
      outputFolder = join(config.root, config.build.outDir);
    },
    closeBundle() {
      const files = listFiles(outputFolder).filter((file) => file !== 'sw.js');
      const hash = createHash('sha1');
      files.sort().forEach((file) => hash.update(file).update(readFileSync(join(outputFolder, file))));
      const swPath = join(outputFolder, 'sw.js');
      const worker = readFileSync(swPath, 'utf8')
        .replace('__BUILD_ID__', hash.digest('hex').slice(0, 10))
        .replace('"__PRECACHE_FILES__"', JSON.stringify(['./', ...files.map((file) => `./${file}`)]));
      writeFileSync(swPath, worker);
    },
  };
}

// A relative base makes every asset URL relative, so the build works on
// GitHub Pages under any repo path
export default defineConfig({
  base: './',
  plugins: [react(), offlinePrecachePlugin()],
});
