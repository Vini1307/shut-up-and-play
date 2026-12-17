import { rmSync } from 'node:fs';
import path from 'node:path';
import { expect, test as base, type Page } from './muted';
import { assetNames } from '../../src/pwa/precache';
import { PWA_ENABLED } from '../../src/pwa/enabled';
import { bump, killVersion, newVersion, Site } from './pwa-server';

// Cada teste tem um servidor próprio, que troca de versão, atrasa e cai. "Sem rede" é o servidor
// recusar conexões: vale também para o service worker, nos dois motores.
const test = base.extend<{ site: Site }, { v2: string; off: string }>({
  site: async ({}, use) => {
    const site = await Site.start();
    await use(site);
    site.stop();
  },
  v2: [
    async ({}, use) => {
      const dir = newVersion();
      await use(dir);
      rmSync(path.dirname(dir), { recursive: true });
    },
    { scope: 'worker' },
  ],
  off: [
    async ({}, use) => {
      const dir = killVersion();
      await use(dir);
      rmSync(path.dirname(dir), { recursive: true });
    },
    { scope: 'worker' },
  ],
});
const WAV = path.resolve(import.meta.dirname, '../fixtures/audio/a2-110hz.wav');
test.use({
  serviceWorkers: 'allow',
  // microfone falso (só o Chrome lê)
  launchOptions: {
    args: ['--mute-audio', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${WAV}`],
  },
});

const HEAVY = /vision|\.wasm|\.task/;
const h1 = (page: Page) => page.getByRole('heading', { level: 1 });
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

/** Com a saída de emergência publicada, não há o que instalar: a CI segue verde. */
const needsWorker = () => test.skip(!PWA_ENABLED, 'service worker desligado em src/pwa/enabled.ts');

/** Abre a página e espera o service worker instalar e assumir a aba. */
async function install(page: Page, site: Site, route = '') {
  needsWorker();
  await page.goto(site.url + route);
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
}
const cacheNames = (page: Page) => page.evaluate(() => caches.keys());
const cached = (page: Page, name: string) =>
  page.evaluate(async (n) => (await (await caches.open(n)).keys()).map((r) => new URL(r.url).pathname.replace('/shut-up-and-play/', '')), name);
/** Caches de pré-carregamento com a instalação terminada. */
const versions = async (page: Page) => (await cacheNames(page)).filter((n) => n.startsWith('sup-pre-'));
/** Publica outra versão e espera ela assumir. */
async function deploy(page: Page, site: Site, dir: string) {
  site.dir = dir;
  const before = await page.evaluateHandle(() => {
    const w = window as unknown as { swap: Promise<unknown> };
    w.swap = new Promise((r) => navigator.serviceWorker.addEventListener('controllerchange', r, { once: true }));
    return 0;
  });
  await before.dispose();
  await page.evaluate(async () => {
    await (await navigator.serviceWorker.ready).update();
    await (window as unknown as { swap: Promise<unknown> }).swap;
  });
}

test('depois de uma visita, sem rede: ferramentas, trilha, conceito, treino e som funcionam', async ({ page, site }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await install(page, site);
  expect(site.requests.filter((r) => HEAVY.test(r))).toEqual([]);
  site.goDown();

  await page.goto(`${site.url}afinador/`);
  await expect(button(page, 'Ativar microfone')).toBeVisible();
  await button(page, 'Ouvir corda 6 (Mi)').click();
  await page.waitForTimeout(2000); // o prazo do start() é 1,5 s: o aviso apareceria dentro dele
  await expect(page.getByText(/Não foi possível carregar o áudio/)).toHaveCount(0);

  await page.goto(`${site.url}metronomo/?bpm=70`);
  await expect(page.getByRole('spinbutton').or(page.getByRole('slider')).first()).toHaveValue('70');
  await button(page, 'Tocar').click();
  await expect(button(page, 'Parar')).toBeVisible();

  await page.goto(`${site.url}trilha/`);
  await expect(h1(page)).toBeVisible();
  await page.goto(`${site.url}trilha/0/`);
  await page.getByRole('link', { name: /^Estude:/ }).first().click();
  await expect(page).toHaveURL(/\/conceitos\//);
  await expect(h1(page)).not.toHaveText('Sem internet');

  await page.goto(`${site.url}treino/`);
  await button(page, 'Começar o treino').click();
  await expect(button(page, 'Pausar')).toBeVisible();
  await page.goto(`${site.url}diario/`);
  await expect(h1(page)).toHaveText(/Diário/);
  expect(errors).toEqual([]);
});

test('sem rede, a home de quem volta abre com o riff do dia, e ele toca', async ({ page, site }) => {
  await install(page, site);
  await page.evaluate(() => localStorage.setItem('sup:theme', 'sg-cherry'));
  site.goDown();
  await page.goto(site.url);
  const riff = page.getByRole('region', { name: 'Riff do dia' });
  await riff.getByRole('button', { name: /^Repetir:/ }).click();
  await expect(riff.locator('[data-col][data-active="true"]')).toHaveCount(1);
  await expect(page.getByText(/Não foi possível carregar o áudio/)).toHaveCount(0);
});

test('sem rede, o afinador ouve o microfone', async ({ page, site }, info) => {
  test.skip(info.project.name !== 'chromium', 'microfone falso só no Chrome');
  await install(page, site);
  site.goDown();
  await page.goto(`${site.url}afinador/`);
  await button(page, 'Ativar microfone').click();
  await expect(page.getByText('Corda 5', { exact: true })).toBeVisible();
});

test('página nunca aberta, sem rede: aviso, links que funcionam e "Tentar de novo"', async ({ page, site }) => {
  await install(page, site);
  site.goDown();
  await page.goto(`${site.url}musicas/?q=lisa`);
  await expect(h1(page)).toHaveText('Sem internet');
  expect(page.url()).toBe(`${site.url}musicas/?q=lisa`);
  const main = page.getByRole('main');
  for (const name of ['Afinador', 'Metrônomo', 'Trilha de estudo', 'Treino de hoje', 'Diário de treino', 'Gerador de riff', 'Lista de acordes', 'Lista de afinações']) {
    const link = main.getByRole('link', { name });
    await expect(link).toBeVisible();
    expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
  site.goUp();
  await main.getByRole('link', { name: 'Tentar de novo' }).click();
  await expect(h1(page)).toHaveText('Músicas');
  expect(page.url()).toBe(`${site.url}musicas/?q=lisa`);
});

test('página visitada fora da lista abre sem rede, com a ilha viva; a primeira de todas também', async ({ page, site }) => {
  await install(page, site, 'acordes/la/menor/');
  await expect.poll(() => cached(page, 'sup-pages')).toContain('acordes/la/menor/');
  await page.goto(`${site.url}campo-harmonico/`);
  await expect.poll(() => cached(page, 'sup-pages')).toContain('campo-harmonico/');
  site.goDown();
  for (const [route, island] of [['acordes/la/menor/', 'ChordExplorer'], ['campo-harmonico/', 'HarmonyTool']] as const) {
    await page.goto(site.url + route);
    await expect(page.locator(`astro-island[component-export="${island}"]:not([ssr])`)).toBeAttached();
    await expect(h1(page)).not.toHaveText('Sem internet');
  }
  expect(site.requests.filter((r) => HEAVY.test(r))).toEqual([]);
});

test('gerador de riff, nunca aberto: sem rede, abre pelo riff do dia da home, e um link com outro riff também', async ({ page, site }) => {
  await install(page, site);
  await page.evaluate(() => localStorage.setItem('sup:theme', 'sg-cherry'));
  site.goDown();
  await page.goto(site.url);
  const day = page.getByRole('region', { name: 'Riff do dia' });
  const title = await day.getByRole('heading', { level: 3 }).innerText();
  await day.getByRole('link', { name: 'Abrir no gerador' }).click();
  await expect(page.getByRole('heading', { level: 3, name: title })).toBeVisible();
  await page.goto(`${site.url}gerador-de-riff/?tom=la&escala=blues&compassos=1&bpm=180&riff=9`);
  await expect(page.getByRole('heading', { level: 3, name: 'Riff em Lá blues' })).toBeVisible();
  await button(page, 'Outro riff').click();
  await expect(page).toHaveURL(/riff=1\d$/);
  await page.getByRole('button', { name: /^Repetir:/ }).click();
  await expect(page.locator('[data-col][data-active="true"]')).toHaveCount(1);
  await expect(page.getByText(/Não foi possível carregar o áudio/)).toHaveCount(0);
});

test('deploy novo: HTML novo no primeiro recarregamento, e a aba antiga segue com os arquivos dela', async ({ page, context, site, v2 }) => {
  await install(page, site);
  const [v1] = await versions(page);
  // um arquivo que esta aba ainda não carregou, e que o deploy troca de nome
  const html = await page.evaluate((u) => fetch(u).then((r) => r.text()), `${site.url}treino/`);
  const chunk = assetNames(html).find((n) => n.startsWith('TrainingTool') && n.endsWith('.js'))!;
  const load = () => page.evaluate((u) => import(u).then((m) => Object.keys(m).length), `${site.url}_astro/${chunk}`);

  const other = await context.newPage();
  await other.goto(`${site.url}metronomo/`);
  await expect(h1(other)).toHaveText('Metrônomo');
  site.dir = v2;
  await other.reload();
  await expect(h1(other)).toHaveText('Novo: Metrônomo');

  await deploy(other, site, v2);
  expect(await versions(page)).toHaveLength(2);
  expect(await versions(page)).toContain(v1);
  // no servidor o arquivo antigo já não existe
  expect((await page.request.get(`${site.url}_astro/${chunk}`)).status()).toBe(404);
  expect((await page.request.get(`${site.url}_astro/${bump(chunk)}`)).status()).toBe(200);
  expect(await load()).toBeGreaterThan(0);
  // `import()` guarda o módulo na aba: sem rede, confere o arquivo
  site.goDown();
  expect(await page.evaluate((u) => fetch(u).then((r) => r.status), `${site.url}_astro/${chunk}`)).toBe(200);

  await page.goto(`${site.url}metronomo/`);
  await expect(h1(page)).toHaveText('Novo: Metrônomo');
  await expect(button(page, 'Tocar')).toBeVisible();
});

test('deploy novo baixa só o que mudou', async ({ page, site, v2 }) => {
  await install(page, site);
  site.requests = [];
  await deploy(page, site, v2);
  expect(site.requests.filter((r) => /\.(mp3|woff2)$/.test(r))).toEqual([]);
  expect(site.requests).toContain('metronomo/');
});

test('rede lenta: em 4 s abre a guardada; a resposta atrasada atualiza o cache', async ({ page, site, v2 }) => {
  await install(page, site);
  await page.goto(`${site.url}musicas/`);
  await expect.poll(() => cached(page, 'sup-pages')).toContain('musicas/');
  site.override = (p) => (p === 'sw.js' ? { status: 503 } : undefined); // só a página muda
  site.dir = v2;
  site.delay = 7000;
  const start = Date.now();
  await page.goto(`${site.url}musicas/`);
  await expect(h1(page)).toHaveText('Músicas');
  const took = Date.now() - start;
  expect(took).toBeGreaterThan(3500);
  expect(took).toBeLessThan(6900);
  const saved = () =>
    page.evaluate(async (u) => (await caches.match(u, { cacheName: 'sup-pages' }))?.text(), `${site.url}musicas/`);
  await expect.poll(saved, { timeout: 15_000 }).toContain('Novo: ');
});

test('rede lenta e página nunca aberta: espera, não diz que não há internet', async ({ page, site }) => {
  await install(page, site);
  site.delay = 5500;
  await page.goto(`${site.url}musicas/`);
  await expect(h1(page)).toHaveText('Músicas');
});

test('erro do servidor: 404 é repassado; com 503, abre a guardada ou, sem ela, o erro', async ({ page, site }) => {
  await install(page, site);
  expect((await page.goto(`${site.url}nao-existe/`))?.status()).toBe(404);
  site.override = () => ({ status: 503, body: '<h1>Fora do ar</h1>' });
  await page.goto(`${site.url}metronomo/`);
  await expect(h1(page)).toHaveText('Metrônomo');
  expect((await page.goto(`${site.url}escalas/`))?.status()).toBe(503);
  await expect(h1(page)).toHaveText('Fora do ar');
});

test('corpo que trava no meio: em 4 s abre a guardada', async ({ page, site }) => {
  await install(page, site);
  site.stall = 'metronomo/';
  const start = Date.now();
  await page.goto(`${site.url}metronomo/`);
  await expect(button(page, 'Tocar')).toBeVisible();
  expect(Date.now() - start).toBeGreaterThan(3500);
});

test('caches apagados por fora: voltam na próxima página com rede', async ({ page, site }) => {
  await install(page, site);
  await page.evaluate(async () => void (await Promise.all((await caches.keys()).map((n) => caches.delete(n)))));
  expect(await cacheNames(page)).toEqual([]);
  await page.goto(`${site.url}metronomo/`);
  await expect
    .poll(() => page.evaluate(async () => Boolean(await caches.match('/shut-up-and-play/__sup-pre.json'))), { timeout: 15_000 })
    .toBe(true);
  site.goDown();
  await page.goto(`${site.url}afinador/`);
  await expect(button(page, 'Ativar microfone')).toBeVisible();
  await page.goto(`${site.url}escalas/`);
  await expect(h1(page)).toHaveText('Sem internet');
});

test('portal de Wi-Fi que devolve HTML em tudo: nada dele é guardado', async ({ page, site }) => {
  await install(page, site);
  const before = await cacheNames(page);
  site.override = () => ({ status: 200, body: '<h1>Entre no Wi-Fi</h1>' });
  await page.goto(`${site.url}escalas/`);
  await expect(h1(page)).toHaveText('Entre no Wi-Fi');
  await page.evaluate(async () => {
    await (await navigator.serviceWorker.ready).update().catch(() => undefined);
    await fetch('/shut-up-and-play/_astro/Portal.AAAAAAAA.js').catch(() => undefined);
  });
  site.override = () => undefined;
  site.goDown();
  await page.goto(`${site.url}metronomo/`);
  await expect(h1(page)).toHaveText('Metrônomo');
  await page.goto(`${site.url}escalas/`);
  await expect(h1(page)).toHaveText('Sem internet');
  expect((await cacheNames(page)).sort()).toEqual(before.sort());
});

test('endereço sem a barra do fim: o navegador segue o redirecionamento, e sem rede abre a guardada', async ({ page, site }) => {
  await install(page, site);
  await page.goto(`${site.url}metronomo`);
  await expect(page).toHaveURL(`${site.url}metronomo/`);
  site.goDown();
  await page.goto(`${site.url}metronomo`);
  await expect(h1(page)).toHaveText('Metrônomo');
});

test('instalação interrompida: não assume pela metade, e a visita seguinte termina', async ({ page, site }) => {
  needsWorker();
  site.override = (p) => (p === 'samples/violao/D5.mp3' ? { status: 500 } : undefined);
  await page.goto(site.url);
  await page.waitForFunction(async () => {
    const reg = await navigator.serviceWorker.getRegistration();
    return (await caches.keys()).some((n) => n.startsWith('sup-pre-')) && !reg?.installing;
  });
  expect(await page.evaluate(() => navigator.serviceWorker.controller)).toBeNull();
  site.override = () => undefined;
  await install(page, site);
  site.goDown();
  await page.goto(`${site.url}trilha/`);
  await expect(h1(page)).not.toHaveText('Sem internet');
});

test('saída de emergência: limpa os caches do site, se desregistra e deixa o de outro projeto', async ({ page, site, off }) => {
  await page.goto(site.url);
  needsWorker();
  await page.evaluate(async () => {
    await (await caches.open('outro-projeto')).put('/outro/x', new Response('x'));
  });
  await install(page, site);
  expect(await cacheNames(page)).toContain('outro-projeto');
  site.dir = off;
  await page.evaluate(async () => void (await (await navigator.serviceWorker.ready).update()));
  await expect.poll(() => cacheNames(page)).toEqual(['outro-projeto']);
  await page.goto(`${site.url}metronomo/`);
  await expect(h1(page)).toHaveText('Metrônomo');
  expect(await page.evaluate(() => navigator.serviceWorker.controller)).toBeNull();
});

test('aparelho sem espaço: o site segue normal, sem service worker', async ({ page, site }, info) => {
  test.skip(info.project.name !== 'chromium', 'só o Chrome deixa trocar a cota');
  needsWorker();
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Storage.overrideQuotaForOrigin', { origin: new URL(site.url).origin, quotaSize: 500_000 });
  await page.goto(site.url);
  await expect.poll(() => site.requests).toContain('sw.js');
  await page.waitForTimeout(1500);
  expect(await cacheNames(page)).toEqual([]);
  await page.goto(`${site.url}metronomo/`);
  await expect(button(page, 'Tocar')).toBeVisible();
});

test.describe('instalar', () => {
  test('manifesto e ícones', async ({ page, site }) => {
    await page.goto(site.url);
    const href = await page.locator('link[rel="manifest"]').getAttribute('href');
    const res = await page.request.get(new URL(href!, site.url).href);
    expect(res.headers()['content-type']).toContain('application/manifest+json');
    const m = await res.json();
    expect(m).toMatchObject({ lang: 'pt-BR', id: '/shut-up-and-play/', start_url: '/shut-up-and-play/', scope: '/shut-up-and-play/', display: 'standalone' });
    const apple = await page.locator('link[rel="apple-touch-icon"]').getAttribute('href');
    const icons: [string, number][] = [...m.icons.map((i: { src: string; sizes: string }) => [i.src, parseInt(i.sizes)]), [apple!, 180]];
    for (const [src, size] of icons) {
      const real = await page.evaluate(async (u) => {
        const img = new Image();
        img.src = u;
        await img.decode();
        return [img.naturalWidth, img.naturalHeight];
      }, src);
      expect(real, src).toEqual([size, size]);
    }
  });

  test('a cor da barra já vem com o tema salvo e acompanha a troca', async ({ page, site }) => {
    const color = () => page.locator('meta[name="theme-color"]').getAttribute('content');
    await page.addInitScript(() => localStorage.getItem('sup:theme') ?? localStorage.setItem('sup:theme', 'seafoam'));
    await page.goto(`${site.url}metronomo/`, { waitUntil: 'commit' });
    await expect.poll(color).toBe('#EAF4EF');
    await page.goto(site.url);
    await page.getByRole('radio', { name: /Butterscotch/ }).first().click({ force: true });
    await expect.poll(color).toBe('#F6ECD6');
  });

  test('o convite fica nos Ajustes, e só aparece quando o navegador oferece', async ({ page, site }, info) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto(site.url);
    await button(page, 'Ajustes').click();
    const sheet = page.getByRole('dialog', { name: 'Ajustes' });
    const offer = sheet.getByRole('button', { name: 'Instalar no aparelho' });
    const ios = sheet.getByText(/Compartilhar → Adicionar à Tela de Início/);
    await expect(offer).toHaveCount(0);
    if (info.project.name === 'iPhone 15') {
      await expect(ios).toBeVisible();
    } else {
      await expect(ios).toHaveCount(0);
      await page.evaluate(() => window.dispatchEvent(Object.assign(new Event('beforeinstallprompt', { cancelable: true }), { prompt: () => Promise.resolve() })));
      await expect(offer).toBeVisible();
      expect((await offer.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }
    expect(await sheet.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0);
  });

  test('em tela cheia, nada fica embaixo do recorte da câmera nem da barra de baixo', async ({ page, site }, info) => {
    test.skip(info.project.name !== 'Pixel 8', 'só o Chrome simula a área segura');
    const cdp = await page.context().newCDPSession(page);
    const insets = { top: 50, left: 40, right: 40, bottom: 34 };
    await cdp.send('Emulation.setSafeAreaInsetsOverride' as 'Page.enable', { insets } as never);
    for (const route of ['metronomo/', 'offline/']) {
      await page.goto(site.url + route);
      const at = await page.evaluate(() => {
        const box = (s: string) => document.querySelector(s)!.getBoundingClientRect();
        const word = box('.wordmark');
        const title = box('h1');
        const links = [...document.querySelectorAll('.main-nav a')].map((a) => a.getBoundingClientRect());
        return {
          top: word.top, left: Math.min(word.left, title.left, links[0]!.left),
          right: innerWidth - Math.max(title.right, links.at(-1)!.right),
          bottom: innerHeight - Math.max(...links.map((l) => l.bottom)),
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        };
      });
      expect(at.top).toBeGreaterThanOrEqual(insets.top);
      expect(at.left).toBeGreaterThanOrEqual(insets.left);
      expect(at.right).toBeGreaterThanOrEqual(insets.right);
      expect(at.bottom).toBeGreaterThanOrEqual(insets.bottom);
      expect(at.overflow).toBeLessThanOrEqual(0);
    }
  });
});
