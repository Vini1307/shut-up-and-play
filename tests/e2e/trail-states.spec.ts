import { expect, test, type Page } from '@playwright/test';

// O que cada pessoa vê conforme o progresso salvo. Ids escritos à mão: são os que já estão nos navegadores.
const BASE = '/shut-up-and-play/';
const DAYS = ['2026-11-01', '2026-11-02'];

interface Saved {
  criteria: Record<string, string[]>;
  quizzes: Record<string, number[]>;
  lastVisited?: { path: string; title: string; at: string };
}

/** Níveis 0 a `last` cumpridos; a última página aberta é a do último deles. */
function upTo(last: number): Saved {
  const saved: Saved = { criteria: {}, quizzes: {} };
  for (let n = 0; n <= last; n++) {
    saved.criteria[`n${n}-acordes-ritmo`] = DAYS;
    saved.criteria[`n${n}-riffs-solo`] = DAYS;
    saved.quizzes[`n${n}-teoria`] = [0.9, 1];
    saved.quizzes[`n${n}-ouvido`] = [0.9, 1];
  }
  saved.lastVisited = { path: `/trilha/${last}/`, title: `Nível ${last}`, at: '2026-11-02T12:00:00.000Z' };
  return saved;
}

/** Meio do nível 3: os acordes e a teoria já foram. */
const HALF: Saved = {
  ...upTo(2),
  criteria: { ...upTo(2).criteria, 'n3-acordes-ritmo': DAYS, 'n3-riffs-solo': ['2026-11-02'] },
  quizzes: { ...upTo(2).quizzes, 'n3-teoria': [0.8, 0.8] },
  lastVisited: { path: '/trilha/3/', title: 'Nível 3: Pentatônica, blues e primeiro solo', at: '2026-11-02T12:00:00.000Z' },
};

const save = (page: Page, progress: Saved) =>
  page.addInitScript((p) => {
    if (!localStorage.getItem('sup:progress:v1')) localStorage.setItem('sup:progress:v1', p);
  }, JSON.stringify(progress));
const stored = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('sup:progress:v1') ?? 'null'));
const card = (page: Page, name: string) => page.getByRole('region', { name, exact: true });
const overflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

const doneLinks = async (page: Page, name: string) => {
  const done = card(page, name);
  await expect(done).toContainText('Parabéns! Você concluiu os 8 níveis da trilha.');
  await expect(done.getByRole('link', { name: 'Treino de hoje' })).toHaveAttribute('href', `${BASE}treino/`);
  await expect(done.getByRole('link', { name: 'Músicas' })).toHaveAttribute('href', `${BASE}musicas/`);
};

test('home: vazio, meio do 3 e 0–4 concluídos seguem no nível certo, e nada do salvo muda', async ({ page }) => {
  const cases: [Saved, number, string, string][] = [
    [{ criteria: {}, quizzes: {} }, 0, '0 de 4', 'Comece pela trilha'],
    [HALF, 3, '2 de 4', 'Nível 3: Pentatônica, blues e primeiro solo'],
    [upTo(4), 5, '0 de 4', 'Nível 5: Tétrades e cor'],
  ];
  await page.goto('./');
  for (const [progress, level, count, cont] of cases) {
    await page.evaluate((p) => localStorage.setItem('sup:progress:v1', p), JSON.stringify(progress));
    await page.reload();
    const next = card(page, 'Próximo passo da trilha');
    await expect(next).toContainText(count);
    await expect(next.getByRole('link', { name: `Abrir o nível ${level}` })).toHaveAttribute('href', `${BASE}trilha/${level}/`);
    await expect(card(page, 'Continuar de onde parei').getByRole('link', { name: cont })).toHaveAttribute(
      'href',
      `${BASE}trilha/${level}/`,
    );
    await expect(page.getByText(/em breve/i)).toHaveCount(0);
    expect(await stored(page)).toEqual(progress);
  }
});

test('tudo concluído: parabéns na home, na trilha e no nível 7, e o progresso fica como estava', async ({ page }) => {
  const all = upTo(7);
  await save(page, all);
  await page.goto('./');
  await doneLinks(page, 'Trilha completa');
  expect(await stored(page)).toEqual(all);

  await page.goto('trilha/');
  await doneLinks(page, 'Trilha completa');
  await expect(page.getByText('4 de 4 critérios cumpridos')).toHaveCount(8);

  await page.goto('trilha/7/');
  await doneLinks(page, 'Trilha completa');
  const { lastVisited: _last, ...rest } = await stored(page);
  expect(rest).toEqual({ criteria: all.criteria, quizzes: all.quizzes });
});

test('tudo concluído: "Salvar ou restaurar" ainda chega com a seção à vista', async ({ page }) => {
  await save(page, upTo(7));
  await page.goto('trilha/#progresso');
  await expect(card(page, 'Trilha completa')).toHaveCount(1);
  await expect(page.getByRole('heading', { name: 'Seu progresso' })).toBeInViewport();
});

test('cumprir o último critério em /trilha/7/ mostra os parabéns na hora', async ({ page }) => {
  const almost = upTo(7);
  almost.criteria['n7-riffs-solo'] = ['2026-11-01'];
  await save(page, almost);
  await page.goto('trilha/7/');
  await expect(page.getByText('3 de 4 critérios cumpridos')).toBeVisible();
  await expect(card(page, 'Trilha completa')).toHaveCount(0);
  await page.locator('[data-criterion="n7-riffs-solo"]').getByRole('button', { name: 'Consegui hoje' }).click();
  await expect(card(page, 'Trilha completa')).toBeVisible();
});

test('/trilha/7/: volta ao 6 e a todos os níveis, sem próximo', async ({ page }) => {
  await page.goto('trilha/7/');
  const nav = page.getByRole('navigation', { name: 'Níveis da trilha' });
  await expect(nav.getByRole('link')).toHaveText(['← Nível anterior', 'Todos os níveis']);
  await expect(nav.getByRole('link').first()).toHaveAttribute('href', `${BASE}trilha/6/`);
  await expect(page.getByText(/em breve/i)).toHaveCount(0);
  await page.goto('trilha/4/');
  await expect(page.getByRole('link', { name: 'Próximo nível →' })).toHaveAttribute('href', `${BASE}trilha/5/`);
});

for (const level of [5, 6, 7]) {
  test(`treino no nível ${level}: os blocos de 60 min abrem com exercício, música e quiz do nível`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await save(page, upTo(level - 1));
    await page.goto('treino/');
    await page.getByRole('button', { name: '60 min' }).click();
    const plan = page.getByRole('list', { name: 'Blocos do treino' }).getByRole('listitem');
    await expect(plan).toHaveCount(6);
    await expect(plan).toContainText(['10 min', '10 min', '10 min', '15 min', '10 min', '5 min']);
    expect(await overflow(page)).toBeLessThanOrEqual(0);
    await page.getByRole('button', { name: 'Começar o treino' }).click();
    await expect(page.getByRole('button', { name: 'Pausar' })).toBeVisible();
    const { session } = await page.evaluate(() => JSON.parse(localStorage.getItem('sup:training:v1')!));
    expect(session.blocks.map((b: { level: number }) => b.level)).toEqual(Array(6).fill(level));
    for (let i = 1; i <= 6; i++) {
      await expect(page.getByText(new RegExp(`^Bloco ${i} de 6:`)).first()).toBeVisible();
      expect(await overflow(page), `bloco ${i}`).toBeLessThanOrEqual(0);
      if (i < 6) await page.getByRole('button', { name: 'Próximo bloco', exact: true }).click();
    }
    await expect(page.getByRole('heading', { name: `Acordes & Ritmo, nível ${level}` })).toBeVisible();
  });
}

test('tudo concluído: o treino continua no nível 7', async ({ page }) => {
  await save(page, upTo(7));
  await page.goto('treino/');
  await page.getByRole('button', { name: 'Começar o treino' }).click();
  await expect(page.getByRole('button', { name: 'Pausar' })).toBeVisible();
  const { session } = await page.evaluate(() => JSON.parse(localStorage.getItem('sup:training:v1')!));
  expect(session.blocks.map((b: { level: number }) => b.level)).toEqual(Array(5).fill(7));
});

test('arquivo salvo quando a trilha ia até o 4: restaura, e a trilha segue no 5', async ({ page }) => {
  const progress = upTo(4);
  await page.goto('trilha/#progresso');
  const section = page.locator('#progresso');
  await expect(section.locator('astro-island:not([ssr])')).toHaveCount(1);
  await section.locator('input[type="file"]').setInputFiles({
    name: 'shut-up-and-play-2026-11-02.json',
    mimeType: 'application/json',
    buffer: Buffer.from(
      JSON.stringify({
        app: 'shut-up-and-play',
        version: 1,
        exportedAt: '2026-11-02T12:00:00.000Z',
        theme: 'seafoam',
        settings: {},
        progress,
        training: { history: [{ date: '2026-11-02', minutes: 15, blocks: ['acordes'] }], bpm: {} },
      }),
    ),
  });
  await section.getByRole('button', { name: 'Substituir pelo arquivo' }).click();
  await expect(section.getByRole('status')).toContainText('Progresso restaurado');
  expect(await stored(page)).toEqual(progress);
  await expect(page.locator('[data-level-card="4"]')).toContainText('4 de 4');
  await expect(page.locator('[data-level-card="5"]')).toContainText('0 de 4');
  await page.goto('./');
  await expect(card(page, 'Próximo passo da trilha')).toContainText('Nível 5: Tétrades e cor');
});

test('a 320 px, a lista dos 8 níveis cabe e cada link tem 44 px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('trilha/');
  const links = page.locator('[data-level-card] a');
  await expect(links).toHaveCount(8);
  await expect(page.getByRole('progressbar').first()).toBeVisible();
  for (const a of await links.all()) expect((await a.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  expect(await overflow(page)).toBeLessThanOrEqual(0);
});

test('a 320 px, os 8 cartões de nível ocupam no máximo duas telas', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('trilha/');
  await expect(page.getByRole('progressbar')).toHaveCount(8);
  expect((await page.locator('ol.cards').boundingBox())!.height).toBeLessThanOrEqual(2 * 640);
});
