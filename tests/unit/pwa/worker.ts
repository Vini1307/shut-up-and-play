import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { ASSET_NAME, contentHash, MAESTRO_NAME, precacheVersion } from '../../../src/pwa/precache';

/** Roda o `sw.js` de verdade com `caches`, `fetch` e eventos falsos. */

export const ORIGIN = 'https://vini1307.github.io';
export const BASE = '/shut-up-and-play/';

const TYPES: Record<string, string> = { js: 'text/javascript', css: 'text/css', mp3: 'audio/mpeg', wasm: 'application/wasm', woff2: 'font/woff2' };
export const typeOf = (path: string) => TYPES[path.split('.').pop()!] ?? 'text/html; charset=utf-8';

/** Resposta como a da rede: `type` e `redirected` sobrevivem ao clone. */
export function reply(body: string | ReadableStream | null, init: { status?: number; type?: string; kind?: ResponseType; redirected?: boolean } = {}): Response {
  const { status = 200, type = 'text/html', kind = 'basic', redirected = false } = init;
  const dress = (r: Response): Response => {
    const clone = r.clone.bind(r);
    return Object.defineProperties(r, {
      type: { value: kind },
      redirected: { value: redirected },
      clone: { value: () => dress(clone()) },
      ...(kind === 'opaqueredirect' ? { status: { value: 0 } } : {}),
    });
  };
  return dress(new Response(body, { status, headers: { 'content-type': type } }));
}

const abs = (r: string | { url: string }) => new URL(typeof r === 'string' ? r : r.url, ORIGIN).href;

export class FakeCache {
  entries = new Map<string, Response>();
  constructor(private store: FakeCaches) {}
  match(key: string) {
    return Promise.resolve(this.entries.get(abs(key))?.clone());
  }
  put(key: string, res: Response) {
    if (this.store.full) return Promise.reject(new DOMException('cheio', 'QuotaExceededError'));
    if (res.bodyUsed) return Promise.reject(new TypeError('corpo já lido'));
    this.entries.delete(abs(key));
    this.entries.set(abs(key), res);
    return Promise.resolve();
  }
  delete(key: string | { url: string }) {
    return Promise.resolve(this.entries.delete(abs(key)));
  }
  keys() {
    return Promise.resolve([...this.entries.keys()].map((url) => ({ url })));
  }
}
export class FakeCaches {
  all = new Map<string, FakeCache>();
  /** Web Locks da mesma origem: valem entre workers, como os caches. */
  private held: Promise<unknown> | null = null;
  locks = {
    request: async (_: string, { ifAvailable = false }: { ifAvailable?: boolean }, fn: (lock: object | null) => Promise<unknown>) => {
      if (this.held && ifAvailable) return fn(null);
      while (this.held) await this.held.catch(() => undefined);
      const run = fn({});
      this.held = run;
      try {
        return await run;
      } finally {
        this.held = null;
      }
    },
  };
  full = false;
  open(name: string) {
    if (!this.all.has(name)) this.all.set(name, new FakeCache(this));
    return Promise.resolve(this.all.get(name)!);
  }
  has = (name: string) => Promise.resolve(this.all.has(name));
  delete = (name: string) => Promise.resolve(this.all.delete(name));
  keys = () => Promise.resolve([...this.all.keys()]);
  async match(key: string, { cacheName }: { cacheName: string }) {
    return this.all.get(cacheName)?.match(key);
  }
  /** Caminhos guardados, sem a base. */
  paths(name: string): string[] {
    return [...(this.all.get(name)?.entries.keys() ?? [])].map((u) => new URL(u).pathname.slice(BASE.length));
  }
}

export type Net = (path: string, init: RequestInit) => Response | Promise<Response>;

/** Rede que serve um mapa de caminho → conteúdo; o resto é 404. */
export const serve =
  (files: Record<string, string>): Net =>
  (path) =>
    path in files ? reply(files[path]!, { type: typeOf(path) }) : reply('não achei', { status: 404 });
export const offline: Net = () => Promise.reject(new TypeError('Failed to fetch'));

export class Worker {
  readonly version: string;
  readonly pre: string;
  net: Net;
  requests: string[] = [];
  skipped = false;
  claimed = false;
  unregistered = false;
  saveData = false;
  /** Há uma versão nova instalando. */
  installing: object | null = null;
  private handlers = new Map<string, (e: unknown) => void>();

  constructor(
    readonly caches: FakeCaches,
    files: Record<string, string>,
    opts: { net?: Net; quota?: number; file?: string; delay?: (ms: number) => Promise<void> } = {},
  ) {
    const hashes = Object.fromEntries(Object.entries(files).map(([k, v]) => [k, contentHash(v)]));
    this.version = precacheVersion(hashes);
    this.pre = `sup-pre-${this.version}`;
    this.net = opts.net ?? serve(files);
    const worker = this;
    const self = {
      SUP: { version: this.version, base: BASE, files: hashes, bytes: 1000, asset: ASSET_NAME, maestro: MAESTRO_NAME },
      location: { origin: ORIGIN },
      addEventListener: (name: string, fn: (e: unknown) => void) => this.handlers.set(name, fn),
      skipWaiting: () => ((this.skipped = true), Promise.resolve()),
      clients: { claim: () => ((this.claimed = true), Promise.resolve()) },
      registration: {
        get installing() {
          return worker.installing;
        },
        unregister: () => ((this.unregistered = true), Promise.resolve(true)),
      },
      navigator: {
        locks: caches.locks,
        get connection() {
          return { saveData: worker.saveData };
        },
        storage: { estimate: () => Promise.resolve({ usage: 0, quota: opts.quota ?? 1e9 }) },
      },
    };
    const fetch = async (input: string | { url: string }, init: RequestInit = {}) => {
      const path = new URL(abs(input)).pathname.slice(BASE.length);
      this.requests.push(path);
      return this.net(path, init);
    };
    const code = readFileSync(resolve(process.cwd(), opts.file ?? 'src/pwa/sw.js'), 'utf8');
    const timeout = opts.delay
      ? (fn: () => void, ms: number) => void opts.delay!(ms).then(fn)
      : () => undefined; // a rede sempre ganha
    new Function('self', 'caches', 'fetch', 'setTimeout', code)(self, caches, fetch, timeout);
  }

  private async run(name: string, event: Record<string, unknown> = {}) {
    const waits: Promise<unknown>[] = [];
    let answer: Promise<Response> | undefined;
    this.handlers.get(name)?.({
      ...event,
      waitUntil: (p: Promise<unknown>) => void waits.push(p),
      respondWith: (p: Promise<Response>) => void (answer = Promise.resolve(p)),
    });
    const settle = async () => {
      for (let i = 0; i < waits.length; i++) await waits[i];
    };
    return { answer, settle };
  }
  async install() {
    await (await this.run('install')).settle();
  }
  async activate() {
    await (await this.run('activate')).settle();
  }
  async start() {
    await this.install();
    await this.activate();
    this.requests = [];
    return this;
  }
  async message(data: unknown, url: string) {
    await (await this.run('message', { data, source: { url } })).settle();
  }
  /** `undefined` se o service worker não intercepta. */
  async request(path: string, opts: { mode?: string; method?: string; headers?: Record<string, string>; background?: boolean } = {}) {
    const url = path.startsWith('http') ? path : ORIGIN + BASE + path;
    const { mode = 'cors', method = 'GET', headers = {} } = opts;
    const { answer, settle } = await this.run('fetch', { request: { url, mode, method, headers: new Headers(headers) } });
    const res = answer && (await answer);
    if (!opts.background) await settle();
    return res && Object.assign(res, { settle });
  }
  open(path: string, opts: { background?: boolean } = {}) {
    return this.request(path, { mode: 'navigate', ...opts });
  }
}
