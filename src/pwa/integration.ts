import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import type { AstroIntegration } from 'astro';
import { PWA_ENABLED } from './enabled.ts';
import { ASSET_NAME, collectPrecache, contentHash, MAESTRO_NAME, precacheVersion } from './precache.ts';

/** Meta de download da instalação. Passar dela avisa no build. */
const MAX_DOWNLOAD = 3_000_000;

const source = (name: string) => readFileSync(new URL(name, import.meta.url), 'utf8');

/**
 * Escreve o `sw.js` de um `dist/` pronto. Devolve os arquivos que ele baixa e o tamanho: `bytes`
 * no disco e `download` como o GitHub Pages envia (gzip no texto; fontes e mp3 vão como estão).
 */
export function writeServiceWorker(dist: string, base: string, enabled = PWA_ENABLED) {
  if (!enabled) {
    writeFileSync(join(dist, 'sw.js'), source('./sw-off.js'));
    return { files: [] as string[], bytes: 0, download: 0 };
  }
  const paths = collectPrecache({
    base,
    read: (path) => readFileSync(join(dist, path), 'utf8'),
    list: (dir) => readdirSync(join(dist, dir)).map((f) => dir + f),
  });
  const files: Record<string, string> = {};
  let bytes = 0;
  let download = 0;
  for (const path of paths) {
    const data = readFileSync(join(dist, path === '' || path.endsWith('/') ? `${path}index.html` : path));
    files[path] = contentHash(data);
    bytes += data.length;
    download += /\.(woff2|mp3)$/.test(path) ? data.length : gzipSync(data).length;
  }
  const config = { version: precacheVersion(files), base, files, bytes, asset: ASSET_NAME, maestro: MAESTRO_NAME };
  writeFileSync(join(dist, 'sw.js'), `self.SUP = ${JSON.stringify(config)};\n${source('./sw.js')}`);
  return { files: paths, bytes, download };
}

/** Deve ser a última integração: lê o `dist/` pronto. */
export function pwa(): AstroIntegration {
  let base = '/';
  return {
    name: 'sup-pwa',
    hooks: {
      'astro:config:done': ({ config }) => {
        base = `${config.base.replace(/\/+$/, '')}/`;
      },
      'astro:build:done': ({ dir, logger }) => {
        const { files, bytes, download } = writeServiceWorker(fileURLToPath(dir), base);
        const mb = (n: number) => `${(n / 1e6).toFixed(2)} MB`;
        logger.info(`sw.js: ${files.length} arquivos, ${mb(download)} de download (${mb(bytes)} no aparelho)`);
        if (download > MAX_DOWNLOAD) logger.warn(`o pré-carregamento passou da meta de ${mb(MAX_DOWNLOAD)}`);
      },
    },
  };
}
