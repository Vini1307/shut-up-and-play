import { expect, test, type Locator, type Page } from '@playwright/test';

const BASE = '/shut-up-and-play/';
const RIFF = 'gerador-de-riff/';
const SHARED = '?tom=la&escala=blues&afinacao=drop-d&nivel=dificil&compassos=2&bpm=180&riff=77';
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
async function open(page: Page, search = '') {
  await page.goto(RIFF + search);
  await expect(page.locator('astro-island[component-export="RiffTool"]:not([ssr])')).toBeAttached();
  await expect(button(page, 'Outro riff')).toBeVisible();
}
const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' });
const tab = (page: Page) => page.getByRole('region', { name: /^Tab: Riff em/ });
const grid = (page: Page) => tab(page).locator('> div').first();
const active = (page: Page) => page.locator('[data-col][data-active="true"]');
/**
 * Espera uma coluna acesa. Se não acender, a falha mostra o estado: o aviso de áudio, se o botão
 * acha que está tocando e os erros do console.
 */
async function expectPlaying(page: Page, errors: string[]) {
  await expect
    .poll(async () => ({
      colunas: await active(page).count(),
      tocando: await button(page, /^Parar:/).count(),
      aviso: await page.getByText(FAILED).count(),
      erros: [...errors],
    }))
    .toEqual({ colunas: 1, tocando: 1, aviso: 0, erros: [] });
}
const activeCol = async (page: Page) => Number((await active(page).getAttribute('data-col', { timeout: 500 }).catch(() => null)) ?? -1);

test('gerar: "Outro riff" muda a tab e a URL, e a URL copiada abre o mesmo riff', async ({ page, context }) => {
  const errors = collectErrors(page);
  await open(page);
  await expect(page.getByRole('heading', { level: 3, name: 'Riff em Mi pentatônica menor' })).toBeVisible();
  const first = await grid(page).innerText();
  await button(page, 'Outro riff').click();
  await expect.poll(() => grid(page).innerText()).not.toBe(first);
  await button(page, /^Tônica A /).click();
  await page.getByLabel('Escala').selectOption('frigio');
  await button(page, 'Médio').click();
  const riff = await grid(page).innerText();
  const why = await page.getByRole('region', { name: 'Por que funciona' }).innerText();

  const other = await context.newPage();
  await other.goto(page.url());
  await expect(other.getByRole('heading', { level: 3, name: 'Riff em Lá frígio' })).toBeVisible();
  expect(await grid(other).innerText()).toBe(riff);
  expect(await other.getByRole('region', { name: 'Por que funciona' }).innerText()).toBe(why);
  expect(other.url()).toBe(page.url());
  expect(errors).toEqual([]);
});

test('link compartilhado abre com as opções dele; URL inválida cai no padrão', async ({ page }) => {
  await open(page, SHARED);
  await expect(page.getByRole('heading', { level: 3, name: 'Riff em Lá blues' })).toBeVisible();
  await expect(page.getByLabel('Afinação')).toHaveValue('drop-d');
  await expect(page.getByRole('spinbutton', { name: 'BPM' })).toHaveValue('180');
  expect(new URL(page.url()).search).toBe(SHARED);
  await expect(page.getByTestId('outra-afinacao').getByRole('link')).toHaveAttribute('href', `${BASE}afinacoes/drop-d/`);
  await open(page, '?tom=xyz&bpm=9999&riff=-4');
  await expect(page).toHaveURL(/\?tom=mi&escala=pentatonica-menor&afinacao=padrao&nivel=facil&compassos=2&bpm=90&riff=1$/);
});

test('"Repetir" acende as colunas, dá a volta e para na hora', async ({ page }) => {
  const errors = collectErrors(page);
  await open(page, '?compassos=1&bpm=180');
  await button(page, /^Repetir:/).click();
  await expectPlaying(page, errors);
  // uma volta tem 1,3 s: a coluna precisa voltar mais de uma vez
  const back = await page.evaluate(async () => {
    const seen: number[] = [];
    const end = performance.now() + 4500;
    while (performance.now() < end) {
      const col = document.querySelector('[data-col][data-active="true"]')?.getAttribute('data-col');
      if (col !== undefined && Number(col) !== seen.at(-1)) seen.push(Number(col));
      await new Promise(requestAnimationFrame);
    }
    return seen.filter((c, i) => i > 0 && c! < seen[i - 1]!).length;
  });
  expect(back).toBeGreaterThanOrEqual(2);
  await button(page, /^Parar:/).click();
  await expect(active(page)).toHaveCount(0);
  await page.waitForTimeout(600);
  await expect(active(page)).toHaveCount(0);
  await expect(page.getByText(FAILED)).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('"Ouvir" toca uma vez e volta sozinho; trocar uma opção para o som', async ({ page }) => {
  const errors = collectErrors(page);
  await open(page, '?compassos=1&bpm=180');
  await button(page, /^Ouvir:/).click();
  await expectPlaying(page, errors);
  await expect(button(page, /^Ouvir:/)).toBeVisible({ timeout: 8000 });
  await expect(active(page)).toHaveCount(0);
  for (const change of ['Outro riff', 'Aumentar 5 BPM', 'Difícil']) {
    await button(page, 'Diminuir 5 BPM').click();
    await button(page, /^Repetir:/).click();
    await expectPlaying(page, errors);
    await button(page, change).click();
    await expect(button(page, /^Repetir:/)).toBeVisible();
    await expect(active(page)).toHaveCount(0);
  }
});

test('som agendado: as voltas caem na mesma grade, e cliques seguidos não empilham', async ({ page }, info) => {
  test.skip(info.project.name !== 'chromium', 'mede os nós de áudio: um motor basta');
  await page.addInitScript(() => {
    const starts: number[] = [];
    Object.assign(window, { starts });
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (when = 0, ...rest: number[]) {
      if ((this.buffer?.duration ?? 0) > 0.1) starts.push(when);
      return start.call(this, when, ...rest);
    };
  });
  const starts = () => page.evaluate(() => (window as unknown as { starts: number[] }).starts);
  await open(page, '?compassos=1&bpm=180');
  for (let i = 0; i < 5; i++) await button(page, /^(Repetir|Parar):/).click();
  await expect(button(page, /^Parar:/)).toBeVisible();
  await page.waitForTimeout(6000);
  const times = [...new Set((await starts()).map((t) => Math.round(t * 1e4) / 1e4))].sort((a, b) => a - b);
  // só o último clique conta: as notas dele vêm depois das dos outros
  const step = 60 / 180 / 2;
  const run = times.filter((t) => t >= times.at(-1)! - 5);
  expect(run.length).toBeGreaterThan(20);
  for (const t of run) {
    const steps = (t - run[0]!) / step;
    expect(Math.abs(steps - Math.round(steps)), `${t}`).toBeLessThan(0.01);
  }
  await button(page, /^Parar:/).click();
  const count = (await starts()).length;
  await page.waitForTimeout(2500);
  expect(await starts()).toHaveLength(count);
});

test('teclado: gerar, tocar, parar e trocar a escala, com o foco no lugar e visível', async ({ page }) => {
  await open(page, '?compassos=1&bpm=180');
  const other = button(page, 'Outro riff');
  await other.focus();
  const before = page.url();
  await page.keyboard.press('Enter');
  await expect.poll(() => page.url()).not.toBe(before);
  await expect(other).toBeFocused();
  const repeat = button(page, /^Repetir:/);
  await repeat.focus();
  await page.keyboard.press('Space');
  const stop = button(page, /^Parar:/);
  await expect(stop).toBeFocused();
  expect(await stop.evaluate((e) => getComputedStyle(e).outlineStyle)).not.toBe('none');
  await page.keyboard.press('Space');
  await expect(repeat).toBeFocused();
  await page.getByLabel('Escala').focus();
  await page.getByLabel('Escala').selectOption('blues');
  await expect(page.getByLabel('Escala')).toBeFocused();
  await expect(page.getByRole('heading', { level: 3, name: 'Riff em Mi blues' })).toBeVisible();
});

test('movimento reduzido: toca e para sem acender colunas', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, '?compassos=1&bpm=180');
  await button(page, /^Repetir:/).click();
  await page.waitForTimeout(1500);
  await expect(button(page, /^Parar:/)).toBeVisible();
  expect(await activeCol(page)).toBe(-1);
  await button(page, /^Parar:/).click();
  await expect(button(page, /^Repetir:/)).toBeVisible();
});

/** Por `ms`, a cada quadro: quantos com a coluna acesa fora da região da tab, e o que rolou. */
const watch = (region: Locator, ms: number) =>
  region.evaluate(async (box, time) => {
    const out = { frames: 0, outside: 0, lefts: [] as number[], pageMoved: 0 };
    const page = [scrollX, scrollY];
    const end = performance.now() + time;
    while (performance.now() < end) {
      const col = box.querySelector('[data-active="true"]')?.getBoundingClientRect();
      const b = box.getBoundingClientRect();
      if (col) {
        out.frames++;
        if (col.left < b.left - 1 || col.right > b.right + 1) out.outside++;
      }
      if (box.scrollLeft !== out.lefts.at(-1)) out.lefts.push(box.scrollLeft);
      if (scrollX !== page[0] || scrollY !== page[1]) out.pageMoved++;
      await new Promise(requestAnimationFrame);
    }
    return out;
  }, ms);

test('tab que cabe na tela: nada se mexe ao tocar', async ({ page }, info) => {
  test.skip(info.project.name !== 'chromium', 'no celular, a tab não cabe');
  await open(page, '?compassos=2&bpm=180');
  await button(page, /^Repetir:/).click();
  await expectPlaying(page, []);
  const seen = await watch(tab(page), 3500);
  expect(seen).toMatchObject({ outside: 0, lefts: [0], pageMoved: 0 });
  expect(seen.frames).toBeGreaterThan(20);
});

test('layout: um toque não trava a tela no Safari', async ({ page }) => {
  await open(page);
  // grids dentro de grids levavam 330 ms por layout no WebKit; o menor de 5 ignora a máquina ocupada
  const best = await page.evaluate(() => {
    const times = [1, 2, 3, 4, 5].map((i) => {
      document.body.style.paddingRight = `${i}px`;
      const start = performance.now();
      void document.body.offsetHeight;
      return performance.now() - start;
    });
    return Math.min(...times);
  });
  expect(best).toBeLessThan(100);
});

test.describe('320 px', () => {
  test.use({ viewport: { width: 320, height: 640 } });

  test('a tab acompanha a coluna acesa por mais de uma volta, sem mexer na página', async ({ page }) => {
    await open(page, SHARED);
    await button(page, /^Repetir:/).click();
    await expectPlaying(page, []);
    const seen = await watch(tab(page), 4000); // uma volta: 2,7 s
    expect(seen.outside).toBe(0);
    expect(seen.pageMoved).toBe(0);
    expect(seen.frames).toBeGreaterThan(20);
    expect(Math.max(...seen.lefts)).toBeGreaterThan(100);
    // pulos inteiros, e não animação
    expect(seen.lefts.length).toBeLessThan(15);
  });

  test('quem rola a tab com ela tocando não é puxado de volta na hora', async ({ page }) => {
    await open(page, SHARED.replace('bpm=180', 'bpm=60')); // 8 s por volta
    await button(page, /^Repetir:/).click();
    await expectPlaying(page, []);
    await tab(page).evaluate((e) => e.scrollTo(9999, 0));
    const held = await watch(tab(page), 1000);
    expect(held.lefts).toHaveLength(1);
    expect(held.lefts[0]).toBeGreaterThan(100);
    await expect.poll(async () => (await watch(tab(page), 100)).outside, { timeout: 6000 }).toBe(0);
  });

  test('tab sem "Repetir", de um conceito: também acompanha', async ({ page }) => {
    await page.goto('conceitos/semicolcheias-funk/');
    const island = page.locator('astro-island[component-export="Tab"]').first();
    await island.scrollIntoViewIfNeeded();
    await expect(island).not.toHaveAttribute('ssr', /.*/);
    const region = island.getByRole('region', { name: /^Tab: / });
    await island.getByRole('button', { name: /^Ouvir:/ }).click();
    await expect(region.locator('[data-active="true"]')).toHaveCount(1);
    const seen = await watch(region, 4200);
    expect(seen).toMatchObject({ outside: 0, pageMoved: 0 });
    expect(Math.max(...seen.lefts)).toBeGreaterThan(0);
  });

  for (const font of [1, 1.25]) {
    test(`o riff mais largo rola dentro da tab, não a página, e os alvos têm 44 px (fonte ${font})`, async ({ page }) => {
      await page.addInitScript((fontScale) => {
        const settings = { leftHanded: true, reducedMotion: 'system', fontScale, accidentals: 'auto', labelMode: 'dedos', tuning: 'padrao' };
        localStorage.setItem('sup:settings:v1', JSON.stringify(settings));
      }, font);
      await open(page, SHARED);
      await page.evaluate(() => document.fonts.ready);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
      const scroll = await tab(page).evaluate((e) => e.scrollWidth - e.clientWidth);
      expect(scroll).toBeGreaterThan(0);
      const tool = page.locator('section.tool');
      const targets: Locator[] = [...(await tool.locator('button, select, input, summary').all()), page.getByTestId('outra-afinacao').getByRole('link')];
      expect(targets.length).toBeGreaterThan(20);
      for (const t of targets) {
        const box = (await t.boundingBox())!;
        const name = (await t.getAttribute('aria-label')) ?? (await t.innerText());
        expect(box.height, name).toBeGreaterThanOrEqual(44);
        expect(box.width, name).toBeGreaterThanOrEqual(44);
        expect(box.x + box.width, name).toBeLessThanOrEqual(320);
      }
    });
  }
});

test('a página está no atalho da home, na escala e no conceito', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('sup:theme', 'sg-cherry'));
  await page.goto('./');
  await expect(page.getByRole('navigation', { name: 'Atalhos' }).getByRole('link', { name: /Gerador de riff/ })).toHaveAttribute('href', BASE + RIFF);
  await page.goto('conceitos/power-chord/');
  await expect(page.getByRole('link', { name: 'gerador de riff' })).toHaveAttribute('href', BASE + RIFF);
  await page.goto('escalas/la-bemol/frigio/');
  await expect(page.getByRole('link', { name: /Gerar um riff/ })).toHaveText('Gerar um riff em Sol♯ frígio');
  // a afinação da tela vai junto, se veio na URL
  await page.goto('escalas/mi/blues/?afinacao=drop-c');
  await page.getByRole('link', { name: /Gerar um riff/ }).click();
  await expect(page.getByLabel('Afinação')).toHaveValue('drop-c');
  await expect(page).toHaveURL(/tom=mi&escala=blues&afinacao=drop-c/);
  await page.goto('escalas/la/maior/');
  await expect(page.getByRole('link', { name: /Gerar um riff/ })).toHaveCount(0);
  await page.goto('escalas/la/pentatonica-menor/');
  await page.getByRole('link', { name: 'Gerar um riff em Lá pentatônica menor' }).click();
  await expect(page.getByRole('heading', { level: 3, name: 'Riff em Lá pentatônica menor' })).toBeVisible();
});
