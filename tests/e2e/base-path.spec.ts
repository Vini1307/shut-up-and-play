import { expect, test, type Page } from '@playwright/test';

const BASE = '/shut-up-and-play/';

/** Atributos internos (a[href], link[href], script[src]) da página, como estão no HTML. */
async function internalRefs(page: Page): Promise<string[]> {
  const refs = await page.evaluate(() =>
    [
      ...[...document.querySelectorAll('a[href], link[href]')].map((e) => e.getAttribute('href')),
      ...[...document.querySelectorAll('script[src]')].map((e) => e.getAttribute('src')),
    ].filter((v): v is string => v !== null),
  );
  // externos (http/https de outro domínio, mailto) e âncoras na própria página ficam de fora
  return refs.filter((r) => !/^(https?:)?\/\//.test(r) && !/^(mailto|tel):/.test(r) && !r.startsWith('#'));
}

for (const visit of ['primeira visita', 'visita seguinte'] as const) {
  test(`home (${visit}): todo link e asset interno começa com o base`, async ({ page, request }) => {
    if (visit === 'visita seguinte') {
      await page.addInitScript(() => localStorage.setItem('sup:theme', 'sg-cherry'));
    }
    await page.goto('./');
    // espera a ilha montar: os links dela também contam
    await expect(page.getByRole('link', { name: /Comece aqui|Ver todos os acordes/ })).toBeVisible();

    const refs = await internalRefs(page);
    expect(refs.length).toBeGreaterThan(0);
    for (const r of refs) expect(r, `"${r}" fora do base`).toMatch(new RegExp(`^${BASE}`));

    // a ilha carrega o componente e o renderer de dentro do base
    const islands = await page.locator('astro-island').evaluateAll((els) =>
      els.map((e) => [e.getAttribute('component-url'), e.getAttribute('renderer-url')]),
    );
    expect(islands.length).toBeGreaterThan(0);
    for (const [component, renderer] of islands) {
      expect(component, 'component-url').toMatch(new RegExp(`^${BASE}`));
      expect(renderer, 'renderer-url').toMatch(new RegExp(`^${BASE}`));
    }

    // nenhum link interno dá 404
    const pages = [...new Set(await page.locator('a[href^="/"]').evaluateAll((as) => as.map((a) => a.getAttribute('href') ?? '')))];
    for (const p of pages) {
      const res = await request.get(p);
      expect(res.status(), p).toBe(200);
    }
  });
}

test('/shut-up-and-play/creditos/ responde 200', async ({ page }) => {
  const res = await page.goto(`${BASE}creditos/`);
  expect(res?.status()).toBe(200);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Créditos');
  for (const name of ['MIT', 'CC BY-SA 4.0', 'OFL', 'tonal', 'Tone.js']) {
    await expect(page.getByText(name).first()).toBeVisible();
  }
});

test('links de acorde do índice: amostra com prefixo e sem 404', async ({ page, request }) => {
  await page.goto('acordes/');
  const hrefs = [
    ...new Set(
      await page
        .locator('[data-chord-grid] a[href]')
        .evaluateAll((as) => as.map((a) => a.getAttribute('href') ?? '')),
    ),
  ];
  expect(hrefs).toHaveLength(204);
  const must = ['si-bemol/7m', 'fa-sustenido/m7b5', 'mi-bemol/5', 'mi/7-sustenido-9'].map((p) => `${BASE}acordes/${p}/`);
  for (const m of must) expect(hrefs).toContain(m);
  // os obrigatórios + o resto espalhado pela grade (passo fixo: amostra estável)
  const sample = [...must, ...hrefs.filter((h) => !must.includes(h)).filter((_, i) => i % 22 === 0)].slice(0, 10);
  expect(sample).toHaveLength(10);
  for (const p of sample) {
    expect(p).toMatch(new RegExp(`^${BASE}acordes/`));
    const res = await request.get(p);
    expect(res.status(), p).toBe(200);
  }
});

test('afinações: as 15 páginas canônicas e as 3 de alias respondem 200', async ({ request }) => {
  const ids = [
    'padrao',
    'meio-tom-abaixo',
    'd-padrao',
    'do-padrao',
    'si-padrao',
    'drop-d',
    'drop-c-sustenido',
    'drop-c',
    'drop-b',
    'drop-a',
    'open-g',
    'open-d',
    'open-e',
    '7-cordas-padrao',
    '7-cordas-la',
  ];
  const aliases = ['mi-bemol', 'um-tom-abaixo', 'drop-d-bemol'];
  for (const id of [...ids, ...aliases]) {
    const p = `${BASE}afinacoes/${id}/`;
    const res = await request.get(p);
    expect(res.status(), p).toBe(200);
  }
});

test('sitemap: tem as afinações canônicas e não tem as de alias (noindex)', async ({ request }) => {
  const res = await request.get(`${BASE}sitemap-0.xml`);
  expect(res.status()).toBe(200);
  const xml = await res.text();
  expect(xml).toContain(`${BASE}afinacoes/drop-c-sustenido/</loc>`);
  expect(xml).toContain(`${BASE}afinacoes/</loc>`);
  expect(xml).toContain(`${BASE}gerador-de-riff/</loc>`);
  for (const a of ['mi-bemol', 'um-tom-abaixo', 'drop-d-bemol']) {
    expect(xml, a).not.toContain(`/afinacoes/${a}/`);
  }
});

test('afinador e metrônomo: respondem 200 e todo link interno começa com o base', async ({ page }) => {
  for (const route of ['afinador/', 'metronomo/']) {
    const res = await page.goto(`${BASE}${route}`);
    expect(res?.status(), route).toBe(200);
    const refs = await internalRefs(page);
    expect(refs.length).toBeGreaterThan(0);
    for (const r of refs) expect(r, `"${r}" fora do base em ${route}`).toMatch(new RegExp(`^${BASE}`));
  }
});

test('campo harmônico e transpositor: respondem 200, links com o base e "Abrir no montador" no montador', async ({ page }) => {
  for (const route of ['campo-harmonico/', 'transpositor/']) {
    const res = await page.goto(`${BASE}${route}`);
    expect(res?.status(), route).toBe(200);
    const refs = await internalRefs(page);
    expect(refs.length).toBeGreaterThan(0);
    for (const r of refs) expect(r, `"${r}" fora do base em ${route}`).toMatch(new RegExp(`^${BASE}`));
  }
  await page.goto(`${BASE}campo-harmonico/`);
  const links = page.getByRole('link', { name: /Abrir no montador/ });
  expect(await links.count()).toBeGreaterThan(0);
  const hrefs = await links.evaluateAll((as) => as.map((a) => a.getAttribute('href') ?? ''));
  for (const h of hrefs) expect(h).toMatch(new RegExp(`^${BASE}campo-harmonico/\\?`));
});

test('músicas e artistas: respondem 200, links com o base e as listas de música linkam para /musicas/', async ({ page }) => {
  for (const route of ['musicas/', 'musicas/lisa--gurenge/', 'artistas/lisa/']) {
    const res = await page.goto(`${BASE}${route}`);
    expect(res?.status(), route).toBe(200);
    const refs = await internalRefs(page);
    expect(refs.length).toBeGreaterThan(0);
    for (const r of refs) expect(r, `"${r}" fora do base em ${route}`).toMatch(new RegExp(`^${BASE}`));
  }
  for (const route of ['afinacoes/padrao/', 'acordes/mi/menor/']) {
    await page.goto(`${BASE}${route}`);
    const hrefs = await page
      .locator('a[href*="musicas/"]')
      .evaluateAll((as) => as.map((a) => a.getAttribute('href') ?? ''));
    expect(hrefs.length, route).toBeGreaterThan(0);
    for (const h of hrefs) expect(h, route).toMatch(new RegExp(`^${BASE}musicas/`));
  }
});

test('trilha e conceitos: respondem 200 e todo link interno começa com o base', async ({ page }) => {
  for (const route of ['trilha/', 'trilha/0/', 'trilha/1/', 'trilha/2/', 'conceitos/power-chord/']) {
    const res = await page.goto(`${BASE}${route}`);
    expect(res?.status(), route).toBe(200);
    const refs = await internalRefs(page);
    expect(refs.length).toBeGreaterThan(0);
    for (const r of refs) expect(r, `"${r}" fora do base em ${route}`).toMatch(new RegExp(`^${BASE}`));
  }
});

test('escalas: o índice e as páginas respondem 200, links com o base e sem 404', async ({ page, request }) => {
  for (const route of ['escalas/', 'escalas/la/pentatonica-menor/', 'escalas/mi-bemol/blues/', 'escalas/mi/frigio-dominante/']) {
    const res = await page.goto(`${BASE}${route}`);
    expect(res?.status(), route).toBe(200);
    // espera a ilha hidratar: os links dela (e dos chips de acorde) também contam
    await expect(page.locator('astro-island[component-export="ScaleExplorer"]:not([ssr])')).toBeAttached();
    const refs = await internalRefs(page);
    expect(refs.length).toBeGreaterThan(0);
    for (const r of refs) expect(r, `"${r}" fora do base em ${route}`).toMatch(new RegExp(`^${BASE}`));
  }
  // as 204 páginas da grade do índice existem
  await page.goto(`${BASE}escalas/`);
  const hrefs = [
    ...new Set(await page.locator('[data-scale-grid] a[href]').evaluateAll((as) => as.map((a) => a.getAttribute('href') ?? ''))),
  ];
  expect(hrefs).toHaveLength(204);
  for (const p of hrefs) {
    const res = await request.get(p);
    expect(res.status(), p).toBe(200);
  }
});

test('intervalos: o índice e as páginas respondem 200, links com o base e sem 404', async ({ page, request }) => {
  for (const route of ['intervalos/', 'intervalos/quinta-justa/', 'intervalos/quarta-justa/']) {
    const res = await page.goto(`${BASE}${route}`);
    expect(res?.status(), route).toBe(200);
    // espera a ilha (client:only) montar: o que ela renderiza também conta
    await expect(page.getByRole('button', { name: 'Subindo' })).toBeVisible();
    const refs = await internalRefs(page);
    expect(refs.length).toBeGreaterThan(0);
    for (const r of refs) expect(r, `"${r}" fora do base em ${route}`).toMatch(new RegExp(`^${BASE}`));
  }
  // as 12 páginas da tabela do índice existem
  await page.goto(`${BASE}intervalos/`);
  const hrefs = [
    ...new Set(
      await page.locator('[data-interval-table] a[href]').evaluateAll((as) => as.map((a) => a.getAttribute('href') ?? '')),
    ),
  ];
  expect(hrefs).toHaveLength(12);
  for (const p of hrefs) {
    const res = await request.get(p);
    expect(res.status(), p).toBe(200);
  }
});

test('técnicas: o índice e as páginas respondem 200, links com o base e sem 404', async ({ page, request }) => {
  for (const route of ['tecnicas/', 'tecnicas/palm-mute/', 'tecnicas/slide/']) {
    const res = await page.goto(`${BASE}${route}`);
    expect(res?.status(), route).toBe(200);
    const refs = await internalRefs(page);
    expect(refs.length).toBeGreaterThan(0);
    for (const r of refs) expect(r, `"${r}" fora do base em ${route}`).toMatch(new RegExp(`^${BASE}`));
    // as ilhas das tabs carregam o componente e o renderer de dentro do base
    const islands = await page
      .locator('astro-island')
      .evaluateAll((els) => els.flatMap((e) => [e.getAttribute('component-url'), e.getAttribute('renderer-url')]));
    for (const u of islands.filter((v): v is string => v !== null)) expect(u).toMatch(new RegExp(`^${BASE}`));
  }
  // as 12 páginas do índice existem
  await page.goto(`${BASE}tecnicas/`);
  const hrefs = [
    ...new Set(
      await page.locator('[data-technique] a[href]').evaluateAll((as) => as.map((a) => a.getAttribute('href') ?? '')),
    ),
  ];
  expect(hrefs).toHaveLength(12);
  for (const p of hrefs) {
    const res = await request.get(p);
    expect(res.status(), p).toBe(200);
  }
});

test('blues: /blues/ responde 200, links e ilhas com o base', async ({ page }) => {
  const res = await page.goto(`${BASE}blues/`);
  expect(res?.status()).toBe(200);
  const refs = await internalRefs(page);
  expect(refs.length).toBeGreaterThan(0);
  for (const r of refs) expect(r, `"${r}" fora do base em blues/`).toMatch(new RegExp(`^${BASE}`));
  const islands = await page
    .locator('astro-island')
    .evaluateAll((els) => els.flatMap((e) => [e.getAttribute('component-url'), e.getAttribute('renderer-url')]));
  expect(islands.length).toBeGreaterThan(0);
  for (const u of islands.filter((v): v is string => v !== null)) expect(u).toMatch(new RegExp(`^${BASE}`));
});

test('treino, diário, ciclo, riff, ouvido e treinador de notas: respondem 200, links e ilhas com o base e sem 404', async ({ page, request }) => {
  for (const [route, island] of [
    ['treino/', 'TrainingTool'],
    ['diario/', 'Diary'],
    ['ciclo-das-quintas/', 'CircleTool'],
    ['gerador-de-riff/', 'RiffTool'],
    ['ouvido/', 'EarTrainer'],
    ['treinador-de-notas/', 'NoteTrainer'],
  ] as const) {
    const res = await page.goto(`${BASE}${route}`);
    expect(res?.status(), route).toBe(200);
    await expect(page.locator(`astro-island[component-export="${island}"]:not([ssr])`)).toBeAttached();
    const refs = await internalRefs(page);
    expect(refs.length).toBeGreaterThan(0);
    for (const r of refs) expect(r, `"${r}" fora do base em ${route}`).toMatch(new RegExp(`^${BASE}`));
    const islands = await page
      .locator('astro-island')
      .evaluateAll((els) => els.flatMap((e) => [e.getAttribute('component-url'), e.getAttribute('renderer-url')]));
    for (const u of islands.filter((v): v is string => v !== null)) expect(u).toMatch(new RegExp(`^${BASE}`));
    const hrefs = await page.locator('a[href^="/"]').evaluateAll((as) => as.map((a) => a.getAttribute('href') ?? ''));
    for (const h of new Set(hrefs)) expect((await request.get(h)).status(), h).toBe(200);
  }
});
