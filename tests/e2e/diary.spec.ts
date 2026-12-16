import { expect, test, type Page } from '@playwright/test';

const NOON = new Date('2026-12-16T12:00:00');
const SHUFFLE = 'n2-acordes-shuffle';
const THEMES = ['sg-cherry', 'sunburst', 'black-beauty', 'butterscotch', 'silverburst', 'seafoam'];

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

interface Seed {
  bpm: { date: string; drillId: string; bpm: number }[];
  notes?: Record<string, string>;
  history?: { date: string; minutes: number; blocks: string[] }[];
  theme?: string;
}

/** Deixa um diário salvo antes de a página abrir (uma vez: recarregar não desfaz o que o teste fez). */
const seed = (page: Page, { bpm, notes = {}, history = [], theme }: Seed) =>
  page.addInitScript(
    ([diary, training, t]) => {
      if (localStorage.getItem('sup:diary:v1')) return;
      localStorage.setItem('sup:diary:v1', diary!);
      localStorage.setItem('sup:training:v1', training!);
      if (t) localStorage.setItem('sup:theme', t);
    },
    [JSON.stringify({ bpm, notes }), JSON.stringify({ session: null, history, bpm: {} }), theme] as const,
  );

/** `n` dias seguidos até 16/12/2026. */
const daily = (n: number, drillId = SHUFFLE) =>
  Array.from({ length: n }, (_, i) => ({
    date: new Date(Date.UTC(2026, 11, 16 - (n - 1 - i))).toISOString().slice(0, 10),
    drillId,
    bpm: 60 + Math.round((i / n) * 50 + 6 * Math.sin(i)),
  }));

const FIVE: Seed = {
  bpm: [
    { date: '2026-10-20', drillId: SHUFFLE, bpm: 60 },
    { date: '2026-10-24', drillId: SHUFFLE, bpm: 68 },
    { date: '2026-12-02', drillId: SHUFFLE, bpm: 64 },
    { date: '2026-12-09', drillId: SHUFFLE, bpm: 76 },
    { date: '2026-12-16', drillId: SHUFFLE, bpm: 84 },
  ],
  notes: { '2026-12-02': 'Voltei depois de um mês.' },
  history: [{ date: '2026-12-16', minutes: 30, blocks: ['aquecimento', 'acordes'] }],
};

const noSideScroll = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: NOON });
});

test('um treino de verdade: 30 s de metrônomo viram um ponto, e a nota do fim aparece no diário', async ({ page }, info) => {
  test.skip(info.project.name !== 'chromium', 'áudio só verificado no Chrome');
  await page.goto('diario/');
  await page.getByRole('link', { name: 'Abrir o Treino de hoje' }).click();
  await button(page, 'Começar o treino').click();
  await button(page, 'Ligar metrônomo').click();
  await expect(button(page, 'Desligar metrônomo')).toBeVisible();
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('sup:diary:v1') ?? '{"bpm":[]}').bpm);
  await page.clock.runFor(20_000);
  expect(await saved()).toEqual([]);
  await expect
    .poll(async () => {
      await page.clock.runFor(5_000);
      return saved();
    })
    .toEqual([{ date: '2026-12-16', drillId: 'n0-aquecimento-cromatico', bpm: 54 }]);

  await page.clock.runFor(120_000);
  await button(page, 'Encerrar treino').click();
  await button(page, 'Encerrar agora').click();
  await page.getByRole('textbox', { name: 'O que saiu e o que travou?' }).fill('Dedo 4 ainda foge.');
  await button(page, 'Salvar nota').click();
  await page.getByRole('link', { name: 'Ver o diário de treino' }).click();

  await expect(page).toHaveURL(/\/diario\/$/);
  const bpm = page.getByRole('region', { name: 'BPM por exercício' });
  await expect(bpm.getByRole('combobox')).toHaveValue('n0-aquecimento-cromatico');
  await expect(bpm.getByText('54 BPM')).toBeVisible();
  const days = page.getByRole('region', { name: 'Dias', exact: true });
  await expect(days.getByRole('heading', { name: 'Hoje, 16 de dez.' })).toBeVisible();
  await expect(days.getByText('Dedo 4 ainda foge.')).toBeVisible();
});

test('resumo em texto, meta, tabela e leitura do dia pelo ponteiro e pelo teclado', async ({ page }) => {
  await seed(page, FIVE);
  await page.goto('diario/');
  const bpm = page.getByRole('region', { name: 'BPM por exercício' });
  await expect(bpm.getByText('De 60 a 84 BPM em 5 dias.')).toBeVisible();
  await expect(bpm.getByText('Linha tracejada: a meta do nível 2, 80 BPM.')).toBeVisible();
  const chart = bpm.getByRole('slider', { name: 'Dia no gráfico' });
  await expect(chart).toHaveAttribute('aria-valuetext', '16 de dez.: 84 BPM');
  await expect(chart).toHaveAccessibleDescription('De 60 a 84 BPM em 5 dias.');
  const box = (await chart.boundingBox())!;
  await chart.click({ position: { x: 40, y: box.height / 2 } });
  await expect(chart).toHaveAttribute('aria-valuetext', '20 de out.: 60 BPM');
  await chart.press('ArrowRight');
  await expect(chart).toHaveAttribute('aria-valuetext', '24 de out.: 68 BPM');
  await bpm.getByText('Ver os números em tabela').click();
  await expect(bpm.getByRole('row')).toHaveCount(6);
});

test('escrever, recarregar e apagar a nota, sem diálogo do navegador', async ({ page }) => {
  page.on('dialog', () => {
    throw new Error('abriu um diálogo do navegador');
  });
  await page.goto('diario/');
  const note = page.getByRole('region', { name: 'Nota de hoje, 16 de dez.' });
  await note.getByRole('textbox').fill('<img src=x onerror=alert(1)> 🎸');
  await note.getByRole('button', { name: 'Salvar nota' }).click();
  await page.reload();
  await expect(note.getByText('<img src=x onerror=alert(1)> 🎸')).toBeVisible();
  await note.getByRole('button', { name: 'Apagar nota' }).click();
  await note.getByRole('button', { name: 'Sim, apagar' }).click();
  await expect(note.getByRole('textbox')).toHaveValue('');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Seu diário começa aqui' })).toBeVisible();
});

test('exercício que saiu do conteúdo: a página abre, com "Exercício antigo"', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await seed(page, { bpm: daily(3, 'nao-existe-mais') });
  await page.goto('diario/');
  await expect(page.getByRole('combobox', { name: 'Exercício' })).toContainText('Exercício antigo');
  await expect(page.getByRole('slider')).toBeVisible();
  expect(errors).toEqual([]);
});

test('links para o diário: treino, trilha e painel da home', async ({ page }) => {
  await seed(page, FIVE);
  for (const [route, name] of [
    ['treino/', 'Diário de treino'],
    ['trilha/', 'Abrir o diário de treino'],
    ['', 'Diário de treino'],
  ] as const) {
    await page.goto(route);
    const link = page.getByRole('main').getByRole('link', { name, exact: true });
    await expect(link).toHaveAttribute('href', /\/shut-up-and-play\/diario\/$/);
    expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
});

test('o desenho acompanha os números: mais BPM fica mais alto, e a meta na altura dela', async ({ page }) => {
  await seed(page, FIVE);
  await page.goto('diario/');
  await expect(page.getByRole('slider')).toBeVisible();
  const d = await page.locator('.island svg').evaluate((svg) => {
    const middle = (e: Element) => {
      const b = e.getBoundingClientRect();
      return b.top + b.height / 2;
    };
    return {
      points: [...svg.querySelectorAll('[data-point]')].map(middle),
      goal: middle(svg.querySelector('[data-goal] line')!),
    };
  });
  // BPM 60, 68, 64, 76 e 84; a meta é 80
  const [a, , , , e] = d.points as [number, number, number, number, number];
  const at = (bpm: number) => a - ((bpm - 60) / 24) * (a - e);
  expect(a).toBeGreaterThan(e + 50);
  [60, 68, 64, 76, 84].forEach((bpm, i) => expect(Math.abs(d.points[i]! - at(bpm))).toBeLessThan(1));
  expect(Math.abs(d.goal - at(80))).toBeLessThan(1);
});

test('página oculta no meio da nota: ela está lá ao abrir de novo', async ({ page }) => {
  await page.goto('diario/');
  await page.getByRole('textbox').fill('quase perdi');
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('sup:diary:v1')!).notes)).toEqual({ '2026-12-16': 'quase perdi' });
});

test.describe('tela de 320 px', () => {
  test.use({ viewport: { width: 320, height: 640 } });

  for (const [name, data] of [
    ['vazio', { bpm: [] }],
    ['1 ponto', { bpm: daily(1) }],
    ['5 pontos', { ...FIVE, notes: { '2026-12-02': 'x'.repeat(500) } }],
    ['400 pontos', { bpm: daily(400) }],
  ] as const) {
    test(`${name}: não rola para o lado, e botões e links têm 44 px`, async ({ page }) => {
      await seed(page, data as Seed);
      await page.goto('diario/');
      await expect(page.getByRole('textbox')).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      await noSideScroll(page);
      for (const el of await page.locator('.island :is(button, a, select, summary, textarea)').all()) {
        expect((await el.boundingBox())!.height, (await el.textContent())!).toBeGreaterThanOrEqual(44);
      }
      const svg = page.locator('.island svg');
      if ((await svg.count()) === 0) return;
      // nenhum texto do gráfico sai do desenho nem encosta em outro
      const clash = await svg.evaluate((el) => {
        const area = el.getBoundingClientRect();
        const boxes = [...el.querySelectorAll('text')].map((t) => t.getBoundingClientRect());
        const out = boxes.some((b) => b.left < area.left - 1 || b.right > area.right + 1 || b.bottom > area.bottom + 1);
        const hit = boxes.some((a, i) =>
          boxes.some((b, j) => j > i && a.left < b.right + 4 && b.left < a.right + 4 && a.top < b.bottom - 6 && b.top < a.bottom - 6),
        );
        return { out, hit };
      });
      expect(clash).toEqual({ out: false, hit: false });
    });
  }
});

/** Contraste WCAG entre duas cores `rgb()`. */
function ratio(a: string, b: string): number {
  const lum = (c: string) => {
    const [r, g, bl] = c.match(/[\d.]+/g)!.map(Number).map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * bl!;
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}

for (const theme of THEMES) {
  test(`${theme}: linha, pontos e meta passam de 3:1 sobre o cartão, e os números de 4,5:1`, async ({ page }) => {
    await seed(page, { ...FIVE, theme });
    await page.goto('diario/');
    await expect(page.getByRole('slider')).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    const c = await page.locator('.island svg').evaluate((svg) => {
      const css = (s: string) => getComputedStyle(svg.querySelector(s)!);
      let box: Element = svg;
      while (getComputedStyle(box).backgroundColor === 'rgba(0, 0, 0, 0)') box = box.parentElement!;
      return {
        bg: getComputedStyle(box).backgroundColor,
        marks: [css('[data-line]').stroke, css('[data-point]').fill, css('[data-goal] line').stroke],
        text: css('text').fill,
      };
    });
    for (const mark of c.marks) expect(ratio(mark, c.bg)).toBeGreaterThanOrEqual(3);
    expect(ratio(c.text, c.bg)).toBeGreaterThanOrEqual(4.5);
  });
}
