import { createHash } from 'node:crypto';

/**
 * O que o service worker baixa na instalação, calculado do `dist/` pronto. Puro: quem chama lê os
 * arquivos. Os caminhos são relativos à base; página termina em `/` (a home é '').
 */

/** Nome com hash de um arquivo de `_astro/`, em HTML, CSS ou JS. Vai também para o `sw.js`. */
export const ASSET_NAME = '[\\w.~-]+\\.[\\w-]{8}\\.(?:js|css|woff2)\\b';
/** Reconhecedor de mãos do Modo Maestro: 17 MB, só depois do primeiro uso. Vai também para o `sw.js`. */
export const MAESTRO_NAME = '^(?:vision_|hand_landmarker)';

/**
 * O que é preciso para estudar sem internet, os atalhos da barra de baixo e o gerador, que a home abre no riff do dia. Os níveis e conceitos
 * saem dos links da trilha; cada acorde e cada afinação, só depois de visitados.
 */
const PAGES = ['', 'offline/', 'acordes/', 'afinacoes/', 'afinador/', 'metronomo/', 'treino/', 'diario/', 'trilha/', 'gerador-de-riff/'];

const maestro = new RegExp(MAESTRO_NAME);
export const isMaestro = (name: string): boolean => maestro.test(name);

/** Os arquivos de `_astro/` citados num texto, sem repetir e sem os do Maestro. */
export function assetNames(text: string): string[] {
  return [...new Set(text.match(new RegExp(ASSET_NAME, 'g')))].filter((n) => !isMaestro(n));
}

export interface Dist {
  base: string;
  /** Lê um arquivo de texto do `dist/`; lança se não existe. */
  read(path: string): string;
  /** Caminhos dos arquivos dentro de uma pasta (`samples/violao/`). */
  list(dir: string): string[];
}

const linked = (html: string, pattern: string): string[] => [...html.matchAll(new RegExp(pattern, 'g'))].map((m) => m[1]!);

export function collectPrecache({ base, read, list }: Dist): string[] {
  const html = (page: string) => read(`${page}index.html`);
  const levels = linked(html('trilha/'), `"${base}(trilha/\\d+/)"`);
  const concepts = levels.flatMap((l) => linked(html(l), `"${base}(conceitos/[\\w-]+/)"`));
  const out = new Set([...PAGES, ...levels, ...concepts]);

  const queue = [...out].flatMap((p) => assetNames(html(p)));
  for (let name = queue.pop(); name !== undefined; name = queue.pop()) {
    const path = `_astro/${name}`;
    if (out.has(path)) continue;
    out.add(path);
    const text = read(path);
    if (name.endsWith('.woff2')) continue;
    queue.push(...assetNames(text));
    for (const dir of linked(text, '\\b(samples/[\\w-]+/)')) list(dir).forEach((f) => out.add(f));
  }
  return [...out].sort();
}

export const contentHash = (data: string | Uint8Array): string => createHash('sha256').update(data).digest('hex').slice(0, 16);

/** Versão do cache: muda quando muda a lista ou o conteúdo de um arquivo dela. */
export const precacheVersion = (files: Record<string, string>): string => contentHash(JSON.stringify(files)).slice(0, 12);
