import { expect, test, type Page } from '@playwright/test';

const BASE = '/shut-up-and-play/';
const PALM = 'tecnicas/palm-mute/';
const FAILED = 'Não foi possível carregar o áudio';

/** Erros de console e exceções não tratadas da página. */
function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

const exercises = (page: Page) => page.getByRole('region', { name: 'Exercícios' });

/** A tab é client:visible: rola até ela e espera a ilha hidratar (o Astro tira o `ssr`). */
async function hydrateFirstTab(page: Page) {
  const island = page.locator('astro-island[component-export="Tab"]').first();
  await island.scrollIntoViewIfNeeded();
  await expect(island).not.toHaveAttribute('ssr', /.*/);
}

test.describe('página de técnica sem JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('palm mute: título, tab com P.M., texto da tab e música de exemplo', async ({ page }) => {
    await page.goto(PALM);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Palm mute');
    await expect(page.locator('.poster-title .eyebrow')).toHaveText('Técnica · Mão da palheta');

    // a grade é feita de colunas: junta a mesma linha de todas para ler como na tab em texto
    const rows = await exercises(page)
      .getByRole('region', { name: /^Tab: / })
      .first()
      .locator('> div')
      .first()
      .evaluate((grid) => {
        const cols = [...grid.children].map((c) => [...c.children].map((s) => s.textContent ?? ''));
        return cols[0]!.map((_, i) => cols.map((c) => c[i] ?? '').join(''));
      });
    expect(rows[0]).toContain('P.M.');
    expect(rows.some((r) => r.trimStart().startsWith('E|'))).toBe(true);
    await expect(exercises(page).locator('details').first()).toContainText('Ler a tab em texto');
    await expect(exercises(page).getByRole('button', { name: /^Ouvir: / })).toHaveCount(2);

    const example = page.getByRole('region', { name: 'Música de exemplo' });
    await expect(example).toContainText('Master of Puppets');
    await expect(example).toContainText('fora da playlist');
    await expect(example).toContainText('Versão: gravação de estúdio.');
    const yt = example.getByRole('link', { name: 'Buscar no YouTube: Master of Puppets (abre em nova aba)' });
    await expect(yt).toHaveAttribute('href', /^https:\/\/www\.youtube\.com\/results\?search_query=Master%20of%20Puppets%20Metallica$/);
    await expect(example.getByRole('link', { name: /no Spotify/ })).toHaveAttribute(
      'href',
      'https://open.spotify.com/search/Master%20of%20Puppets%20Metallica',
    );
    const source = example.getByRole('link', { name: 'fonte 1: MusicRadar: How to improve your palm muting (abre em nova aba)' });
    await expect(source).toHaveAttribute('target', '_blank');
    await expect(source).toHaveAttribute('rel', 'noopener');

    await expect(page.locator('[data-metronome]')).toHaveAttribute('href', `${BASE}metronomo/?bpm=70&sub=2`);
    // nível 2 está publicado: vira link para a trilha
    await expect(page.getByRole('link', { name: 'Nível 2 da trilha' })).toHaveAttribute('href', `${BASE}trilha/2/`);
  });

  test('a ordem das seções segue a do texto', async ({ page }) => {
    await page.goto(PALM);
    await expect(page.locator('article h2:not(.visually-hidden)')).toHaveText([
      'O que é',
      'Como fazer',
      'Exercícios',
      'Treinar com o metrônomo',
      'Dica',
      'Música de exemplo',
      'Erro comum',
      'Veja também',
    ]);
  });

  test('música de exemplo com página no site, com o nível 4 publicado', async ({ page }) => {
    await page.goto('tecnicas/dedilhado/');
    const example = page.getByRole('region', { name: 'Música de exemplo' });
    await expect(example.getByRole('link', { name: /^Ver Sultans Of Swing no site$/ })).toHaveAttribute(
      'href',
      `${BASE}musicas/dire-straits--sultans-of-swing/`,
    );
    // com songId, a busca usa os links da própria música do site
    await expect(example.getByRole('link', { name: /^Buscar no YouTube: / })).toHaveAttribute(
      'href',
      'https://www.youtube.com/results?search_query=Dire%20Straits%20Sultans%20Of%20Swing',
    );
    await expect(example).not.toContainText('fora da playlist');
    await expect(page.getByRole('link', { name: 'Nível 4 da trilha' })).toHaveAttribute('href', `${BASE}trilha/4/`);
  });

  test('técnica dos níveis novos leva à página do nível', async ({ page }) => {
    await page.goto('tecnicas/batida-funk/');
    await expect(page.getByRole('link', { name: 'Nível 5 da trilha' })).toHaveAttribute('href', `${BASE}trilha/5/`);
    await page.goto('tecnicas/tremolo-picking/');
    await expect(page.getByRole('link', { name: 'Nível 6 da trilha' })).toHaveAttribute('href', `${BASE}trilha/6/`);
  });
});

test.describe('página de técnica', () => {
  test('"Ouvir" não gera erro no console', async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto(PALM);
    await hydrateFirstTab(page);
    const sample = page.waitForResponse(/\/samples\/[a-z-]+\/[A-Za-z0-9]+\.mp3$/);
    await exercises(page).getByRole('button', { name: /^Ouvir: Corda 6 solta/ }).click();
    expect((await sample).status()).toBe(200);
    await page.waitForTimeout(1500);
    await expect(page.getByRole('status').filter({ hasText: FAILED })).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('o CSS da tab vem no build: a grade é monoespaçada', async ({ page }) => {
    await page.goto(PALM);
    await hydrateFirstTab(page);
    const family = await exercises(page)
      .getByRole('region', { name: /^Tab: / })
      .first()
      .locator('> div')
      .first()
      .evaluate((g) => getComputedStyle(g).fontFamily);
    expect(family.toLowerCase()).toMatch(/mono/);
  });

  test('anterior e próximo levam às técnicas vizinhas', async ({ page }) => {
    await page.goto('tecnicas/downpicking/');
    const pager = page.getByRole('navigation', { name: 'Outras técnicas' });
    await expect(pager.getByRole('link', { name: /Palm mute/ })).toHaveAttribute('href', `${BASE}${PALM}`);
    await pager.getByRole('link', { name: /Palhetada alternada/ }).click();
    await expect(page).toHaveURL(new RegExp(`${BASE}tecnicas/palhetada-alternada/$`));
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Palhetada alternada');
  });

  test('o item "Ferramentas" da navegação principal fica marcado', async ({ page }) => {
    for (const route of ['tecnicas/', PALM]) {
      await page.goto(route);
      await expect(page.getByRole('navigation', { name: 'Principal' }).locator('[aria-current="page"]')).toHaveText(
        /Ferramentas/,
      );
    }
  });

  test('todos os links internos usam o base path', async ({ page }) => {
    for (const route of ['tecnicas/', PALM, 'tecnicas/dedilhado/', 'tecnicas/slide-bottleneck/']) {
      await page.goto(route);
      const hrefs = await page.locator('a[href]').evaluateAll((as) => as.map((a) => a.getAttribute('href') ?? ''));
      const internal = hrefs.filter((h) => !/^https?:\/\//.test(h) && !h.startsWith('#'));
      expect(internal.length).toBeGreaterThan(0);
      for (const h of internal) expect(h, `"${h}" fora do base em ${route}`).toMatch(new RegExp(`^${BASE}`));
    }
  });

  test('o conceito palm mute leva à página da técnica', async ({ page }) => {
    await page.goto('conceitos/palm-mute/');
    const tool = page.getByRole('link', { name: 'Abrir a técnica' });
    await expect(tool).toHaveAttribute('href', `${BASE}${PALM}`);
    await tool.click();
    await expect(page).toHaveURL(new RegExp(`${BASE}${PALM}$`));
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Palm mute');
  });
});

test.describe('índice /tecnicas/', () => {
  test('12 links, nas duas mãos, todos respondem 200', async ({ page, request }) => {
    await page.goto('tecnicas/');
    await expect(page.getByRole('heading', { level: 2 })).toHaveText(['Mão da palheta', 'Mão do braço']);
    await expect(page.locator('[data-hand="direita"] li')).toHaveCount(7);
    await expect(page.locator('[data-hand="esquerda"] li')).toHaveCount(5);
    const hrefs = await page
      .locator('[data-technique] a[href]')
      .evaluateAll((as) => as.map((a) => a.getAttribute('href') ?? ''));
    expect(new Set(hrefs).size).toBe(12);
    for (const h of hrefs) {
      expect(h).toMatch(new RegExp(`^${BASE}tecnicas/[a-z-]+/$`));
      expect((await request.get(h)).status(), h).toBe(200);
    }
    await expect(page.locator('[data-technique="palm-mute"]')).toContainText('Nível 2');
  });
});

test.describe('técnicas a 320 px', () => {
  test.use({ viewport: { width: 320, height: 640 } });

  for (const route of ['tecnicas/', PALM, 'tecnicas/batida-funk/', 'tecnicas/slide-bottleneck/']) {
    test(`/${route}: sem rolagem horizontal da página`, async ({ page }) => {
      await page.goto(route);
      await page.evaluate(() => document.fonts.ready);
      const m = await page.evaluate(() => ({
        vw: document.documentElement.clientWidth,
        pageWidth: document.documentElement.scrollWidth,
      }));
      expect(m.pageWidth).toBeLessThanOrEqual(m.vw);
    });
  }

  test('a tab longa rola dentro do próprio contêiner', async ({ page }) => {
    await page.goto(PALM);
    await page.evaluate(() => document.fonts.ready);
    const scroll = exercises(page).getByRole('region', { name: /^Tab: / }).first();
    await expect(scroll).toHaveAttribute('tabindex', '0');
    const m = await scroll.evaluate((el) => ({ sw: el.scrollWidth, cw: el.clientWidth, ox: getComputedStyle(el).overflowX }));
    expect(m.ox).toBe('auto');
    expect(m.sw).toBeGreaterThan(m.cw);
  });
});
