import { expect, test, type Locator, type Page, type TestInfo } from '@playwright/test';

const BASE = '/shut-up-and-play/';
const FAILED = 'Não foi possível carregar o áudio. O diagrama continua funcionando.';

/** Erros de console e exceções não tratadas da página. */
function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

/** No celular é toque; no computador, clique. */
async function press(target: Locator, info: TestInfo) {
  if (info.project.use.hasTouch) await target.tap();
  else await target.click();
}

/** O ChordPicker sai no HTML estático e hidrata depois (client:media): espera o data-ready. */
async function readyPicker(page: Page): Promise<Locator> {
  const picker = page.locator('[data-chord-picker][data-ready]');
  await expect(picker).toBeVisible();
  return picker;
}

/** Os chips do <Acorde> trocam o link de fallback na hidratação: espera os popovers existirem. */
async function waitForChips(page: Page, scope = page.locator('body'), count?: number) {
  const pops = scope.locator('[popover]');
  if (count === undefined) await expect(pops.first()).toBeAttached();
  else await expect(pops).toHaveCount(count);
}

/** hrefs únicos dos links da grade do índice (o DOM vivo; o <template> do Astro não conta). */
async function gridHrefs(page: Page): Promise<string[]> {
  const hrefs = await page
    .locator('[data-chord-grid] a[href]')
    .evaluateAll((as) => as.map((a) => a.getAttribute('href') ?? ''));
  return [...new Set(hrefs)];
}

test.describe('página de acorde', () => {
  test('E7(♯9) mostra símbolo e diagrama, e tocar não gera erros', async ({ page }, info) => {
    const errors = collectErrors(page);
    await page.goto('acordes/mi/7-sustenido-9/');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('E7(♯9)');
    await expect(page.getByRole('img', { name: /^Diagrama de E7\(♯9\)/ })).toBeVisible();
    await press(page.getByRole('button', { name: '▼ Tocar para baixo' }), info);
    await page.waitForTimeout(1000);
    await expect(page.getByRole('status').filter({ hasText: FAILED })).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('o chip E9 de /conceitos/acordes-7-e-9/ leva à página do E9', async ({ page }, info) => {
    await page.goto('conceitos/acordes-7-e-9/');
    await waitForChips(page);
    const chip = page.getByRole('link', { name: 'E9', exact: true }).first();
    await expect(chip).toHaveAttribute('href', `${BASE}acordes/mi/9/`);
    if (info.project.name === 'chromium') {
      await chip.click();
      await expect(page).toHaveURL(new RegExp(`${BASE}acordes/mi/9/$`));
    }
  });

  test('C7M lista uma música com esse acorde, e o link abre a música com ele no trecho', async ({ page }) => {
    await page.goto('acordes/do/7m/');
    const songs = page.locator('section[aria-labelledby="musicas"]');
    // a música do rascunho (sem tom escrito) fica de fora
    await expect(songs.locator('[data-song="anri--remember-summer-days"]')).toHaveCount(0);
    const item = songs.locator('[data-song="ikimonogakari--blue-bird"]');
    await expect(item).toContainText('refrão');
    await item.getByRole('link').click();
    await expect(page).toHaveURL(new RegExp(`${BASE}musicas/ikimonogakari--blue-bird/$`));
    const part = page.locator('section[aria-labelledby="acordes-trecho"]');
    await expect(part.getByRole('link', { name: 'D7M', exact: true }).first()).toBeVisible();
  });

  test('a lista segue o acorde, não o conceito: °7 não tem música e não mostra a seção', async ({ page }) => {
    await page.goto('acordes/si/dim7/');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('B°7');
    await expect(page.locator('#musicas')).toHaveCount(0);
    await page.goto('acordes/si/m7b5/');
    await expect(page.locator('[data-song="gary-moore--still-got-the-blues"]')).toBeVisible();
    await page.goto('acordes/mi/7-sustenido-9/');
    await expect(page.locator('section[aria-labelledby="musicas"] li')).toHaveCount(1);
    await expect(page.locator('[data-song="jimi-hendrix--purple-haze"]')).toContainText('verso');
  });

  test('conceitos de tétrades e extensões: sem erro no console e sem rolagem lateral a 320 px', async ({ page }) => {
    const errors = collectErrors(page);
    await page.setViewportSize({ width: 320, height: 640 });
    for (const id of ['tetrades', 'acorde-hendrix', 'extensoes']) {
      await page.goto(`conceitos/${id}/`);
      await waitForChips(page);
      await page.evaluate(() => document.fonts.ready);
      const w = await page.evaluate(() => ({
        scroll: document.documentElement.scrollWidth,
        client: document.documentElement.clientWidth,
      }));
      expect(w.scroll, id).toBeLessThanOrEqual(w.client);
      const cut = await page.locator('table').evaluateAll((ts) => ts.filter((t) => t.scrollWidth > t.clientWidth).length);
      expect(cut, `${id}: tabela cortada`).toBe(0);
    }
    expect(errors).toEqual([]);
  });

  test('Lá menor mostra símbolo, nome e diagrama; tocar não gera erros', async ({ page }, info) => {
    const errors = collectErrors(page);
    await page.goto('acordes/la/menor/');
    const h1 = page.getByRole('heading', { level: 1 });
    await expect(h1).toContainText('Am');
    await expect(h1).toContainText('Lá menor');
    await expect(page.getByRole('img', { name: /^Diagrama de Am/ })).toBeVisible();

    const sample = page.waitForResponse(/\/samples\/violao\/[A-Za-z0-9]+\.mp3$/);
    await press(page.getByRole('button', { name: '▼ Tocar para baixo' }), info);
    expect((await sample).status()).toBe(200);
    // dá tempo de o módulo carregar, o contexto começar e a batida tocar
    await page.waitForTimeout(1000);
    await expect(page.getByRole('status').filter({ hasText: FAILED })).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('?afinacao= com alias é reescrito para o ID canônico', async ({ page }) => {
    await page.goto('acordes/la/menor/?afinacao=drop-d-bemol');
    await expect(page).toHaveURL(/\/acordes\/la\/menor\/\?afinacao=drop-c-sustenido$/);
    await expect(page.getByLabel('Afinação')).toHaveValue('drop-c-sustenido');
  });

  test('trocar a afinação atualiza a URL e sobrevive ao recarregar', async ({ page }) => {
    await page.goto('acordes/la/menor/');
    const select = page.getByLabel('Afinação');
    await expect(select).toHaveValue('padrao');
    await select.selectOption('drop-d');
    await expect(page).toHaveURL(/\/acordes\/la\/menor\/\?afinacao=drop-d$/);
    await page.reload();
    await expect(page.getByLabel('Afinação')).toHaveValue('drop-d');
    await expect(page).toHaveURL(/\?afinacao=drop-d$/);
  });

  test('a afinação do link não sobrescreve a salva', async ({ page }) => {
    await page.goto('acordes/la/menor/');
    await page.getByLabel('Afinação').selectOption('drop-d');
    await expect(page).toHaveURL(/\?afinacao=drop-d$/);
    await page.goto('acordes/do/maior/?afinacao=open-g');
    await expect(page.getByLabel('Afinação')).toHaveValue('open-g');
    await page.goto('acordes/re/maior/');
    await expect(page.getByLabel('Afinação')).toHaveValue('drop-d');
    await expect(page).toHaveURL(/\/acordes\/re\/maior\/\?afinacao=drop-d$/);
  });

  test('a navegação marca "Acordes" como a seção atual', async ({ page }) => {
    await page.goto('acordes/la/menor/');
    const nav = page.getByRole('navigation', { name: 'Principal' });
    await expect(nav.getByRole('link', { name: 'Acordes' })).toHaveAttribute('aria-current', 'page');
    await expect(nav.getByRole('link', { name: 'Início' })).not.toHaveAttribute('aria-current');
  });
});

test.describe('popover do <Acorde>', () => {
  test('computador: hover abre, sair fecha, clique navega', async ({ page }, info) => {
    test.skip(info.project.name !== 'chromium', 'só no desktop');
    await page.goto('acordes/la/menor/');
    const seeAlso = page.getByRole('region', { name: 'Veja também' });
    await waitForChips(page, seeAlso);
    const chip = seeAlso.getByRole('link', { name: 'A', exact: true });
    const tooltip = page.getByRole('tooltip');

    await chip.hover();
    await expect(tooltip).toBeVisible();
    await expect(tooltip.getByRole('img', { name: /^Diagrama de A\b/ })).toBeVisible();

    await page.mouse.move(5, 5);
    await expect(tooltip).toBeHidden();

    await chip.click();
    await expect(page).toHaveURL(new RegExp(`${BASE}acordes/la/maior/$`));
  });

  test('computador: foco pelo teclado abre, Esc fecha e devolve o foco ao chip', async ({ page }, info) => {
    test.skip(info.project.name !== 'chromium', 'só no desktop');
    await page.goto('acordes/la/menor/');
    const seeAlso = page.getByRole('region', { name: 'Veja também' });
    await waitForChips(page, seeAlso);
    const chip = seeAlso.getByRole('link', { name: 'A', exact: true });
    const tooltip = page.getByRole('tooltip');

    // Tab a partir do título da seção até o primeiro chip (foco de teclado, não programático)
    await page.getByRole('heading', { name: 'Na mesma raiz' }).evaluate((h) => {
      h.setAttribute('tabindex', '-1');
      (h as HTMLElement).focus();
    });
    await page.keyboard.press('Tab');
    await expect(chip).toBeFocused();
    await expect(tooltip).toBeVisible();
    await expect(tooltip.getByRole('img', { name: /^Diagrama de A\b/ })).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(tooltip).toBeHidden();
    await expect(chip).toBeFocused();
  });

  test('iPhone: 1º toque abre sem navegar; "Ver acorde completo" navega', async ({ page }, info) => {
    test.skip(info.project.name !== 'iPhone 15', 'só no iPhone');
    await page.goto('acordes/la/menor/');
    const seeAlso = page.getByRole('region', { name: 'Veja também' });
    await waitForChips(page, seeAlso);
    const before = page.url();

    await seeAlso.getByRole('link', { name: 'A', exact: true }).tap();
    const tooltip = page.getByRole('tooltip');
    await expect(tooltip).toBeVisible();
    // nada de navegação pendente: a URL continua a mesma depois de um respiro
    await page.waitForTimeout(500);
    expect(page.url()).toBe(before);

    // tocar fora (área neutra, sem nada interativo) fecha
    await page.getByRole('heading', { name: 'Veja também' }).tap();
    await expect(tooltip).toBeHidden();
    expect(page.url()).toBe(before);

    await seeAlso.getByRole('link', { name: 'A', exact: true }).tap();
    await expect(tooltip).toBeVisible();
    await tooltip.getByRole('link', { name: 'Ver acorde completo' }).tap();
    await expect(page).toHaveURL(new RegExp(`${BASE}acordes/la/maior/$`));
  });
});

test.describe('índice /acordes/', () => {
  test('tem título, como usar e os 204 links das páginas de acorde', async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto('acordes/');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Dicionário de acordes');
    await expect(page.getByRole('heading', { name: 'Como usar' })).toBeVisible();

    await waitForChips(page, page.locator('[data-chord-grid]'), 204);
    const hrefs = await gridHrefs(page);
    expect(hrefs).toHaveLength(204);
    for (const h of hrefs) expect(h).toMatch(new RegExp(`^${BASE}acordes/[a-z-]+/[a-z0-9-]+/$`));
    expect(hrefs).toContain(`${BASE}acordes/si-bemol/7m/`);
    expect(hrefs).toContain(`${BASE}acordes/fa-sustenido/m7b5/`);
    expect(hrefs).toContain(`${BASE}acordes/mi-bemol/5/`);
    expect(hrefs).toContain(`${BASE}acordes/mi/7-sustenido-9/`);
    expect(errors).toEqual([]);
  });

  test('sem rolagem lateral da página a 1280 e a 320 px', async ({ page }) => {
    for (const width of [1280, 320]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto('acordes/');
      await expect(page.locator('[data-chord-grid]')).toBeAttached();
      const w = await page.evaluate(() => ({
        scroll: document.documentElement.scrollWidth,
        client: document.documentElement.clientWidth,
      }));
      expect(w.scroll, `${width}px`).toBeLessThanOrEqual(w.client);
    }
  });

  test('computador: a 1280 px as 17 colunas cabem; em tela menor a tabela rola e avisa', async ({ page }, info) => {
    test.skip(info.project.name !== 'chromium', 'só no desktop');
    const hint = page.getByText('Role a tabela para o lado para ver as extensões.');
    const grid = page.locator('[data-chord-grid]');
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('acordes/');
    expect(await grid.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    await expect(hint).toBeHidden();
    await page.setViewportSize({ width: 900, height: 800 });
    await expect(hint).toBeVisible();
    expect(await grid.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
  });

  test('computador: a grade aparece e cada chip abre o diagrama no hover', async ({ page }, info) => {
    test.skip(info.project.name !== 'chromium', 'só no desktop');
    await page.goto('acordes/');
    const grid = page.locator('[data-chord-grid]');
    await expect(grid).toBeVisible();
    await expect(grid).not.toHaveAttribute('inert');
    await expect(page.locator('[data-chord-picker]')).toBeHidden();
    await waitForChips(page, grid, 204);
    await grid.getByRole('link', { name: 'F♯m7(♭5)', exact: true }).hover();
    await expect(page.getByRole('tooltip').getByRole('img', { name: /^Diagrama de F♯m7\(♭5\)/ })).toBeVisible();
  });

  test('celular: seletor de raiz no lugar da grade, com estado em ?raiz=', async ({ page }, info) => {
    test.skip(info.project.name === 'chromium', 'só no celular');
    await page.goto('acordes/');
    const picker = await readyPicker(page);

    // a grade continua no HTML (SEO), fora da tela e fora do foco/leitor de tela
    const grid = page.locator('[data-chord-grid]');
    await expect(grid).toHaveAttribute('inert', '');
    await expect(grid).toHaveAttribute('aria-hidden', 'true');
    expect(await grid.evaluate((el) => getComputedStyle(el).display)).not.toBe('none');
    // só o link da lista do celular fica exposto, não o da grade
    await expect(page.getByRole('link', { name: /^Cm\b/ })).toHaveCount(1);

    // padrão: Dó
    await expect(picker.getByRole('button', { name: /^C Dó$/ })).toHaveAttribute('aria-pressed', 'true');
    await expect(picker.getByRole('link', { name: /^Cm\b/ })).toHaveAttribute('href', `${BASE}acordes/do/menor/`);
    await expect(picker.getByRole('link')).toHaveCount(17);

    await press(picker.getByRole('button', { name: /^E Mi$/ }), info);
    await expect(page).toHaveURL(/\/acordes\/\?raiz=mi$/);
    await expect(picker.getByRole('link', { name: /^Em\b/ })).toHaveAttribute('href', `${BASE}acordes/mi/menor/`);

    await page.reload();
    await expect((await readyPicker(page)).getByRole('button', { name: /^E Mi$/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    const tap = await page.locator('[data-chord-picker]').getByRole('button', { name: /^B♭ Si♭$/ }).boundingBox();
    expect(tap?.width).toBeGreaterThanOrEqual(44);
    expect(tap?.height).toBeGreaterThanOrEqual(44);
  });

  test('celular: ?raiz= inválido cai para Dó', async ({ page }, info) => {
    test.skip(info.project.name === 'chromium', 'só no celular');
    await page.goto('acordes/?raiz=xyz');
    const picker = await readyPicker(page);
    await expect(picker.getByRole('button', { name: /^C Dó$/ })).toHaveAttribute('aria-pressed', 'true');
    await expect(page).toHaveURL(/\/acordes\/$/);
  });
});

test.describe('afinação no link das extensões', () => {
  for (const [path, tuning, symbol] of [
    ['acordes/la/11/?afinacao=drop-d', 'drop-d', 'A11'],
    ['acordes/si/13/?afinacao=7-cordas-padrao', '7-cordas-padrao', 'B13'],
  ]) {
    test(`${path} mostra o diagrama e a afinação no seletor`, async ({ page }) => {
      await page.goto(path!);
      await expect(page.getByLabel('Afinação')).toHaveValue(tuning!);
      await expect(page.getByRole('img', { name: new RegExp(`^Diagrama de ${symbol}`) }).first()).toBeVisible();
    });
  }
});
