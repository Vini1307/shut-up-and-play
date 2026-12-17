import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo, Socket } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { writeServiceWorker } from '../../src/pwa/integration';
import { ASSET_NAME } from '../../src/pwa/precache';

export const BASE = '/shut-up-and-play/';
const DIST = path.resolve(import.meta.dirname, '../../dist');

/** `Home.AAAAAAAA.js` → `Home.AAAAAAAB.js`: o nome que o arquivo teria depois de um deploy que o mudou. */
export const bump = (name: string) => name.replace(/(.)(\.\w+)$/, (_, c: string, ext: string) => (c === 'B' ? 'C' : 'B') + ext);

/** Um deploy novo: outro texto no metrônomo e nas músicas, e outro nome em todo JS e CSS. */
export function newVersion(): string {
  const dir = path.join(mkdtempSync(path.join(tmpdir(), 'sup-pwa-')), 'dist');
  cpSync(DIST, dir, { recursive: true });
  const files = readdirSync(dir, { recursive: true, encoding: 'utf8' });
  for (const f of files.filter((n) => /\.(html|js|css)$/.test(n) && n !== 'sw.js')) {
    const full = path.join(dir, f);
    let text = readFileSync(full, 'utf8').replace(new RegExp(ASSET_NAME, 'g'), (n) => (n.endsWith('woff2') ? n : bump(n)));
    if (f.endsWith('.html')) text = text.replace(/<h1[^>]*>/, '$&Novo: ');
    writeFileSync(full, text);
    if (f.startsWith('_astro')) renameSync(full, path.join(dir, bump(f)));
  }
  writeServiceWorker(dir, BASE);
  return dir;
}

/** Publica a saída de emergência. */
export function killVersion(): string {
  const dir = path.join(mkdtempSync(path.join(tmpdir(), 'sup-pwa-')), 'dist');
  cpSync(DIST, dir, { recursive: true });
  writeServiceWorker(dir, BASE, false);
  return dir;
}

const TYPES: Record<string, string> = {
  html: 'text/html; charset=utf-8',
  js: 'application/javascript; charset=utf-8',
  css: 'text/css; charset=utf-8',
  woff2: 'font/woff2',
  mp3: 'audio/mpeg',
  png: 'image/png',
  webmanifest: 'application/manifest+json',
  wasm: 'application/wasm',
};

interface Answer {
  status: number;
  type?: string;
  body?: string;
}

/** Servidor de teste no jeito do GitHub Pages (10 min de cache), que troca de versão, cai e atrasa. */
export class Site {
  dir = DIST;
  /** Atraso (ms) das páginas. */
  delay = 0;
  /** Página que manda o cabeçalho e metade do corpo, e trava. */
  stall: string | null = null;
  /** Resposta no lugar do arquivo; `undefined` serve o arquivo. */
  override: (path: string) => Answer | undefined = () => undefined;
  requests: string[] = [];
  private down = false;
  private sockets = new Set<Socket>();
  private server: Server;
  url = '';

  private constructor() {
    this.server = createServer((req, res) => {
      const { pathname } = new URL(req.url ?? '/', 'http://x');
      const name = pathname.startsWith(BASE) ? pathname.slice(BASE.length) : null;
      const send = ({ status, type = 'text/html', body = '' }: Answer, headers = {}) =>
        res.writeHead(status, { 'content-type': type, ...headers }).end(body);
      if (name === null) return void send({ status: 200, body: '<title>Outro projeto</title>' });
      this.requests.push(name);
      const custom = this.override(name);
      if (custom) return void send(custom);
      const file = path.join(this.dir, name, name === '' || name.endsWith('/') ? 'index.html' : '');
      const answer = () => {
        if (!existsSync(file)) return void send({ status: 404, body: 'não achei' });
        if (statSync(file).isDirectory()) return void res.writeHead(301, { location: `${BASE}${name}/` }).end();
        if (this.stall === name) {
          const body = readFileSync(file);
          res.writeHead(200, { 'content-type': TYPES['html'], 'content-length': body.length });
          return void res.write(body.subarray(0, body.length / 2));
        }
        const type = TYPES[file.split('.').pop()!] ?? 'application/octet-stream';
        res.writeHead(200, { 'content-type': type, 'cache-control': 'max-age=600' }).end(readFileSync(file));
      };
      if (this.delay && file.endsWith('.html')) setTimeout(answer, this.delay);
      else answer();
    });
    this.server.on('connection', (s) => {
      if (this.down) return void s.destroy();
      this.sockets.add(s);
      s.on('close', () => this.sockets.delete(s));
    });
  }

  static async start(): Promise<Site> {
    const site = new Site();
    await new Promise<void>((r) => site.server.listen(0, '127.0.0.1', r));
    site.url = `http://localhost:${(site.server.address() as AddressInfo).port}${BASE}`;
    return site;
  }
  /** Derruba as conexões e recusa as novas: para o navegador, é ficar sem rede. */
  goDown() {
    this.down = true;
    this.sockets.forEach((s) => s.destroy());
  }
  goUp() {
    this.down = false;
  }
  stop() {
    this.goDown();
    this.server.close();
  }
}
