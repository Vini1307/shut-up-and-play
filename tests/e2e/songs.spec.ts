import { readdirSync, readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

const BASE = '/shut-up-and-play/';

// músicas verificadas = o que o site lista (conta direto nos YAML)
const SONGS_DIR = 'src/content/songs';
const VERIFIED = readdirSync(SONGS_DIR).filter(
  (f) => f.endsWith('.yaml') && /^verified: true$/m.test(readFileSync(`${SONGS_DIR}/${f}`, 'utf8')),
).length;

/** Erros de console e exceções não tratadas da página. */
function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

test.describe('lista de músicas', () => {
  test('?q=ぐれんげ acha só "紅蓮華 - Gurenge" e o clique abre a página dela', async ({ page }) => {
    await page.goto('musicas/?q=ぐれんげ');
    await expect(page.getByLabel('Buscar música ou artista')).toHaveValue('ぐれんげ');
    await expect(page.locator('[aria-live="polite"]').filter({ hasText: /música/ })).toHaveText('1 música');
    const hit = page.getByRole('link', { name: '紅蓮華 - Gurenge' });
    await expect(hit).toHaveCount(1);
    await hit.click();
    await expect(page).toHaveURL(new RegExp(`${BASE}musicas/lisa--gurenge/$`));
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Gurenge');
  });

  test('digitar na busca filtra e a lista estática some depois de montar', async ({ page }) => {
    await page.goto('musicas/');
    await expect(page.locator('[data-song-static]')).toBeHidden();
    await page.getByLabel('Buscar música ou artista').fill('come as');
    await expect(page.getByRole('link', { name: 'Come as You Are' })).toHaveCount(1);
    await expect(page.getByRole('link', { name: '紅蓮華 - Gurenge' })).toHaveCount(0);
  });
});

test.describe('lista de músicas sem JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('a lista estática traz todas as músicas verificadas, com links', async ({ page }, info) => {
    test.skip(info.project.name !== 'chromium', 'sem JS só verificado no Chrome');
    await page.goto('musicas/');
    // JS desligado: a lista estática continua visível (a ilha nunca a esconde)
    await expect(page.locator('[data-song-static]')).toBeVisible();
    const links = page.locator('[data-song-static] a[href]');
    const hrefs = await links.evaluateAll((as) => as.map((a) => a.getAttribute('href') ?? ''));
    expect(VERIFIED).toBeGreaterThan(0);
    expect(hrefs).toHaveLength(VERIFIED);
    for (const h of hrefs) expect(h).toMatch(new RegExp(`^${BASE}musicas/[a-z0-9-]+/$`));
    await expect(page.getByRole('link', { name: '紅蓮華 - Gurenge' })).toBeVisible();
  });
});

test.describe('página de uma música', () => {
  test('Reportar, Ouvir e fontes apontam para os lugares certos', async ({ page }) => {
    await page.goto('musicas/lisa--gurenge/');
    const report = page.getByRole('link', { name: /Reportar/ });
    await expect(report).toHaveAttribute(
      'href',
      /^https:\/\/github\.com\/Vini1307\/shut-up-and-play\/issues\/new\?template=corrigir-musica\.yml/,
    );
    await expect(page.getByRole('link', { name: 'Ouvir no YouTube' })).toHaveAttribute(
      'href',
      /youtube\.com\/results/,
    );
    for (const h of ['Ficha', 'Onde ela ensina', 'Acordes do trecho', 'Fontes', 'Veja também']) {
      await expect(page.getByRole('heading', { name: h, exact: true })).toBeVisible();
    }
    // nenhuma música tem batida escrita ainda: a seção não aparece vazia
    await expect(page.getByRole('heading', { name: 'Batida', exact: true })).toHaveCount(0);
  });

  test('nível sem página na trilha aparece sem link, e os acordes com extensão levam às páginas deles', async ({ page }) => {
    await page.goto('musicas/marvin-gaye--whats-going-on/');
    const example = page.locator('section[aria-labelledby="onde-ensina"] [data-concept="extensoes"]');
    await expect(example).toContainText('nível 7');
    await expect(example.getByRole('link', { name: 'nível 7' })).toHaveCount(0);
    const part = page.locator('section[aria-labelledby="acordes-trecho"]');
    await expect(part.getByRole('link', { name: 'B13', exact: true })).toHaveAttribute('href', `${BASE}acordes/si/13/`);
    await expect(part.locator('ol.chords li')).toHaveCount(4);
  });

  test('Just the Two of Us: fora da playlist, em Fá menor, com os 5 acordes da 丸サ', async ({ page }) => {
    await page.goto('musicas/grover-washington-jr--just-the-two-of-us/');
    await expect(page.locator('section[aria-labelledby="ficha"]')).toContainText(/fora da playlist/i);
    await expect(page.locator('section[aria-labelledby="ficha"]')).toContainText('Fá menor');
    await expect(page.locator('[data-concept="marusa"]').getByRole('link')).toHaveAttribute('href', `${BASE}conceitos/marusa/`);
    const chords = page.locator('section[aria-labelledby="acordes-trecho"] ol.chords li');
    await expect(chords).toHaveCount(5);
    for (const [i, name] of ['D♭7M', 'C7', 'Fm7', 'E♭m7', 'A♭7'].entries()) {
      await expect(chords.nth(i).getByRole('link', { name, exact: true })).toBeVisible();
    }
  });

  test('iPhone 15: tocar num acorde de "Acordes do trecho" abre o popover sem navegar', async ({ page }, info) => {
    test.skip(info.project.name !== 'iPhone 15', 'toque só no iPhone');
    await page.goto('musicas/lisa--gurenge/');
    const section = page.locator('section[aria-labelledby="acordes-trecho"]');
    const chip = section.getByRole('link', { name: 'C', exact: true }).first();
    await expect(chip).toBeVisible();
    // até a ilha montar o chip é um link comum que navega: espera o popover (só a ilha o renderiza)
    await expect(section.locator('[popover]').first()).toBeAttached();
    const before = page.url();
    await chip.tap();
    await expect(section.locator('[role="tooltip"][data-open]')).toBeVisible();
    expect(page.url()).toBe(before);
  });

  test('impressão: a navegação principal e os botões somem', async ({ page }, info) => {
    test.skip(info.project.name !== 'chromium', 'impressão só verificada no Chrome');
    await page.goto('musicas/lisa--gurenge/');
    await expect(page.getByRole('button', { name: 'Imprimir' })).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Principal' })).toBeVisible();
    await page.emulateMedia({ media: 'print' });
    await expect(page.getByRole('navigation', { name: 'Principal' })).toBeHidden();
    await expect(page.getByRole('button', { name: 'Imprimir' })).toBeHidden();
    await expect(page.getByRole('link', { name: 'Ouvir no YouTube' })).toBeHidden();
    // os acordes do trecho continuam na folha
    await expect(page.locator('section[aria-labelledby="acordes-trecho"]')).toBeVisible();
  });

  test('impressão: fundo branco e texto preto só na página da música', async ({ page }, info) => {
    test.skip(info.project.name !== 'chromium', 'impressão só verificada no Chrome');
    const colors = () =>
      page.evaluate(() => ({
        html: getComputedStyle(document.documentElement).backgroundColor,
        h1: getComputedStyle(document.querySelector('h1')!).color,
      }));
    await page.emulateMedia({ media: 'print' });
    await page.goto('musicas/lisa--gurenge/');
    expect(await colors()).toEqual({ html: 'rgb(255, 255, 255)', h1: 'rgb(0, 0, 0)' });
    // outra página: o reset de cor não vale, só o data-print-hide
    await page.goto('afinacoes/padrao/');
    const printed = await colors();
    await page.emulateMedia({ media: 'screen' });
    expect(printed).toEqual(await colors());
    await page.emulateMedia({ media: 'print' });
    await expect(page.getByRole('navigation', { name: 'Principal' })).toBeHidden();
  });

  test('afinação abaixada por igual: o tom é a forma e a ficha diz o que soa', async ({ page }) => {
    await page.goto('musicas/alice-in-chains--nutshell/');
    const ficha = page.locator('section[aria-labelledby="ficha"]');
    await expect(ficha.locator('[data-sounding-key]')).toHaveText('soa Mi♭ menor (E♭m)');
    await expect(ficha.getByText('Em', { exact: true })).toBeVisible();
  });

  // Nenhuma música verificada tem `strum` (nenhuma fonte escrita mostra um padrão de batida) e
  // a /trilha/0/ ainda é "em breve", sem <Batida>. Quando a primeira música ganhar `strum`, troque
  // a rota e remova o skip.
  test.skip('com batida: "Tocar com o metrônomo" liga sem erro e sair da página não dá erro', async ({ page }, info) => {
    test.skip(info.project.name !== 'chromium', 'áudio só verificado no Chrome');
    const errors = collectErrors(page);
    await page.goto('musicas/lisa--gurenge/');
    const play = page.getByRole('button', { name: 'Tocar com o metrônomo' });
    await play.click();
    await expect(play).toHaveAttribute('aria-pressed', 'true');
    await page.goto('musicas/');
    expect(errors).toEqual([]);
  });
});

test.describe('página do artista', () => {
  test('/artistas/lisa/ lista a música com link', async ({ page }) => {
    const res = await page.goto('artistas/lisa/');
    expect(res?.status()).toBe(200);
    await expect(page.getByRole('link', { name: '紅蓮華 - Gurenge' })).toHaveAttribute(
      'href',
      `${BASE}musicas/lisa--gurenge/`,
    );
  });
});

test.describe('páginas de música a 320 px', () => {
  test.use({ viewport: { width: 320, height: 640 } });

  test('nenhuma página de música tem rolagem lateral', async ({ page }) => {
    const ids = readdirSync(SONGS_DIR)
      .filter((f) => f.endsWith('.yaml') && /^verified: true$/m.test(readFileSync(`${SONGS_DIR}/${f}`, 'utf8')))
      .map((f) => f.replace(/\.yaml$/, ''));
    const wide: string[] = [];
    for (const id of ids) {
      await page.goto(`musicas/${id}/`);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (overflow > 0) wide.push(`${id}: +${overflow}px`);
    }
    expect(wide).toEqual([]);
  });
});
