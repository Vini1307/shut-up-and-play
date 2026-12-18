import { mkdirSync } from 'node:fs';
import { THEME_IDS } from '../../src/stores/settings';
import { expect, test } from './muted';

const LEFTY = JSON.stringify({ leftHanded: true });

const PARTS = ['Corpo', 'Braço', 'Mão', 'Tarraxas', 'Trastes', 'Casa', 'Ponte', 'Captadores'];

test('partes da guitarra: figura com título e os 8 rótulos visíveis', async ({ page }) => {
  await page.goto('conceitos/partes-da-guitarra/');
  const fig = page.locator('figure', { has: page.locator('svg[role=img]') }).first();
  const svg = fig.locator('svg[role=img]');
  await expect(svg.locator('title')).toHaveText('Partes da guitarra');
  await expect(svg).toHaveAttribute('aria-labelledby', /.+/);
  await expect(fig.locator('figcaption')).toBeVisible();
  for (const name of PARTS) {
    await expect(svg.locator('.labels text', { hasText: new RegExp(`^${name}$`) })).toBeVisible();
  }
});

test('cordas: 6 a 1 com Mi Lá Ré Sol Si Mi', async ({ page }) => {
  await page.goto('conceitos/partes-da-guitarra/');
  const svg = page.locator('svg[role=img]', { has: page.locator('title', { hasText: 'Cordas' }) });
  await expect(svg).toHaveCount(1);
  const names = await svg.locator('.labels .nome').allTextContents();
  expect(names).toEqual(['Mi', 'Lá', 'Ré', 'Sol', 'Si', 'Mi']);
  const nums = await svg.locator('.labels .num').allTextContents();
  expect(nums).toEqual(['6', '5', '4', '3', '2', '1']);
});

test('dedos: 1 2 3 4 e P', async ({ page }) => {
  await page.goto('conceitos/ler-tab-e-diagrama/');
  const svg = page.locator('svg[role=img]', { has: page.locator('title', { hasText: 'Dedos' }) });
  await expect(svg).toHaveCount(1);
  const labels = (await svg.locator('.labels text').allTextContents()).sort();
  expect(labels).toEqual(['1', '2', '3', '4', 'P']);
});

test('palheta: figura com polegar, indicador e ponta', async ({ page }) => {
  await page.goto('conceitos/contar-colcheias/');
  const svg = page.locator('svg[role=img]', { has: page.locator('title', { hasText: 'palheta' }) });
  await expect(svg).toHaveCount(1);
  for (const t of ['Polegar', 'Indicador', 'Ponta']) {
    await expect(svg.locator('.labels text', { hasText: t })).toBeVisible();
  }
});

for (const path of ['conceitos/partes-da-guitarra/', 'conceitos/ler-tab-e-diagrama/', 'conceitos/contar-colcheias/']) {
  test(`sem rolagem lateral a 320 px: ${path}`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto(path);
    await expect(page.locator('figure svg[role=img]').first()).toBeVisible();
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(over).toBeLessThanOrEqual(0);
  });
}

test.describe('canhoto', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript((s) => localStorage.setItem('sup:settings:v1', s), LEFTY);
  });

  for (const path of ['conceitos/partes-da-guitarra/', 'conceitos/ler-tab-e-diagrama/', 'conceitos/contar-colcheias/']) {
    test(`espelha o desenho e nunca os rótulos: ${path}`, async ({ page }) => {
      await page.goto(path);
      const svgs = page.locator('figure svg[role=img]');
      const n = await svgs.count();
      expect(n).toBeGreaterThan(0);
      for (let i = 0; i < n; i++) {
        const svg = svgs.nth(i);
        const art = await svg.locator('.art').evaluate((el) => getComputedStyle(el).transform);
        const labels = await svg.locator('.labels').evaluate((el) => getComputedStyle(el).transform);
        expect(art).toMatch(/^matrix\(-1, 0, 0, 1,/);
        expect(labels).toBe('none');
      }
    });
  }

  test('no destro o desenho não é espelhado', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('sup:settings:v1', JSON.stringify({ leftHanded: false })));
    await page.goto('conceitos/partes-da-guitarra/');
    const art = await page.locator('figure svg[role=img] .art').first().evaluate((el) => getComputedStyle(el).transform);
    expect(art).toBe('none');
  });

  test('cordas: o rótulo acompanha a corda espelhada', async ({ page }) => {
    await page.goto('conceitos/partes-da-guitarra/');
    const svg = page.locator('svg[role=img]', { has: page.locator('title', { hasText: 'Cordas' }) });
    const first = await svg.locator('.labels .num').first().boundingBox();
    const last = await svg.locator('.labels .num').last().boundingBox();
    // no canhoto a corda 6 vai para a direita; o número 6 vai junto
    expect(first!.x).toBeGreaterThan(last!.x);
  });
});

// Capturas para o relatório: SHOTS_DIR=/tmp/x PW_PORT=... npx playwright test illustrations --project=chromium
test('capturas (só com SHOTS_DIR)', async ({ page }) => {
  const dir = process.env.SHOTS_DIR;
  test.skip(!dir, 'sem SHOTS_DIR');
  mkdirSync(dir!, { recursive: true });
  const pages = ['conceitos/partes-da-guitarra/', 'conceitos/ler-tab-e-diagrama/', 'conceitos/contar-colcheias/'];
  const all = [...THEME_IDS];
  for (const lefty of [false, true]) {
    for (const th of all) {
      await page.addInitScript(([t, l]) => {
        localStorage.setItem('sup:theme', t as string);
        localStorage.setItem('sup:settings:v1', JSON.stringify({ leftHanded: l }));
      }, [th, lefty]);
      for (const [i, p] of pages.entries()) {
        await page.goto(p);
        const figs = page.locator('figure:has(svg[role=img])');
        for (let k = 0; k < (await figs.count()); k++) {
          await figs.nth(k).screenshot({ path: `${dir}/${i}-${k}-${th}${lefty ? '-canhoto' : ''}.png` });
        }
      }
    }
  }
});
