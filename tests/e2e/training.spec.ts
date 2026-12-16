import { expect, test, type Page } from '@playwright/test';

// sem nada salvo, o treino de 15 min é: aquecimento 3, acordes 5, técnica 5 e ouvido 2 (nível 0)
const NOON = new Date('2026-12-16T12:00:00');
const MIN = 60_000;

/** Erros de console e exceções não tratadas da página. */
function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const time = (page: Page) => page.getByRole('timer');

async function start(page: Page, minutes = '15 min') {
  await page.goto('treino/');
  await button(page, minutes).click();
  await button(page, 'Começar o treino').click();
  await expect(button(page, 'Pausar')).toBeVisible();
}

/** Deixa salvo um treino aberto que começa por este bloco. */
const openAt = (page: Page, block: Record<string, unknown>) =>
  page.addInitScript((first) => {
    localStorage.setItem(
      'sup:training:v1',
      JSON.stringify({
        session: {
          minutes: 15,
          blocks: [first, { kind: 'ouvido', seconds: 120, level: 0, quizId: 'n0-ouvido' }],
          index: 0,
          elapsedMs: 0,
          trainedMs: 0,
          done: [],
          startedAt: new Date().toISOString(),
        },
        history: [],
        bpm: {},
      }),
    );
  }, block);
/** A música com a ficha mais comprida: artista longo e outra afinação. */
const LONG_SONG = { kind: 'musica', seconds: 300, level: 3, songId: 'stevie-ray-vaughan--pride-and-joy' };

test('um treino de 15 minutos inteiro, do começo ao "Treino feito"', async ({ page }) => {
  const errors = collectErrors(page);
  await page.clock.install({ time: NOON });
  await start(page);
  await expect(page.getByText('Bloco 1 de 4: Aquecimento')).toBeVisible();
  for (const [ms, title] of [
    [3 * MIN, 'Bloco 2 de 4: Acordes & Ritmo'],
    [5 * MIN, 'Bloco 3 de 4: Técnica'],
    [5 * MIN, 'Bloco 4 de 4: Ouvido'],
  ] as const) {
    await page.clock.fastForward(ms + 1000);
    await expect(page.getByText(title, { exact: true })).toBeVisible();
  }
  await page.clock.fastForward(2 * MIN + 1000);
  await expect(time(page)).toHaveText('0:00');
  await expect(page.getByRole('status').filter({ hasText: 'O tempo do treino acabou.' })).toBeVisible();
  await button(page, 'Encerrar treino').click();
  await expect(page.getByRole('heading', { name: 'Treino feito' })).toBeVisible();
  await expect(page.getByText('15 minutos', { exact: true })).toBeVisible();
  await expect(page.getByText('1 dia de treino', { exact: true })).toBeVisible();

  // marcar um critério aqui vale na trilha
  await button(page, 'Consegui hoje').first().click();
  await page.goto('trilha/0/');
  await expect(page.locator('[data-criterion="n0-acordes-ritmo"]').getByRole('button')).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  expect(errors).toEqual([]);
});

test('recarregar no meio: volta no mesmo bloco, parado, e continua do mesmo tempo', async ({ page }) => {
  await page.clock.install({ time: NOON });
  await start(page);
  await button(page, 'Próximo bloco').click();
  await page.clock.pauseAt(new Date(NOON.getTime() + 2 * MIN));
  const left = (await time(page).textContent())!;
  expect(left).not.toBe('5:00');
  await page.reload();
  await page.clock.runFor(10 * MIN);
  await expect(page.getByText(`Faltam ${left} neste bloco.`)).toBeVisible();
  await button(page, 'Continuar o treino').click();
  await expect(page.getByText('Bloco 2 de 4: Acordes & Ritmo', { exact: true })).toBeVisible();
  await expect(time(page)).toHaveText(left);
});

test('pausar às 22h e continuar às 8h: fecha o treino de ontem, e o de hoje soma o segundo dia', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-16T22:00:00') });
  await start(page);
  await page.clock.fastForward(3 * MIN + 1000);
  await expect(page.getByText('Bloco 2 de 4: Acordes & Ritmo', { exact: true })).toBeVisible();
  await button(page, 'Pausar').click();
  await page.clock.fastForward(10 * 60 * MIN);
  await button(page, 'Continuar').click();
  await expect(page.getByRole('status').filter({ hasText: 'era de outro dia e foi encerrado' })).toBeInViewport({
    ratio: 1,
  });
  await expect(page.getByRole('heading', { name: 'Quanto tempo você tem hoje?' })).toBeFocused();

  await button(page, 'Começar o treino').click();
  await page.clock.fastForward(3 * MIN + 1000);
  await expect(page.getByText('Bloco 2 de 4: Acordes & Ritmo', { exact: true })).toBeVisible();
  await button(page, 'Encerrar treino').click();
  await button(page, 'Encerrar agora').click();
  await expect(page.getByText('2 dias seguidos', { exact: true })).toBeVisible();
});

test('metrônomo liga, muda de BPM e desliga na troca de bloco; sair da página para o som', async ({ page }, info) => {
  test.skip(info.project.name !== 'chromium', 'áudio só verificado no Chrome');
  const errors = collectErrors(page);
  // cada clique do metrônomo é um oscilador que começa
  await page.addInitScript(() => {
    const w = window as unknown as { clicks: number };
    w.clicks = 0;
    const start = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (...args) {
      w.clicks++;
      return start.apply(this, args);
    };
  });
  const clicks = () => page.evaluate(() => (window as unknown as { clicks: number }).clicks);
  await start(page);
  await expect(page.getByTestId('bpm')).toHaveText('54');
  await button(page, 'Ligar metrônomo').click();
  await expect(button(page, 'Desligar metrônomo')).toBeVisible();
  await button(page, '3 limpas: +4').click();
  await expect(page.getByTestId('bpm')).toHaveText('58');
  await page.waitForTimeout(1600); // prazo do start(): o aviso apareceria dentro dele
  await expect(page.getByRole('alert')).toHaveText('');
  await expect(page).toHaveURL(/\/treino\/$/);

  await button(page, 'Próximo bloco').click();
  await expect(button(page, 'Ligar metrônomo')).toBeVisible();
  await button(page, 'Ligar metrônomo').click();
  await expect(button(page, 'Desligar metrônomo')).toBeVisible();

  // a página some (como ao ir para o cache do botão Voltar): nenhum clique novo
  await expect.poll(clicks).toBeGreaterThan(3);
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true })));
  await expect(button(page, 'Ligar metrônomo')).toBeVisible();
  const atExit = await clicks();
  await page.waitForTimeout(2500);
  expect(await clicks()).toBe(atExit);

  await button(page, 'Ligar metrônomo').click();
  await expect(button(page, 'Desligar metrônomo')).toBeVisible();
  await page.getByRole('link', { name: 'Shut Up & Play: início' }).click();
  await expect(page.getByRole('link', { name: 'Treino de hoje', exact: true })).toBeVisible();
  // voltar: o som não volta sozinho, e o treino está no mesmo bloco
  await page.goBack();
  await expect(button(page, 'Desligar metrônomo')).toHaveCount(0);
  await expect(page.getByText(/Bloco 2 de 4: Acordes & Ritmo/)).toBeVisible();
  expect(errors).toEqual([]);
});

test('duas abas: encerrar numa tira o treino da outra, que não grava por cima', async ({ page, context }) => {
  await start(page);
  const other = await context.newPage();
  await other.goto('treino/');
  await button(other, 'Continuar o treino').click();
  await expect(button(page, 'Continuar')).toBeVisible(); // a primeira parou
  await button(other, 'Encerrar treino').click();
  await button(other, 'Encerrar agora').click();
  await expect(page.getByRole('heading', { name: 'Quanto tempo você tem hoje?' })).toBeVisible();
  await page.reload();
  await expect(button(page, 'Começar o treino')).toBeVisible();
});

test('o quiz embutido tem o CSS dele no build', async ({ page }) => {
  await start(page);
  for (let i = 0; i < 3; i++) await button(page, 'Próximo bloco').click();
  const round = button(page, 'Começar rodada');
  await expect(round).toBeVisible();
  expect((await round.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await round.click();
  await expect(page.getByText('Pergunta 1 de 10')).toBeVisible();
  await expect(page.getByRole('main').locator('ul button').first()).toHaveCSS('display', 'flex');
});

test.describe('celular de 390×844', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('objetivo, tempo, pausa e BPM cabem sem rolar, mesmo com o objetivo mais longo', async ({ page }) => {
    await openAt(page, { kind: 'tecnica', seconds: 600, level: 4, drillId: 'n4-tecnica-pentatonica-tres-tons' });
    await page.goto('treino/');
    await button(page, 'Continuar o treino').click();
    await page.evaluate(() => document.fonts.ready);
    const nav = (await page.getByRole('navigation', { name: 'Principal' }).boundingBox())!;
    for (const part of [
      page.getByRole('heading', { name: /Pentatônica menor em 3 tons/ }),
      time(page),
      button(page, 'Pausar'),
      page.getByTestId('bpm'),
      button(page, 'Ligar metrônomo'),
      button(page, '3 limpas: +4'),
    ]) {
      const box = (await part.boundingBox())!;
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.y + box.height).toBeLessThanOrEqual(nav.y);
    }
    expect(await page.evaluate(() => scrollY)).toBe(0);
  });

  test('música: título, trecho, afinação, tempo e pausa cabem sem rolar', async ({ page }) => {
    await openAt(page, LONG_SONG);
    await page.goto('treino/');
    await button(page, 'Continuar o treino').click();
    await page.evaluate(() => document.fonts.ready);
    const nav = (await page.getByRole('navigation', { name: 'Principal' }).boundingBox())!;
    for (const part of [
      page.getByRole('heading', { name: 'Pride and Joy' }),
      page.getByText('ritmo do verso, simplificado', { exact: true }),
      page.getByText('Afinação: Meio tom abaixo (E♭)'),
      time(page),
      button(page, 'Pausar'),
    ]) {
      const box = (await part.boundingBox())!;
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.y + box.height).toBeLessThanOrEqual(nav.y);
    }
  });
});

test.describe('tela de 320 px', () => {
  test.use({ viewport: { width: 320, height: 640 } });

  const noSideScroll = async (page: Page) =>
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
    ).toBeLessThanOrEqual(0);

  test('escolha, todos os blocos de 60 min e o fim não rolam para o lado', async ({ page }) => {
    await page.clock.install({ time: NOON });
    await page.goto('treino/');
    await button(page, '60 min').click();
    await page.evaluate(() => document.fonts.ready);
    await noSideScroll(page);
    await button(page, 'Começar o treino').click();
    for (let i = 1; i <= 6; i++) {
      await expect(page.getByText(new RegExp(`^Bloco ${i} de 6:`)).first()).toBeVisible();
      await noSideScroll(page);
      if (i < 6) await button(page, 'Próximo bloco').click();
    }
    await page.clock.fastForward(5 * MIN + 1000);
    await button(page, 'Encerrar treino').click();
    await expect(page.getByRole('heading', { name: 'Treino feito' })).toBeVisible();
    await noSideScroll(page);
  });

  test('música com outra afinação não rola para o lado, e o link dela abre em outra aba', async ({ page }) => {
    await openAt(page, LONG_SONG);
    await page.goto('treino/');
    await button(page, 'Continuar o treino').click();
    await page.evaluate(() => document.fonts.ready);
    await noSideScroll(page);
    const link = page.getByRole('link', { name: 'Ver como é a afinação (abre em outra aba)' });
    expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    const popup = page.waitForEvent('popup');
    await link.click();
    await expect((await popup).getByRole('heading', { level: 1 })).toContainText('Meio tom abaixo');
    await expect(button(page, 'Pausar')).toBeVisible();
  });

  test('botões e links do treino têm pelo menos 44 px de altura', async ({ page }) => {
    await start(page);
    for (const el of await page.getByRole('main').locator('button, a').all()) {
      if (!(await el.isVisible())) continue;
      expect((await el.boundingBox())!.height, (await el.textContent())!).toBeGreaterThanOrEqual(44);
    }
  });
});
