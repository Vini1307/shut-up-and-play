import { expect, test, type Page } from '@playwright/test';

const BASE = '/shut-up-and-play/';

/** Erros de console e exceções não tratadas da página. */
function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

const AM_URL = 'campo-harmonico/?tom=la&modo=menor&p=i-VI-III-VII';

test.describe('campo harmônico', () => {
  test('?tom=la&modo=menor&p=i-VI-III-VII mostra Am, F, C e G nos compassos e o nome do tom', async ({ page }) => {
    await page.goto(AM_URL);
    await expect(page.getByTestId('tom')).toHaveText('Lá menor (Am)');
    const bars = page.getByRole('list', { name: 'Compassos' });
    await expect(bars.getByRole('button')).toHaveCount(4);
    for (const [i, chord] of ['Am', 'F', 'C', 'G'].entries()) {
      await expect(bars.getByRole('button').nth(i)).toContainText(chord);
      await expect(bars.getByRole('button', { name: `Compasso ${i + 1}: ${chord}` })).toBeVisible();
    }
  });

  test('+½ tom vai para Si♭ e o tom sobrevive ao recarregar', async ({ page }) => {
    await page.goto(AM_URL);
    await page.getByRole('button', { name: '+½ tom' }).click();
    await expect(page).toHaveURL(/tom=si-bemol/);
    await expect(page.getByTestId('tom')).toHaveText('Si♭ menor (B♭m)');
    await page.reload();
    await expect(page).toHaveURL(/tom=si-bemol/);
    await expect(page.getByTestId('tom')).toHaveText('Si♭ menor (B♭m)');
  });

  test('Tocar liga o loop sem erros e sair da página não gera erros', async ({ page }, info) => {
    test.skip(info.project.name !== 'chromium', 'áudio só verificado no Chrome');
    const errors = collectErrors(page);
    await page.goto(AM_URL);
    const play = page.getByRole('button', { name: 'Tocar' });
    await expect(play).toHaveAttribute('aria-pressed', 'false');
    await play.click();
    await expect(play).toHaveAttribute('aria-pressed', 'true');

    await page.goto('acordes/');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Dicionário de acordes');
    expect(errors).toEqual([]);
  });

  test('iPhone: tocar num acorde do campo abre o popover sem navegar', async ({ page }, info) => {
    test.skip(info.project.name !== 'iPhone 15', 'só no iPhone');
    await page.goto(AM_URL);
    const field = page.locator('[data-role="degree"]').first().locator('xpath=ancestor::ol[1]');
    await expect(field.locator('[popover]').first()).toBeAttached();
    // a URL é reescrita na forma canônica depois da hidratação: espera antes de guardar
    await expect(page).toHaveURL(/bpm=/);
    const before = page.url();

    await field.getByRole('link', { name: 'Am', exact: true }).tap();
    await expect(page.getByRole('tooltip')).toBeVisible();
    expect(page.url()).toBe(before);
  });
});

test.describe('Royal Road e 丸サ', () => {
  const card = (page: Page, id: string) => page.locator(`[data-progression="${id}"]`);

  test('o cartão da Royal Road liga à explicação e às músicas; o da 丸サ põe a de fora da playlist no fim', async ({ page }) => {
    await page.goto('campo-harmonico/');
    const royal = card(page, 'royal-road');
    await expect(royal.getByRole('link', { name: /^Entenda esta progressão\s*: Royal road/ })).toHaveAttribute(
      'href',
      `${BASE}conceitos/royal-road/`,
    );
    const songs = royal.getByRole('list', { name: 'Músicas:' });
    await expect(songs.getByRole('listitem')).toHaveText([
      /IGNITE\s+· Eir Aoi/,
      /Sign\s+· FLOW/,
      /ホタルノヒカリ - Hotarunohikari\s+· Ikimonogakari/,
      /群青 - Gunjo\s+· YOASOBI/,
    ]);
    await expect(songs.locator('[lang="ja"]')).toHaveText(['ホタルノヒカリ', '群青']);
    for (const link of await royal.getByRole('link').all()) {
      const box = (await link.boundingBox())!;
      expect(box.height).toBeGreaterThanOrEqual(44);
      expect(box.width).toBeGreaterThanOrEqual(44);
    }
    await expect(card(page, 'marusa').getByRole('listitem').last()).toContainText('Just the Two of Us');

    await songs.getByRole('link', { name: 'IGNITE' }).click();
    await expect(page).toHaveURL(new RegExp(`${BASE}musicas/eir-aoi--ignite/$`));
  });

  test('o cartão da 丸サ mostra o trecho de cada música, com o aviso da primeira metade', async ({ page }) => {
    await page.goto('campo-harmonico/');
    const items = card(page, 'marusa').getByRole('list', { name: 'Músicas:' }).getByRole('listitem');
    for (const title of ['Blue Bird', '4:00 A.M.']) {
      await expect(items.filter({ hasText: title })).toContainText('só a primeira metade da progressão');
    }
  });

  test('as páginas explicam o 7M, e a da 丸サ explica a tônica, onde a música descansa', async ({ page }) => {
    for (const id of ['royal-road', 'marusa']) {
      await page.goto(`conceitos/${id}/`);
      await expect(page.locator('.body')).toContainText('1 semitom abaixo da oitava');
    }
    await expect(page.locator('.body')).toContainText('o C seria a tônica, onde a música descansa.');
  });

  test('cartão sem conceito não tem link nem "Músicas:"; com conceito e sem música, só o link', async ({ page }) => {
    await page.goto('campo-harmonico/');
    for (const id of ['ii-v-i', 'dorico-i-vii-iv']) {
      await expect(card(page, id).getByRole('link')).toHaveText([/^Abrir no montador/]);
      await expect(card(page, id).getByText('Músicas:')).toHaveCount(0);
    }
    await expect(card(page, 'rock-i-iv-v').getByRole('link', { name: /Entenda/ })).toHaveCount(1);
    await expect(card(page, 'rock-i-iv-v').getByText('Músicas:')).toHaveCount(0);
  });

  test('os nomes em japonês têm lang="ja" nos cartões e nos conceitos', async ({ page }) => {
    for (const [id, name] of [['royal-road', '王道進行'], ['marusa', '丸サ進行']] as const) {
      await page.goto('campo-harmonico/');
      await expect(card(page, id).locator('h3 [lang="ja"]')).toHaveText(name);
      await page.goto(`conceitos/${id}/`);
      await expect(page.locator('.body [lang="ja"]').first()).toHaveText(name);
    }
  });

  for (const [id, chords] of [
    ['royal-road', ['F7M', 'G7', 'Em7', 'Am7']],
    ['marusa', ['F7M', 'E7', 'Am7', 'Gm7', 'C7']],
  ] as const) {
    test(`"Abrir na ferramenta" de ${id} abre o montador em Dó com ${chords.join(', ')}`, async ({ page }) => {
      await page.goto(`conceitos/${id}/`);
      await page.getByRole('link', { name: 'Abrir na ferramenta' }).click();
      await expect(page.getByTestId('tom')).toHaveText('Dó maior (C)');
      const bars = page.getByRole('list', { name: 'Compassos' }).getByRole('button', { name: /^Compasso/ });
      // um botão por acorde: o compasso dividido tem dois
      await expect(bars).toHaveCount(chords.length);
      const names = await bars.evaluateAll((bs) => bs.map((b) => b.getAttribute('aria-label') ?? b.textContent ?? ''));
      expect(names.join(' ').match(/[A-G]m?7M?/g)).toEqual(chords);
    });
  }

  test('sem rolagem lateral a 320 px e sem erro no console', async ({ page }) => {
    const errors = collectErrors(page);
    await page.setViewportSize({ width: 320, height: 640 });
    for (const route of [
      'conceitos/royal-road/',
      'conceitos/marusa/',
      'campo-harmonico/',
      'musicas/grover-washington-jr--just-the-two-of-us/',
    ]) {
      await page.goto(route);
      await expect(page.locator('[popover]').first()).toBeAttached();
      await page.evaluate(() => document.fonts.ready);
      const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(over, route).toBeLessThanOrEqual(0);
      const cut = await page.locator('.body table').evaluateAll((ts) => ts.filter((t) => t.scrollWidth > t.clientWidth).length);
      expect(cut, `${route}: tabela cortada`).toBe(0);
    }
    expect(errors).toEqual([]);
  });
});

test.describe('transpositor', () => {
  test('?acordes=G D Em C&semitons=2 mostra A E F♯m D e o capotraste na casa 2', async ({ page }) => {
    await page.goto('transpositor/?acordes=G%20D%20Em%20C&semitons=2');
    await expect(page.getByTestId('resultado')).toHaveText(/A\s+E\s+F♯m\s+D/);
    await expect(page.getByText('Capotraste na casa 2', { exact: true })).toBeVisible();
  });
});

test.describe('atalhos da home', () => {
  test('visita seguinte tem os atalhos para as duas ferramentas', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('sup:theme', 'sg-cherry'));
    await page.goto('./');
    const nav = page.getByRole('navigation', { name: 'Atalhos' });
    await expect(nav.getByRole('link', { name: /Campo harmônico/ })).toHaveAttribute(
      'href',
      `${BASE}campo-harmonico/`,
    );
    await expect(nav.getByRole('link', { name: /Transpositor/ })).toHaveAttribute('href', `${BASE}transpositor/`);
  });
});

test.describe('layout das páginas de ferramenta', () => {
  for (const route of ['treino/', 'diario/', 'afinador/', 'metronomo/', 'campo-harmonico/', 'ciclo-das-quintas/', 'transpositor/', 'gerador-de-riff/', 'ouvido/', 'treinador-de-notas/']) {
    test(`${route}: .tool-switch cabe na largura da tela`, async ({ page }) => {
      await page.goto(route);
      const box = await page.locator('.tool-switch').boundingBox();
      const width = page.viewportSize()!.width;
      expect(box).not.toBeNull();
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(width);
      for (const link of await page.locator('.tool-switch a').all()) {
        const b = (await link.boundingBox())!;
        expect(b.x + b.width).toBeLessThanOrEqual(width);
        expect(b.height).toBeGreaterThanOrEqual(44);
      }
    });
  }

  for (const route of ['treino/', 'diario/', 'campo-harmonico/', 'ciclo-das-quintas/', 'transpositor/', 'gerador-de-riff/']) {
    test(`${route}: a aba Ferramentas do menu fica marcada`, async ({ page }) => {
      await page.goto(route);
      await expect(page.getByRole('navigation', { name: 'Principal' }).locator('[aria-current="page"]')).toHaveText(
        /Ferramentas/,
      );
    });
  }
});
