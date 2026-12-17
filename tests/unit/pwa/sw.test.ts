import { beforeEach, describe, expect, it } from 'vitest';
import { BASE, FakeCaches, offline, ORIGIN, reply, serve, typeOf, Worker, type Net } from './worker';

const page = (body: string, ...assets: string[]) =>
  `<p>${body}</p><link href="${BASE}_astro/Base.AAAAAAAA.css">${assets.map((a) => `<script src="${BASE}_astro/${a}">`).join('')}`;

const V1: Record<string, string> = {
  '': page('home 1', 'Home.11111111.js'),
  'offline/': page('sem internet'),
  'metronomo/': page('metrônomo 1', 'Home.11111111.js'),
  '_astro/Base.AAAAAAAA.css': 'p{}',
  '_astro/Home.11111111.js': 'import("./lazy.11111111.js")',
  '_astro/lazy.11111111.js': 'lazy 1',
  'samples/violao/D2.mp3': 'ré',
};
const V2: Record<string, string> = {
  ...V1,
  '': page('home 2', 'Home.22222222.js'),
  'metronomo/': page('metrônomo 2', 'Home.22222222.js'),
  '_astro/Home.22222222.js': 'import("./lazy.22222222.js")',
  '_astro/lazy.22222222.js': 'lazy 2',
};
delete V2['_astro/Home.11111111.js'];
delete V2['_astro/lazy.11111111.js'];
const V3: Record<string, string> = { ...V2, 'metronomo/': page('metrônomo 3', 'Home.22222222.js') };

/** Páginas fora do pré-carregamento. */
const EXTRA = {
  'acordes/': page('acordes', 'Chords.CCCCCCCC.js', 'Home.11111111.js'),
  '_astro/Chords.CCCCCCCC.js': 'import"./shared.DDDDDDDD.js"',
  '_astro/shared.DDDDDDDD.js': 'x',
};

let caches: FakeCaches;
beforeEach(() => {
  caches = new FakeCaches();
});
const text = (r: Response | undefined) => r?.text();

describe('instalação', () => {
  it('baixa tudo, ativa na hora e assume as abas', async () => {
    const sw = new Worker(caches, V1);
    await sw.install();
    expect(sw.skipped).toBe(true);
    for (const p of Object.keys(V1)) expect(caches.paths(sw.pre)).toContain(p);
    await sw.activate();
    expect(sw.claimed).toBe(true);
  });

  for (const [name, bad] of [
    ['404', () => reply('x', { status: 404 })],
    ['500', () => reply('x', { status: 500 })],
    ['HTML no lugar de JS (captive portal)', () => reply('<p>login', { type: 'text/html' })],
    ['conteúdo de outro deploy', () => reply('outro', { type: 'text/javascript' })],
    ['redirecionada', () => reply('lazy 1', { type: 'text/javascript', redirected: true })],
    ['de outra origem', () => reply('lazy 1', { type: 'text/javascript', kind: 'cors' })],
    ['rede caída', offline],
  ] as [string, Net][]) {
    it(`falha inteira com ${name}, sem ativar; a próxima tentativa só baixa o que faltou`, async () => {
      const sw = new Worker(caches, V1, { net: (p, i) => (p === '_astro/lazy.11111111.js' ? bad(p, i) : serve(V1)(p, i)) });
      await expect(sw.install()).rejects.toThrow();
      expect(sw.skipped).toBe(false);
      const again = new Worker(caches, V1);
      await again.install();
      expect(again.requests).toContain('_astro/lazy.11111111.js');
      expect(again.requests.length).toBeLessThan(Object.keys(V1).length - 2);
      expect(again.skipped).toBe(true);
    });
  }

  it('cópia velha no cache HTTP: baixa de novo sem ele', async () => {
    const modes: unknown[] = [];
    const sw = new Worker(caches, V1, {
      net: (p, init) => {
        if (p !== 'metronomo/') return serve(V1)(p, init);
        modes.push(init.cache);
        return init.cache === 'reload' ? serve(V1)(p, init) : reply('velho');
      },
    });
    await sw.install();
    expect(modes).toEqual(['default', 'reload']);
  });

  it('versão nova copia o que não mudou e baixa só o resto', async () => {
    await new Worker(caches, V1).start();
    const v2 = new Worker(caches, V2);
    await v2.install();
    expect(v2.requests.sort()).toEqual(['', '_astro/Home.22222222.js', '_astro/lazy.22222222.js', 'metronomo/']);
    expect(caches.paths(v2.pre)).toContain('samples/violao/D2.mp3');
  });

  it('sem espaço no aparelho: nem começa a baixar', async () => {
    const sw = new Worker(caches, V1, { quota: 10 });
    await expect(sw.install()).rejects.toThrow();
    expect(sw.requests).toEqual([]);
    expect(await caches.keys()).toEqual([]);
  });

  it('cota estourada no meio: falha, não deixa cache pela metade e a versão anterior segue', async () => {
    const v1 = await new Worker(caches, V1).start();
    caches.full = true;
    await expect(new Worker(caches, V2).install()).rejects.toThrow();
    caches.full = false;
    expect(await caches.keys()).toEqual([v1.pre]);
    v1.net = offline;
    expect(await text(await v1.open('metronomo/'))).toContain('metrônomo 1');
  });
});

describe('ativação', () => {
  it('guarda a versão anterior, apaga as mais velhas e as incompletas, e não toca no que é de outro projeto', async () => {
    await caches.open('outro-projeto');
    await caches.open('workbox-precache-v2');
    const v1 = await new Worker(caches, V1).start();
    const v2 = await new Worker(caches, V2).start();
    await caches.open('sup-pre-pela-metade');
    const v3 = await new Worker(caches, V3).start();
    const names = await caches.keys();
    expect(names).toContain(v2.pre);
    expect(names).toContain(v3.pre);
    expect(names).not.toContain(v1.pre);
    expect(names).not.toContain('sup-pre-pela-metade');
    expect(names).toContain('outro-projeto');
    expect(names).toContain('workbox-precache-v2');
  });

  it('volta para uma versão anterior (deploy desfeito): a última usada é a que fica', async () => {
    const v1 = await new Worker(caches, V1).start();
    const v2 = await new Worker(caches, V2).start();
    await new Worker(caches, V1).start();
    const v3 = await new Worker(caches, V3).start();
    const names = await caches.keys();
    expect(names.sort()).toEqual([v1.pre, v3.pre].sort());
    expect(names).not.toContain(v2.pre);
  });

  it('página visitada em versões antigas continua abrindo sem rede, com os arquivos dela', async () => {
    const v1 = await new Worker(caches, V1).start();
    v1.net = serve({ ...V1, ...EXTRA });
    await v1.open('acordes/');
    await new Worker(caches, V2).start();
    const v3 = await new Worker(caches, V3).start();
    v3.net = offline;
    expect(await text(await v3.open('acordes/'))).toContain('acordes');
    for (const a of ['Chords.CCCCCCCC.js', 'shared.DDDDDDDD.js', 'Home.11111111.js', 'lazy.11111111.js']) {
      expect((await v3.request(`_astro/${a}`))?.status, a).toBe(200);
    }
  });

  it('página visitada que perdeu um arquivo sai: melhor a página sem internet que uma quebrada', async () => {
    const v1 = await new Worker(caches, V1).start();
    v1.net = serve({ ...V1, ...EXTRA });
    await v1.open('acordes/');
    await caches.all.get('sup-assets')!.delete(`${BASE}_astro/shared.DDDDDDDD.js`);
    await new Worker(caches, V2).start();
    expect(caches.paths('sup-pages')).toEqual([]);
  });

  it('arquivo avulso que nenhuma página guardada usa sai', async () => {
    const v1 = await new Worker(caches, V1).start();
    v1.net = () => reply('y', { type: 'text/javascript' });
    await v1.request('_astro/solto.ZZZZZZZZ.js');
    expect(caches.paths('sup-assets')).toEqual(['_astro/solto.ZZZZZZZZ.js']);
    await new Worker(caches, V2).start();
    expect(caches.paths('sup-assets')).toEqual([]);
  });
});

describe('páginas', () => {
  it('a rede vem primeiro, sem passar pelo cache HTTP', async () => {
    const sw = await new Worker(caches, V1).start();
    let init: RequestInit = {};
    sw.net = (_, i) => ((init = i), reply(page('novo')));
    expect(await text(await sw.open('metronomo/'))).toContain('novo');
    expect(init).toMatchObject({ cache: 'no-cache', redirect: 'manual' });
  });

  it('sem rede: a guardada, também com busca e sem a barra do fim', async () => {
    const sw = await new Worker(caches, V1, {}).start();
    sw.net = offline;
    for (const p of ['metronomo/', 'metronomo/?bpm=70', 'metronomo', 'metronomo/index.html']) {
      expect(await text(await sw.open(p)), p).toContain('metrônomo 1');
    }
    expect(await text(await sw.open('?origem=app'))).toContain('home 1');
  });

  it('sem rede e nunca vista: a página sem internet', async () => {
    const sw = await new Worker(caches, V1).start();
    sw.net = offline;
    expect(await text(await sw.open('musicas/'))).toContain('sem internet');
  });

  for (const status of [404, 500]) {
    it(`${status} é repassado, e a cópia guardada fica como estava`, async () => {
      const sw = await new Worker(caches, V1).start();
      sw.net = serve({ ...V1, ...EXTRA });
      await sw.open('acordes/');
      sw.net = () => reply('erro', { status });
      expect((await sw.open('acordes/'))?.status).toBe(status);
      expect((await sw.open('metronomo/'))?.status).toBe(status);
      sw.net = offline;
      expect(await text(await sw.open('acordes/'))).toContain('acordes');
    });
  }

  it('redirecionamento é repassado ao navegador e não é guardado', async () => {
    const sw = await new Worker(caches, V1).start();
    sw.net = () => reply(null, { kind: 'opaqueredirect' });
    expect((await sw.open('acordes'))?.type).toBe('opaqueredirect');
    expect(caches.paths('sup-pages')).toEqual([]);
  });

  it('mais de 4 s: mostra a guardada, e a resposta atrasada ainda atualiza o cache', async () => {
    let elapse = () => {};
    const waits: number[] = [];
    const sw = new Worker(caches, V1, { delay: (ms) => (waits.push(ms), new Promise((r) => (elapse = r))) });
    await sw.start();
    sw.net = serve({ ...V1, ...EXTRA });
    await sw.open('acordes/');

    let answer = (_: Response) => {};
    sw.net = (p) => (p === 'acordes/' ? new Promise((r) => (answer = r)) : serve({ ...V1, ...EXTRA })(p, {}));
    const pending = sw.open('acordes/', { background: true });
    await Promise.resolve();
    elapse();
    const res = await pending;
    expect(waits.at(-1)).toBe(4000);
    expect(await text(res)).toContain('acordes');
    answer(reply(page('acordes novos', 'Chords.CCCCCCCC.js')));
    await res!.settle();
    sw.net = offline;
    expect(await text(await sw.open('acordes/'))).toContain('acordes novos');
  });

  it('mais de 4 s e nada guardado: espera a rede, não mostra a página sem internet', async () => {
    const sw = new Worker(caches, V1, { delay: () => Promise.resolve() });
    await sw.start();
    sw.net = () => new Promise((r) => setTimeout(() => r(reply(page('devagar'))), 20));
    expect(await text(await sw.open('musicas/'))).toContain('devagar');
  });

  it('visitada: guarda a página e tudo o que ela usa, mesmo o que ainda não foi pedido', async () => {
    const sw = await new Worker(caches, V1).start();
    sw.net = serve({ ...V1, ...EXTRA });
    await sw.open('acordes/?tipo=5');
    expect(caches.paths('sup-pages')).toEqual(['acordes/']);
    expect(caches.paths('sup-assets').sort()).toEqual(['_astro/Chords.CCCCCCCC.js', '_astro/shared.DDDDDDDD.js']);
  });

  it('não guarda pela metade: se um arquivo da página falha, a página não entra', async () => {
    const sw = await new Worker(caches, V1).start();
    sw.net = (p, i) => (p.includes('shared') ? reply('<p>login') : serve({ ...V1, ...EXTRA })(p, i));
    expect((await sw.open('acordes/'))?.status).toBe(200);
    expect(caches.paths('sup-pages')).toEqual([]);
  });

  it('HTML que não é do site (captive portal) não é guardado', async () => {
    const sw = await new Worker(caches, V1).start();
    sw.net = () => reply('<h1>Entre no Wi-Fi</h1>');
    await sw.open('acordes/');
    expect(caches.paths('sup-pages')).toEqual([]);
  });

  it('no máximo 60 páginas: sai a mais antiga', async () => {
    const sw = await new Worker(caches, V1).start();
    sw.net = (p, i) => (p.startsWith('p') ? reply(page(p)) : serve(V1)(p, i));
    for (let i = 0; i < 62; i++) await sw.open(`p${i}/`);
    await sw.open('p2/');
    await sw.open('p62/');
    const kept = caches.paths('sup-pages');
    expect(kept).toHaveLength(60);
    expect(kept).not.toContain('p1/');
    expect(kept).toContain('p2/');
  });

  it('cota estourada não quebra a navegação', async () => {
    const sw = await new Worker(caches, V1).start();
    caches.full = true;
    sw.net = serve({ ...V1, ...EXTRA });
    expect(await text(await sw.open('acordes/'))).toContain('acordes');
    expect(await text(await sw.request('_astro/Chords.CCCCCCCC.js'))).toContain('shared');
  });

  it('a página aberta antes de o service worker existir entra quando ela avisa', async () => {
    const sw = await new Worker(caches, V1).start();
    sw.net = serve({ ...V1, ...EXTRA });
    await sw.message('sup:save-page', `${ORIGIN}${BASE}acordes/?x=1`);
    expect(caches.paths('sup-pages')).toEqual(['acordes/']);
    await sw.message('sup:save-page', `${ORIGIN}/outro/`);
    await sw.message('outra coisa', `${ORIGIN}${BASE}musicas/`);
    expect(caches.paths('sup-pages')).toEqual(['acordes/']);
  });
});

describe('arquivos', () => {
  it('_astro e samples: do cache, sem rede', async () => {
    const sw = await new Worker(caches, V1).start();
    expect(await text(await sw.request('_astro/lazy.11111111.js'))).toBe('lazy 1');
    expect(await text(await sw.request('samples/violao/D2.mp3'))).toBe('ré');
    expect(sw.requests).toEqual([]);
  });

  it('aba aberta antes do deploy: o import() dela, que já dá 404, sai do cache anterior', async () => {
    await new Worker(caches, V1).start();
    const v2 = await new Worker(caches, V2).start();
    for (const net of [serve(V2), offline]) {
      v2.net = net;
      expect(await text(await v2.request('_astro/lazy.11111111.js'))).toBe('lazy 1');
    }
  });

  it('fora do cache: rede, e guarda só 200 do tipo certo', async () => {
    const sw = await new Worker(caches, V1).start();
    const path = '_astro/Novo.NNNNNNNN.js';
    for (const bad of [reply('x', { status: 404 }), reply('<p>login'), reply('x', { type: typeOf(path), kind: 'opaque' }), reply('x', { type: typeOf(path), redirected: true })]) {
      sw.net = () => bad;
      expect((await sw.request(path))?.status).toBe(bad.status);
      expect(caches.paths('sup-assets')).toEqual([]);
    }
    sw.net = () => reply('bom', { type: typeOf(path) });
    await sw.request(path);
    sw.net = offline;
    expect(await text(await sw.request(path))).toBe('bom');
  });

  it('Maestro: só depois do primeiro uso, num cache próprio de no máximo 4 arquivos', async () => {
    const sw = await new Worker(caches, V1).start();
    sw.net = (p) => reply('m', { type: typeOf(p) === 'text/html; charset=utf-8' ? 'application/octet-stream' : typeOf(p) });
    const files = ['vision_bundle.A.js', 'vision_wasm_internal.A.js', 'vision_wasm_internal.A.wasm', 'hand_landmarker.A.task', 'hand_landmarker.B.task'];
    for (const f of files) await sw.request(`_astro/${f}`);
    expect(caches.paths('sup-maestro')).toEqual(files.slice(1).map((f) => `_astro/${f}`));
    sw.net = offline;
    expect((await sw.request('_astro/hand_landmarker.B.task'))?.status).toBe(200);
  });

  it('outros arquivos: rede primeiro, depois o cache', async () => {
    const sw = await new Worker(caches, V1).start();
    let n = 0;
    sw.net = () => reply(`v${++n}`, { type: 'text/plain' });
    await sw.request('licencas/mit.txt');
    expect(await text(await sw.request('licencas/mit.txt'))).toBe('v2');
    sw.net = offline;
    expect(await text(await sw.request('licencas/mit.txt'))).toBe('v2');
    await expect(sw.request('licencas/outra.txt')).rejects.toThrow();
  });
});

describe('não intercepta', () => {
  it('outra origem, outro projeto da mesma origem, POST, Range, o próprio sw.js e o manifesto', async () => {
    const sw = await new Worker(caches, V1).start();
    expect(await sw.request('https://www.youtube.com/x')).toBeUndefined();
    expect(await sw.request(`${ORIGIN}/outro-projeto/`, { mode: 'navigate' })).toBeUndefined();
    expect(await sw.request('metronomo/', { method: 'POST' })).toBeUndefined();
    expect(await sw.request('samples/violao/D2.mp3', { headers: { range: 'bytes=0-' } })).toBeUndefined();
    expect(await sw.request('sw.js')).toBeUndefined();
    expect(await sw.open('sw.js')).toBeUndefined();
    expect(await sw.request('manifest.webmanifest')).toBeUndefined();
  });
});

describe('saída de emergência (sw-off.js)', () => {
  it('apaga só os caches sup-, se desregistra e não intercepta nada', async () => {
    await caches.open('outro-projeto');
    const v1 = await new Worker(caches, V1).start();
    v1.net = serve({ ...V1, ...EXTRA });
    await v1.open('acordes/');
    const off = await new Worker(caches, {}, { file: 'src/pwa/sw-off.js' }).start();
    expect(await caches.keys()).toEqual(['outro-projeto']);
    expect(off.skipped).toBe(true);
    expect(off.unregistered).toBe(true);
    expect(await off.open('metronomo/')).toBeUndefined();
  });
});
