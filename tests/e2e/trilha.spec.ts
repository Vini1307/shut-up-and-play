import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

const BASE = '/shut-up-and-play/';

/** Rola até a trilha, espera a ilha (`client:only`) montar e devolve o bloco dela. */
async function track(page: Page, name: string, ready = 'Consegui hoje') {
  const section = page.locator('section.track', { has: page.getByRole('heading', { level: 2, name, exact: true }) });
  await section.scrollIntoViewIfNeeded();
  await expect(section.getByRole('button', { name: ready })).toBeVisible();
  return section;
}

test.describe('trilha', () => {
  test('visão geral: 8 níveis, sem "Em breve", e clique no nível 0 abre as 4 trilhas', async ({ page }) => {
    await page.goto('trilha/');
    await expect(page.locator('[data-level-card]')).toHaveCount(8);
    await expect(page.locator('[data-level-soon]')).toHaveCount(0);
    await expect(page.getByText(/em breve/i)).toHaveCount(0);
    await page.locator('[data-level-card="0"] a').click();
    await expect(page).toHaveURL(new RegExp(`${BASE}trilha/0/$`));
    for (const name of ['Acordes & Ritmo', 'Riffs & Solo', 'Teoria', 'Ouvido']) {
      await expect(page.getByRole('heading', { level: 2, name, exact: true })).toBeVisible();
    }
  });

  test('"Consegui hoje" mostra 1 de 2 e o estado sobrevive ao reload', async ({ page }) => {
    await page.goto('trilha/0/');
    const section = await track(page, 'Acordes & Ritmo');
    const btn = section.getByRole('button', { name: 'Consegui hoje' });
    await expect(btn).toHaveAttribute('aria-pressed', 'false');
    await btn.click();
    await expect(btn).toHaveAttribute('aria-pressed', 'true');
    await expect(section.getByText('Dias cumpridos: 1 de 2')).toBeVisible();

    await page.reload();
    const again = await track(page, 'Acordes & Ritmo');
    await expect(again.getByRole('button', { name: 'Consegui hoje' })).toHaveAttribute('aria-pressed', 'true');
    await expect(again.getByText('Dias cumpridos: 1 de 2')).toBeVisible();
  });

  test('quiz n0-teoria: 10 perguntas terminam em "Você acertou" e o estado das rodadas persiste', async ({ page }, info) => {
    test.skip(info.project.name !== 'chromium', 'quiz longo: só no Chrome (lento no mobile emulado)');
    await page.goto('trilha/0/');
    const section = await track(page, 'Teoria', 'Começar rodada');
    await expect(section.getByText(/Rodadas seguidas com ≥ 90%: 0 de 2/)).toBeVisible();
    await section.getByRole('button', { name: 'Começar rodada' }).click();
    for (let i = 1; i <= 10; i++) {
      await expect(section.getByText(`Pergunta ${i} de 10`)).toBeVisible();
      await section.locator('ul li button').first().click();
      await section.getByRole('button', { name: i < 10 ? 'Próxima' : 'Ver resultado' }).click();
    }
    await expect(section.getByText(/Você acertou \d+ de 10/)).toBeVisible();

    // a nota da rodada foi gravada (uma rodada, nota entre 0 e 1)
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('sup:progress:v1') ?? '{}'));
    expect(stored.quizzes['n0-teoria']).toHaveLength(1);
    expect(stored.quizzes['n0-teoria'][0]).toBeGreaterThanOrEqual(0);
    expect(stored.quizzes['n0-teoria'][0]).toBeLessThanOrEqual(1);

    await page.reload();
    const again = await track(page, 'Teoria', 'Começar rodada');
    await expect(again.getByText(/Rodadas seguidas com ≥ 90%: \d de 2/)).toBeVisible();
  });

  test('duas rodadas aprovadas salvas: o critério n0-teoria aparece como cumprido', async ({ page }) => {
    await page.addInitScript(() => {
      if (!localStorage.getItem('sup:progress:v1')) {
        localStorage.setItem('sup:progress:v1', JSON.stringify({ criteria: {}, quizzes: { 'n0-teoria': [1, 0.9] } }));
      }
    });
    await page.goto('trilha/0/');
    const section = await track(page, 'Teoria', 'Começar rodada');
    await expect(section.getByText('Cumprido ✓')).toBeVisible();
    await expect(section.getByText(/Rodadas seguidas/)).toHaveCount(0);
  });

  test('progresso salvo não causa erro de hidratação nem outro erro em /trilha/0/', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    await page.addInitScript(() => {
      const today = new Date().toISOString();
      localStorage.setItem(
        'sup:progress:v1',
        JSON.stringify({ criteria: { 'n0-acordes-ritmo': [today] }, quizzes: { 'n0-teoria': [1, 0.9] } }),
      );
    });
    await page.goto('trilha/0/');
    await expect(page.getByText('1 de 4 critérios cumpridos')).toBeVisible();
    const chords = await track(page, 'Acordes & Ritmo');
    await expect(chords.getByText('Dias cumpridos: 1 de 2')).toBeVisible();
    await track(page, 'Teoria', 'Começar rodada');
    await page.goto('trilha/');
    await expect(page.locator('[data-level-card="0"]').getByText('1 de 4 critérios cumpridos')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('conceito: "Abrir na ferramenta" usa a barra final antes da query', async ({ page }) => {
    await page.goto('conceitos/exercicio-cromatico/');
    const tool = page.getByRole('link', { name: 'Abrir na ferramenta' });
    await expect(tool).toHaveAttribute('href', '/shut-up-and-play/metronomo/?bpm=60');
    const res = await page.request.get((await tool.getAttribute('href')) ?? '');
    expect(res.status()).toBe(200);
  });

  test('a página da música linka o nível dela em /trilha/<n>/', async ({ page }) => {
    await page.goto('musicas/nirvana--smells-like-teen-spirit/');
    const link = page.locator(`a[href="${BASE}trilha/2/"]`).first();
    await expect(link).toBeVisible();
    await link.click();
    await expect(page).toHaveURL(new RegExp(`${BASE}trilha/2/$`));
  });

  test('conceito linkado abre com as 4 seções', async ({ page }) => {
    await page.goto('trilha/0/');
    const link = page.locator('[data-concept="partes-da-guitarra"] a').first();
    await link.click();
    await expect(page).toHaveURL(new RegExp(`${BASE}conceitos/partes-da-guitarra/$`));
    for (const h of ['O que é', 'Como fazer', 'Dica', 'Erro comum']) {
      await expect(page.getByRole('heading', { name: h, exact: true })).toBeVisible();
    }
  });

  test('a música do nível 1 abre /musicas/<id>/', async ({ page }) => {
    await page.goto('trilha/1/');
    const first = page.locator('[data-song] a.song-title').first();
    const id = await first.locator('xpath=ancestor::li').getAttribute('data-song');
    expect(id).toBeTruthy();
    await first.click();
    await expect(page).toHaveURL(new RegExp(`${BASE}musicas/${id}/$`));
  });

  test('/trilha/3/: 4 trilhas, ferramentas dos critérios e blues para estudar', async ({ page }) => {
    await page.goto('trilha/3/');
    for (const name of ['Acordes & Ritmo', 'Riffs & Solo', 'Teoria', 'Ouvido']) {
      await expect(page.getByRole('heading', { level: 2, name, exact: true })).toBeVisible();
    }
    const chords = await track(page, 'Acordes & Ritmo');
    await expect(chords.getByRole('link', { name: /metrônomo/i })).toHaveAttribute(
      'href',
      `${BASE}metronomo/?bpm=70&sub=2&swing=67`,
    );
    await expect(chords.getByRole('link', { name: /12 compassos em Lá/ })).toHaveAttribute(
      'href',
      `${BASE}blues/?tom=la&quick=1`,
    );
    const solo = await track(page, 'Riffs & Solo');
    await expect(solo.getByRole('link', { name: /metrônomo/i })).toHaveAttribute('href', `${BASE}metronomo/?bpm=80&sub=2`);
    await expect(solo.getByRole('link', { name: /afinador/i })).toHaveAttribute('href', `${BASE}afinador/`);

    // Pride and Joy sai em "Músicas deste nível"; as de blues, no bloco próprio
    await expect(page.locator('[data-song="stevie-ray-vaughan--pride-and-joy"]')).toHaveCount(1);
    const blues = page.locator('[data-blues-level] [data-blues-song]');
    await expect(blues).toHaveCount(5);
    await expect(blues.locator('a').first()).toHaveAttribute('href', /\/blues\/#musica-/);

    await solo.getByRole('link', { name: /base/i }).click();
    await expect(page).toHaveURL(/\/campo-harmonico\/\?tom=la&modo=maior&p=I7-IV7-I7-I7-IV7-IV7-I7-I7-V7-IV7-I7-V7&bpm=80$/);
    await expect(page.getByRole('list', { name: 'Compassos' }).getByRole('listitem')).toHaveCount(12);
  });

  test('/trilha/4/: 4 trilhas, ferramentas dos critérios e cada música uma vez só', async ({ page }) => {
    await page.goto('trilha/4/');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Pestana e campo harmônico');
    const chords = await track(page, 'Acordes & Ritmo');
    await expect(chords.getByRole('link', { name: /metrônomo/i })).toHaveAttribute('href', `${BASE}metronomo/?bpm=70`);
    const solo = await track(page, 'Riffs & Solo');
    await expect(solo.getByRole('link', { name: /metrônomo/i })).toHaveAttribute('href', `${BASE}metronomo/?bpm=80&sub=2`);
    await expect(solo.getByRole('link', { name: /escala maior de Sol/i })).toHaveAttribute('href', `${BASE}escalas/sol/maior/`);
    await track(page, 'Teoria', 'Começar rodada');
    await track(page, 'Ouvido', 'Começar rodada');

    const songs = await page.locator('[data-song]').evaluateAll((els) => els.map((e) => e.getAttribute('data-song')).sort());
    expect(songs).toEqual([
      'creed--one-last-breath',
      'dire-straits--sultans-of-swing',
      'flow--sign',
      'freddie-king--hide-away',
      'kenshi-yonezu--lemon',
    ]);
    // Hide Away já saiu em "Músicas deste nível"
    await expect(page.locator('[data-blues-song]').first()).toBeVisible();
    await expect(page.locator('[data-blues-song="freddie-king--hide-away"]')).toHaveCount(0);

    await chords.getByRole('link', { name: /I–V–vi–IV em Sol/ }).click();
    await expect(page).toHaveURL(/\/campo-harmonico\/\?tom=sol&modo=maior&p=I-V-vi-IV&bpm=70$/);
    await expect(page.getByTestId('tom')).toHaveText('Sol maior (G)');
    await expect(page.getByRole('list', { name: 'Compassos' }).getByRole('listitem')).toHaveCount(4);
  });

  test('todos os links internos de /trilha/4/ e dos conceitos dela respondem 200', async ({ page }, info) => {
    test.skip(info.project.name !== 'chromium', 'só HTTP: basta um navegador');
    await page.goto('trilha/4/');
    const hrefs = () =>
      page.locator('main a[href^="/"]').evaluateAll((as) => as.map((a) => a.getAttribute('href')!.split('#')[0]!));
    const links = new Set(await hrefs());
    for (const href of [...links].filter((h) => h.includes('/conceitos/'))) {
      await page.goto(href);
      for (const h of await hrefs()) links.add(h);
    }
    for (const href of links) expect((await page.request.get(href)).status(), href).toBe(200);
  });

  test('compasso-6-4 abre o metrônomo em 6/4', async ({ page }) => {
    await page.goto('conceitos/compasso-6-4/');
    await page.getByRole('link', { name: 'Abrir na ferramenta' }).click();
    await expect(page.getByRole('group', { name: 'Tempos do compasso' }).getByRole('button')).toHaveCount(6);
    await expect(page.getByLabel('Compasso', { exact: true })).toHaveValue('6/4');
  });

  for (const path of ['trilha/4/', 'conceitos/pestana/', 'conceitos/escala-maior/', 'conceitos/campo-harmonico/']) {
    test(`${path} cabe na página a 320 px`, async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 640 });
      await page.goto(path);
      const m = await page.evaluate(() => ({
        scroll: document.documentElement.scrollWidth,
        client: document.documentElement.clientWidth,
      }));
      expect(m.scroll).toBeLessThanOrEqual(m.client);
    });
  }

  for (const n of [3, 4]) test(`quiz n${n}-ouvido: uma rodada de 10 perguntas com som vai até o fim`, async ({ page }, info) => {
    test.skip(info.project.name !== 'chromium', 'quiz longo: só no Chrome (lento no mobile emulado)');
    await page.goto(`trilha/${n}/`);
    const section = await track(page, 'Ouvido', 'Começar rodada');
    await expect(section.getByText(/Rodadas seguidas com ≥ 80%: 0 de 2/)).toBeVisible();
    await section.getByRole('button', { name: 'Começar rodada' }).click();
    for (let i = 1; i <= 10; i++) {
      await expect(section.getByText(`Pergunta ${i} de 10`)).toBeVisible();
      // as opções liberam quando o som carrega
      await section.locator('ul li button').first().click();
      await section.getByRole('button', { name: i < 10 ? 'Próxima' : 'Ver resultado' }).click();
    }
    await expect(section.getByText(/Você acertou \d+ de 10/)).toBeVisible();
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('sup:progress:v1') ?? '{}'));
    expect(stored.quizzes[`n${n}-ouvido`]).toHaveLength(1);
  });

  test('a tab da pentatônica aparece com estilo e cabe na página a 320 px', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto('conceitos/pentatonica-menor/');
    const tab = page.getByRole('region', { name: /^Tab: / });
    await expect(tab).toHaveCSS('overflow-x', 'auto');
    await expect(tab.locator('[data-col]').first()).toHaveCSS('display', 'flex');
    await tab.scrollIntoViewIfNeeded();
    await expect(page.getByRole('button', { name: /^Ouvir: / })).toBeVisible();
    const m = await page.evaluate(() => ({
      scroll: document.documentElement.scrollWidth,
      client: document.documentElement.clientWidth,
    }));
    expect(m.scroll).toBeLessThanOrEqual(m.client);
  });

  test('em /trilha/1/ o item "Trilha" da navegação é a página atual', async ({ page }) => {
    await page.goto('trilha/1/');
    const current = page.locator('nav[aria-label="Principal"] a[aria-current="page"]');
    await expect(current).toHaveCount(1);
    await expect(current).toContainText('Trilha');
    await expect(current).toHaveAttribute('href', `${BASE}trilha/`);
  });
});

test.describe('salvar e restaurar o progresso', () => {
  const stored = (page: Page) => page.evaluate(() => JSON.stringify(Object.entries(localStorage).sort()));

  test('marcar, salvar, limpar o navegador, restaurar: o critério volta marcado, e a outra aba acompanha', async ({
    page,
    context,
  }) => {
    await page.addInitScript(() => {
      if (!localStorage.getItem('sup:theme')) localStorage.setItem('sup:theme', 'seafoam');
    });
    await page.goto('trilha/0/');
    await (await track(page, 'Acordes & Ritmo')).getByRole('button', { name: 'Consegui hoje' }).click();
    await page.getByRole('link', { name: 'Salve uma cópia num arquivo' }).click();
    await expect(page).toHaveURL(/\/trilha\/#progresso$/);

    const section = page.locator('#progresso');
    await expect(section.locator('astro-island:not([ssr])')).toHaveCount(1);
    const downloading = page.waitForEvent('download');
    await section.getByRole('button', { name: 'Salvar num arquivo' }).click();
    const download = await downloading;
    expect(download.suggestedFilename()).toMatch(/^shut-up-and-play-\d{4}-\d{2}-\d{2}\.json$/);
    const file = await download.path();

    await page.evaluate(() => {
      localStorage.clear();
      localStorage.setItem('sup:theme', 'sunburst');
    });
    const other = await context.newPage();
    await other.goto('trilha/0/');
    const there = (await track(other, 'Acordes & Ritmo')).getByRole('button', { name: 'Consegui hoje' });
    await expect(there).toHaveAttribute('aria-pressed', 'false');
    await page.reload();

    // até confirmar, nada muda; cancelar também não
    const upload = { name: download.suggestedFilename(), mimeType: 'application/json', buffer: readFileSync(file) };
    const before = await stored(page);
    const input = section.locator('input[type="file"]');
    await expect(section.locator('astro-island:not([ssr])')).toHaveCount(1);
    await input.setInputFiles(upload);
    await expect(section.getByText(/^O arquivo tem 1 critério marcado, 0 rodadas de quiz e 0 dias de treino/)).toBeVisible();
    await section.getByRole('button', { name: 'Cancelar' }).click();
    expect(await stored(page)).toBe(before);

    // o mesmo arquivo de novo
    expect(await input.inputValue()).toBe('');
    await input.setInputFiles(upload);
    await section.getByRole('button', { name: 'Substituir pelo arquivo' }).click();
    await expect(section.getByRole('status')).toContainText('Progresso restaurado');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'seafoam');

    await expect(there).toHaveAttribute('aria-pressed', 'true');
    await expect(other.locator('html')).toHaveAttribute('data-theme', 'seafoam');
    const restored = await stored(page);
    await other.close();
    expect(await stored(page)).toBe(restored);

    await page.goto('trilha/0/');
    const again = await track(page, 'Acordes & Ritmo');
    await expect(again.getByRole('button', { name: 'Consegui hoje' })).toHaveAttribute('aria-pressed', 'true');
  });

  test('"Ajustes" leva à seção, que fica à vista e não pula', async ({ page }) => {
    await page.goto('');
    await page.getByRole('button', { name: 'Ajustes' }).click();
    await page.getByRole('link', { name: 'Salvar ou restaurar o progresso' }).click();
    await expect(page).toHaveURL(/\/trilha\/#progresso$/);
    await expect(page.getByRole('heading', { name: 'Seu progresso' })).toBeInViewport();
    await expect(page.locator('[data-level-card="4"]').getByRole('progressbar')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Restaurar de um arquivo' })).toBeInViewport();
  });

  for (const withDiary of [true, false]) {
    test(`a 320×640, com diário aqui e arquivo ${withDiary ? 'com' : 'sem'} diário: os dois botões aparecem`, async ({ page }) => {
      const diary = { bpm: [{ date: '2026-12-10', drillId: 'n0-acordes-colcheias', bpm: 60 }], notes: { '2026-12-10': 'a' } };
      await page.addInitScript((d) => localStorage.setItem('sup:diary:v1', d), JSON.stringify(diary));
      await page.setViewportSize({ width: 320, height: 640 });
      await page.goto('trilha/#progresso');
      const section = page.locator('#progresso');
      await expect(section.locator('astro-island:not([ssr])')).toHaveCount(1);
      const file = {
        app: 'shut-up-and-play',
        version: 1,
        exportedAt: '2026-12-10T12:00:00Z',
        theme: 'sg-cherry',
        settings: {},
        progress: { criteria: {}, quizzes: {} },
        training: { history: [], bpm: {} },
        ...(withDiary ? { diary } : {}),
      };
      await section
        .locator('input[type="file"]')
        .setInputFiles({ name: 'a.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(file)) });
      const nav = page.getByRole('navigation', { name: 'Principal' });
      await expect(async () => {
        const cancel = (await section.getByRole('button', { name: 'Cancelar' }).boundingBox())!;
        expect(cancel.y + cancel.height).toBeLessThanOrEqual((await nav.boundingBox())!.y);
      }).toPass({ timeout: 3000 });
    });
  }

  test('a 320 px: prévia e erro cabem na página, com botões de 44 px', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto('trilha/#progresso');
    const section = page.locator('#progresso');
    await expect(section.locator('astro-island:not([ssr])')).toHaveCount(1);
    const json = (text: string) => ({ name: 'a.json', mimeType: 'application/json', buffer: Buffer.from(text) });
    const fits = async () =>
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
      ).toBeLessThanOrEqual(0);

    await section.locator('input[type="file"]').setInputFiles(json('{"outro":"app"}'));
    await expect(section.getByRole('alert')).toContainText('não é do Shut Up & Play');
    await fits();
    await section.locator('input[type="file"]').setInputFiles(
      json(
        JSON.stringify({
          app: 'shut-up-and-play',
          version: 1,
          exportedAt: '2026-12-10T12:00:00Z',
          theme: 'seafoam',
          settings: {},
          progress: { criteria: {}, quizzes: { 'n0-teoria': Array(120).fill(1) } },
          training: { history: [], bpm: {} },
        }),
      ),
    );
    await expect(section.getByText('O arquivo tem 0 critérios marcados, 120 rodadas de quiz e 0 dias de treino.')).toBeVisible();
    // os dois botões aparecem sem rolar, acima da barra fixa
    const nav = page.getByRole('navigation', { name: 'Principal' });
    await expect(async () => {
      const cancel = (await section.getByRole('button', { name: 'Cancelar' }).boundingBox())!;
      expect(cancel.y + cancel.height).toBeLessThanOrEqual((await nav.boundingBox())!.y);
    }).toPass({ timeout: 3000 });
    await fits();
    for (const b of await section.getByRole('button').all()) {
      expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }
  });
});
