/*
 * Service worker. Script clássico, sem import: no build, a integração (`integration.ts`) escreve
 * `self.SUP = {…}` antes deste código e publica o resultado em `sw.js`. Regras e motivos:
 * docs/arquitetura.md, seção 9. Os testes rodam este arquivo com `caches` e `fetch` falsos.
 *
 * Uma versão nova nunca pode ficar presa: página é sempre rede primeiro, e `sw.js` nunca passa
 * por aqui. A origem é dividida com outros projetos: só se mexe em caches `sup-`.
 */
const { version, base, files, bytes, asset, maestro } = self.SUP;

/** Pré-carregamento desta versão: páginas, JS, CSS, fontes e samples, sempre coerentes entre si. */
const PRE = `sup-pre-${version}`;
/** Páginas visitadas fora da lista, e os arquivos que elas usam. */
const PAGES = 'sup-pages';
const ASSETS = 'sup-assets';
const MAESTRO = 'sup-maestro';
/** Quantas entradas cada cache guarda; a mais antiga sai. */
const MAX = { [PAGES]: 60, [ASSETS]: 300, [MAESTRO]: 4 };
/** Escrita por último: marca o pré-carregamento como completo e diz a ordem das versões. */
const META = `${base}__sup-pre.json`;
const SLOW_MS = 4000;
const DOWNLOADS = 6;

const ASSET = new RegExp(asset, 'g');
const MAESTRO_NAME = new RegExp(maestro);

// ---------- respostas ----------

const isPage = (path) => path === '' || path.endsWith('/');

/** `metronomo` e `metronomo/index.html` são a mesma página que `metronomo/`. */
function pagePath(path) {
  const p = path.replace(/(^|\/)index\.html$/, '$1');
  return isPage(p) || /\.[^/]*$/.test(p) ? p : `${p}/`;
}

/**
 * Se dá para guardar: 200 do próprio site, sem redirecionamento (o Safari recusa uma resposta
 * redirecionada vinda do cache) e do tipo certo (um portal de Wi-Fi devolve HTML no lugar do JS).
 */
function storable(res, path) {
  if (res.status !== 200 || res.type !== 'basic' || res.redirected) return false;
  const type = res.headers.get('content-type') ?? '';
  if (isPage(path)) return type.includes('text/html');
  if (path.endsWith('.js')) return type.includes('javascript');
  if (path.endsWith('.css')) return type.includes('text/css');
  return !type.includes('text/html');
}

async function digest(res) {
  const sum = new Uint8Array(await crypto.subtle.digest('SHA-256', await res.arrayBuffer()));
  return Array.from(sum.subarray(0, 8), (b) => b.toString(16).padStart(2, '0')).join('');
}

// ---------- caches ----------

const read = (cacheName, path) => caches.match(base + path, { cacheName, ignoreVary: true });

/** Os outros pré-carregamentos, do mais novo ao mais velho; `meta` nulo se a instalação não terminou. */
async function otherVersions() {
  const names = (await caches.keys()).filter((n) => n.startsWith('sup-pre-') && n !== PRE);
  const all = await Promise.all(
    names.map(async (name) => ({ name, meta: (await (await caches.match(META, { cacheName: name }))?.json()) ?? null })),
  );
  return all.sort((a, b) => (b.meta?.order ?? 0) - (a.meta?.order ?? 0));
}

/** Guarda e respeita o limite. `false` se não coube: guardar nunca pode quebrar a navegação. */
async function keep(cacheName, path, res) {
  try {
    const cache = await caches.open(cacheName);
    await cache.put(base + path, res);
    const keys = await cache.keys();
    await Promise.all(keys.slice(0, Math.max(0, keys.length - MAX[cacheName])).map((k) => cache.delete(k)));
    return true;
  } catch {
    return false;
  }
}

/** Procura um arquivo em todas as versões: uma aba aberta antes do deploy ainda pede os dela. */
async function findFile(path) {
  const names = [PRE, ...(await caches.keys()).filter((n) => n.startsWith('sup-pre-') && n !== PRE), ASSETS, MAESTRO];
  for (const name of names) {
    const hit = await read(name, path);
    if (hit) return hit;
  }
  return undefined;
}

/**
 * Passa por todos os arquivos de `_astro/` que um HTML usa, direta ou indiretamente. `visit`
 * devolve a resposta de um arquivo para seguir os imports dele, ou nada para parar ali.
 */
async function walk(html, visit) {
  const names = (text) => (text.match(ASSET) ?? []).filter((n) => !MAESTRO_NAME.test(n));
  const seen = new Set();
  const queue = names(html);
  for (let name = queue.pop(); name !== undefined; name = queue.pop()) {
    if (seen.has(name)) continue;
    seen.add(name);
    const res = await visit(`_astro/${name}`);
    if (res && !name.endsWith('.woff2')) queue.push(...names(await res.text()));
  }
  return seen.size;
}

// ---------- instalação e ativação ----------

/** Baixa e confere o conteúdo. Cópia velha ou estragada no cache HTTP: tenta de novo sem ele. */
async function download(path, hash) {
  for (const cache of ['default', 'reload']) {
    const res = await fetch(base + path, { cache });
    if (storable(res, path) && (await digest(res.clone())) === hash) return res;
  }
  throw new Error(`resposta inesperada: ${path}`);
}

const isComplete = async () => Boolean(await caches.match(META, { cacheName: PRE }));
const savesData = () => Boolean(self.navigator.connection?.saveData);

/** Só um worker do site enche cache por vez. Com `ifAvailable`, `task` recebe `null` se há outro. */
function alone(options, task) {
  const { locks } = self.navigator;
  return locks ? locks.request('sup-install', options, task) : task({});
}

/**
 * Tudo ou nada. Se cair no meio, o que já foi conferido fica para a próxima tentativa. `stop` é
 * consultado entre um arquivo e outro.
 */
async function fill(stop = () => false) {
  const older = await otherVersions();
  const inUse = await isComplete(); // outro `sw.js` com a mesma lista: é o cache que a versão em uso serve
  const missing = [];
  for (const path of Object.keys(files)) if (!(await read(PRE, path))) missing.push(path);
  if (missing.length > 0) {
    if (savesData() && older.some((o) => o.meta)) throw new Error('economia de dados');
    const { usage = 0, quota = Infinity } = (await self.navigator.storage?.estimate?.()) ?? {};
    if (quota - usage < bytes) throw new Error('sem espaço');
  }
  const cache = await caches.open(PRE);
  let failed = false;
  const next = async () => {
    for (let path = missing.pop(); path !== undefined && !failed; path = missing.pop()) {
      if (stop()) throw new Error('uma versão nova está instalando');
      const same = older.find((o) => o.meta?.files[path] === files[path]);
      const copy = same && (await read(same.name, path));
      await cache.put(base + path, copy ?? (await download(path, files[path])));
    }
  };
  try {
    const fail = (e) => {
      failed = true;
      throw e;
    };
    const results = await Promise.allSettled(Array.from({ length: DOWNLOADS }, () => next().catch(fail)));
    const error = results.find((r) => r.status === 'rejected');
    if (error) throw error.reason;
    const order = Math.max(0, ...older.map((o) => o.meta?.order ?? 0)) + 1;
    await cache.put(META, new Response(JSON.stringify({ order, files }), { headers: { 'content-type': 'application/json' } }));
  } catch (e) {
    if (e?.name === 'QuotaExceededError' && !inUse) await caches.delete(PRE);
    throw e;
  }
}

let repairing;
/**
 * Outro projeto da mesma origem pode apagar os caches: como o `sw.js` não mudou, o navegador nunca
 * chamaria `install` de novo. Dá a vez a uma versão nova que esteja instalando. Falhou, só tenta de
 * novo na próxima vida do worker, para não baixar a cada página aberta. Nunca rejeita.
 */
function repair() {
  repairing ??= (async () => {
    if (savesData() || (await isComplete())) return;
    await alone({ ifAvailable: true }, (lock) => lock && fill(() => Boolean(self.registration.installing)));
  })().then(
    () => void (repairing = undefined),
    () => undefined,
  );
  return repairing;
}

/**
 * Fica a versão anterior (a aba aberta antes do deploy usa os arquivos dela); saem as mais velhas e
 * as incompletas. Antes, o que as páginas visitadas ainda usam passa para `ASSETS`, e o que nenhuma
 * usa sai de lá.
 */
async function tidy() {
  const previous = (await otherVersions()).find((o) => o.meta)?.name;
  const known = [PRE, previous, PAGES, ASSETS, MAESTRO];
  const old = (await caches.keys()).filter((n) => n.startsWith('sup-') && !known.includes(n));
  try {
    if (await caches.has(PAGES)) await sweep([PRE, previous], old);
    else await caches.delete(ASSETS);
  } finally {
    await Promise.all(old.map((n) => caches.delete(n)));
  }
}

async function sweep(current, old) {
  const pages = await caches.open(PAGES);
  const used = new Set();
  let lost = false;
  const visit = async (path) => {
    for (const name of current) if (name && (await read(name, path))) return undefined;
    used.add(base + path);
    const saved = await read(ASSETS, path);
    if (saved) return saved;
    for (const name of old) {
      const res = await read(name, path);
      if (res && (await keep(ASSETS, path, res.clone()))) return res;
    }
    lost = true;
    return undefined;
  };
  for (const key of await pages.keys()) {
    lost = false;
    await walk(await (await pages.match(key, { ignoreVary: true })).text(), visit);
    if (lost) await pages.delete(key); // abriria quebrada
  }
  const assets = await caches.open(ASSETS);
  for (const key of await assets.keys()) if (!used.has(new URL(key.url).pathname)) await assets.delete(key);
}

// ---------- pedidos ----------

/**
 * Guarda uma página visitada, com tudo o que ela usa: sem isso, uma parte que só carrega ao rolar
 * ficaria morta sem rede. Faltou um arquivo, a página não entra. As do pré-carregamento não passam
 * por aqui: mudam todas juntas, na instalação da versão nova, com os arquivos delas.
 */
async function savePage(path, res) {
  if (path in files || !isPage(path) || !storable(res, path)) return;
  const html = await res.clone().text();
  const count = await walk(html, async (file) => {
    for (const name of await caches.keys()) if (name.startsWith('sup-pre-') && (await read(name, file))) return undefined;
    const saved = await read(ASSETS, file);
    if (saved) return saved;
    const got = await fetch(base + file);
    if (!storable(got, file) || !(await keep(ASSETS, file, got.clone()))) throw new Error(`não guardou: ${file}`);
    return got;
  });
  // sem nenhum arquivo do site, não é página dele (portal de Wi-Fi)
  if (count > 0) await keep(PAGES, path, res);
}

/**
 * Rede primeiro. Em 4 s sem resposta, ou com o servidor quebrado (5xx), a guardada; sem guardada,
 * espera a rede e repassa o que vier. Para as do pré-carregamento, que sempre têm cópia, os 4 s valem
 * até o fim do corpo: a conexão pode travar depois do cabeçalho.
 */
async function openPage(network, path) {
  const slow = new Promise((resolve) => setTimeout(() => resolve('slow'), SLOW_MS));
  const online = network
    .then(async (res) => {
      if (path in files) await res.clone().arrayBuffer();
      return res;
    })
    .catch(() => null);
  const first = await Promise.race([online, slow]);
  if (first && first !== 'slow' && first.status < 500) return first;
  return (
    (await read(PRE, path)) ??
    (await read(PAGES, path)) ??
    (await network.catch(() => null)) ??
    (await read(PRE, 'offline/')) ??
    Response.error()
  );
}

/** Nome com hash ou sample: cache primeiro. */
async function openFile(event, path) {
  const hit = await findFile(path);
  if (hit) return hit;
  const res = await fetch(event.request);
  const store = MAESTRO_NAME.test(path.slice('_astro/'.length)) ? MAESTRO : ASSETS;
  if (storable(res, path)) event.waitUntil(keep(store, path, res.clone()));
  return res;
}

async function openOther(event, path) {
  try {
    const res = await fetch(event.request);
    if (!isPage(path) && storable(res, path)) event.waitUntil(keep(ASSETS, path, res.clone()));
    return res;
  } catch (e) {
    const hit = await findFile(path);
    if (hit) return hit;
    throw e;
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(alone({}, () => fill()).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  // arrumar a casa pode falhar (cota, cache corrompido); assumir as abas, não
  event.waitUntil(tidy().catch(() => undefined).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || request.headers.has('range')) return;
  if (url.origin !== self.location.origin || !url.pathname.startsWith(base)) return;
  const path = url.pathname.slice(base.length);
  if (path === 'sw.js' || path === 'manifest.webmanifest') return;

  if (request.mode === 'navigate') {
    // `no-cache`: confere com o servidor, senão os 10 min de cache do GitHub Pages valeriam como rede.
    // `manual`: quem segue um redirecionamento é o navegador.
    const network = fetch(request.url, { cache: 'no-cache', redirect: 'manual', credentials: 'same-origin' });
    const page = pagePath(path);
    // a resposta que chega depois dos 4 s também atualiza o cache
    event.waitUntil(network.then((res) => savePage(page, res.clone())).catch(() => undefined));
    event.waitUntil(network.then((res) => (res.ok ? repair() : undefined)).catch(() => undefined));
    event.respondWith(openPage(network, page));
  } else if (path.startsWith('_astro/') || path.startsWith('samples/')) {
    event.respondWith(openFile(event, path));
  } else {
    event.respondWith(openOther(event, path));
  }
});

/** Na primeira visita a página abre antes de haver service worker: ela pede para ser guardada. */
self.addEventListener('message', (event) => {
  if (event.data !== 'sup:save-page') return;
  const url = new URL(event.source.url);
  if (url.origin !== self.location.origin || !url.pathname.startsWith(base)) return;
  const path = pagePath(url.pathname.slice(base.length));
  event.waitUntil(fetch(base + path).then((res) => savePage(path, res)).catch(() => undefined));
});
