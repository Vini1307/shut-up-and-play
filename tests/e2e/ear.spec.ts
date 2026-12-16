import { expect, test, type Page } from '@playwright/test';

// O treinador com o microfone falso fica em ear-mic.spec.ts: launchOptions valem para o arquivo todo.
const BASE = '/shut-up-and-play/';
const EAR = 'ouvido/';
const NOTES = 'treinador-de-notas/';
const ISLAND = { [EAR]: 'EarTrainer', [NOTES]: 'NoteTrainer' } as const;

/** Abre a página e espera a ilha hidratar (o Astro tira o `ssr`): clique antes disso se perde. */
async function openHydrated(page: Page, route: typeof EAR | typeof NOTES, query = '') {
  await page.goto(`${route}${query}`);
  await expect(page.locator(`astro-island[component-export="${ISLAND[route]}"]`)).not.toHaveAttribute('ssr', /.*/);
}

async function expectNoSideScroll(page: Page) {
  await page.evaluate(() => document.fonts.ready);
  const m = await page.evaluate(() => ({
    vw: document.documentElement.clientWidth,
    pageWidth: document.documentElement.scrollWidth,
  }));
  expect(m.pageWidth).toBeLessThanOrEqual(m.vw);
}

test.describe('sem JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  for (const { route, h1, notice, text } of [
    {
      route: EAR,
      h1: 'Treino de ouvido',
      notice: 'O treino de ouvido precisa de JavaScript',
      text: 'ele não grava nada e não conta para a trilha',
    },
    {
      route: NOTES,
      h1: 'Treinador de notas',
      notice: 'O treinador de notas precisa de JavaScript',
      text: 'não sabe em qual corda você tocou',
    },
  ]) {
    test(`/${route}: h1, textos e o aviso`, async ({ page }) => {
      await page.goto(route);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(h1);
      // getByText ignora o que está dentro de <noscript>
      const warning = page.locator('section.tool noscript p');
      await expect(warning).toBeVisible();
      await expect(warning).toContainText(notice);
      await expect(page.getByText(text)).toBeVisible();
      for (const name of ['Como usar', 'Dica', 'Teoria para iniciante', 'Erro comum', 'Veja também']) {
        await expect(page.getByRole('heading', { level: 2, name, exact: true })).toBeVisible();
      }
    });
  }

  test('/ouvido/: a dica não perde os espaços em volta dos links', async ({ page }) => {
    await page.goto(EAR);
    const tip = page.getByRole('region', { name: 'Dica' });
    const text = await tip.evaluate((el) => el.textContent!.replace(/\s+/g, ' '));
    expect(text).toContain('A quinta justa sobe da 1ª');
    expect(text).toContain('A oitava é o salto');
    expect(text).toContain('dos 12 intervalos tem');
  });

  test('/ouvido/ leva à seção Ouvido de cada nível publicado', async ({ page }) => {
    await page.goto(EAR);
    const links = page.locator('[data-trail-links] a');
    const hrefs = await links.evaluateAll((as) => as.map((a) => a.getAttribute('href')));
    expect(hrefs).toEqual([0, 1, 2, 3, 4, 5, 6, 7].map((n) => `${BASE}trilha/${n}/#trilha-ouvido`));
    for (const href of hrefs) {
      await page.goto(href!);
      await expect(page.locator('#trilha-ouvido')).toHaveText('Ouvido');
    }
  });
});

test.describe('/ouvido/', () => {
  test('Acordes e "Maior, menor e 7" mudam a URL; recarregar mantém a escolha', async ({ page }) => {
    await openHydrated(page, EAR);
    await page.getByRole('button', { name: 'Acordes', exact: true }).click();
    await expect(page).toHaveURL(/\/ouvido\/\?modo=acordes$/);
    await page.getByRole('button', { name: 'Maior, menor e 7' }).click();
    await expect(page).toHaveURL(/\/ouvido\/\?modo=acordes&itens=maior,menor,7$/);
    await page.reload();
    await expect(page.getByRole('button', { name: 'Maior, menor e 7' })).toHaveAttribute('aria-pressed', 'true');
  });

  test('uma rodada inteira pelo teclado chega ao resultado e não grava nada', async ({ page }, info) => {
    test.skip(info.project.name !== 'chromium', 'quiz longo com som: só no Chrome');
    await openHydrated(page, EAR, '?modo=acordes&itens=maior,menor,7');
    const stored = () => page.evaluate(() => JSON.stringify(Object.entries(localStorage).sort()));
    const before = await stored();
    await page.getByRole('button', { name: 'Começar rodada' }).focus();
    await page.keyboard.press('Enter');
    for (let i = 1; i <= 10; i++) {
      await expect(page.getByText(`Pergunta ${i} de 10`)).toBeVisible();
      // as opções liberam quando o som carrega
      const options = page.locator('section.tool ul li button');
      await expect(options).toHaveCount(3);
      await expect(options.first()).toBeEnabled();
      await page.keyboard.press('1');
      await expect(page.getByRole('button', { name: i < 10 ? 'Próxima' : 'Ver resultado' })).toBeFocused();
      await page.keyboard.press('Enter');
    }
    await expect(page.getByText(/^Você acertou \d+ de 10$/)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Nova rodada' })).toBeFocused();
    expect(await stored()).toBe(before);
  });

  test('trocar de opção cala o som: o que tocava e a nota agendada', async ({ page }, info) => {
    test.skip(info.project.name !== 'chromium', 'mede a saída de áudio: só no Chrome');
    // um medidor ao lado de tudo o que vai para a saída, e o início de cada fonte agendada
    await page.addInitScript(() => {
      const w = window as unknown as { meter?: AnalyserNode; starts: number[] };
      w.starts = [];
      const connect = AudioNode.prototype.connect as (this: AudioNode, ...a: unknown[]) => unknown;
      AudioNode.prototype.connect = function (this: AudioNode, ...args: unknown[]) {
        if (args[0] instanceof AudioDestinationNode) {
          w.meter ??= new AnalyserNode(this.context as AudioContext, { fftSize: 2048 });
          connect.call(this, w.meter);
        }
        return connect.apply(this, args);
      } as typeof AudioNode.prototype.connect;
      const start = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function (when = 0, ...rest) {
        // o Tone liga uma fonte de silêncio constante, sem hora marcada
        if (when > 0) w.starts.push(when);
        return start.call(this, when, ...rest);
      };
    });
    /** Maior pico na saída entre os instantes `from` e `to` (s) do relógio do áudio. */
    const peak = (from: number, to: number) =>
      page.evaluate(
        ([a, b]) =>
          new Promise<number>((resolve) => {
            const { meter } = window as unknown as { meter: AnalyserNode };
            const buf = new Float32Array(meter.fftSize);
            let max = 0;
            const id = setInterval(() => {
              const t = meter.context.currentTime;
              if (t >= b!) {
                clearInterval(id);
                resolve(max);
              } else if (t >= a!) {
                meter.getFloatTimeDomainData(buf);
                for (const x of buf) max = Math.max(max, Math.abs(x));
              }
            }, 10);
          }),
        [from, to],
      );
    const starts = () => page.evaluate(() => (window as unknown as { starts: number[] }).starts);
    const round = async () => {
      const n = (await starts()).length;
      await page.getByRole('button', { name: 'Começar rodada' }).click();
      // a cada quadro: o `expect.poll` espaça as tentativas e perderia a janela de 0,7 s
      await page.waitForFunction((k) => (window as unknown as { starts: number[] }).starts.length === k, n + 2);
      return (await starts()).slice(-2) as [number, number];
    };

    await openHydrated(page, EAR);
    const [, heard] = await round();
    // controle: sem mexer em nada, a segunda nota chega à saída
    expect(await peak(heard + 0.1, heard + 0.4)).toBeGreaterThan(0.01);

    await page.getByRole('button', { name: 'Descendo' }).click();
    const [, scheduled] = await round();
    await page.getByRole('button', { name: 'Subindo' }).click();
    const now = await page.evaluate(() => (window as unknown as { meter: AnalyserNode }).meter.context.currentTime);
    expect(now).toBeLessThan(scheduled); // trocou antes de ela começar
    expect(await peak(now + 0.15, scheduled + 0.8)).toBeLessThan(0.0001);
  });

  test('o CSS da ilha e da rodada chega no build', async ({ page }) => {
    await openHydrated(page, EAR);
    const group = page.getByRole('group', { name: 'Conjuntos' });
    expect(await group.evaluate((el) => getComputedStyle(el).display)).toBe('flex');
    // composto do ScaleExplorer
    expect((await group.getByRole('button').first().boundingBox())!.height).toBeGreaterThanOrEqual(44);
    // do QuizRunner, filho da ilha
    await page.getByRole('button', { name: 'Começar rodada' }).click();
    const list = page.locator('section.tool ul');
    expect(await list.evaluate((el) => getComputedStyle(el).display)).toBe('grid');
    expect((await list.getByRole('button').first().boundingBox())!.height).toBeGreaterThanOrEqual(44);
  });
});

test.describe('/treinador-de-notas/ sem microfone', () => {
  test('o CSS da ilha chega no build', async ({ page }) => {
    await openHydrated(page, NOTES);
    const group = page.getByRole('group', { name: 'Tempo por nota' });
    expect(await group.evaluate((el) => getComputedStyle(el).display)).toBe('flex');
    const start = page.getByRole('button', { name: 'Ativar microfone e começar' });
    // .stage, do próprio NoteTrainer, e o botão, composto do QuizRunner
    expect(await start.evaluate((el) => getComputedStyle(el.parentElement!).display)).toBe('grid');
    expect((await start.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    expect(await start.evaluate((el) => getComputedStyle(el).borderTopWidth)).toBe('0px');
  });

  test('microfone negado mostra a mensagem e "Tentar de novo"', async ({ page }) => {
    await page.addInitScript(() => {
      navigator.mediaDevices.getUserMedia = () =>
        Promise.reject(new DOMException('Permission denied', 'NotAllowedError'));
    });
    await openHydrated(page, NOTES);
    await page.getByRole('button', { name: 'Ativar microfone e começar' }).click();
    await expect(page.getByRole('alert')).toContainText('O navegador bloqueou o microfone');
    await expect(page.getByRole('button', { name: 'Tentar de novo' })).toBeVisible();
  });
});

for (const route of [EAR, NOTES] as const) {
  test(`"Ferramentas" e a própria página ficam marcadas em /${route}`, async ({ page }) => {
    await page.goto(route);
    await expect(page.getByRole('navigation', { name: 'Principal' }).locator('[aria-current="page"]')).toHaveText(
      /Ferramentas/,
    );
    await expect(page.locator('.tool-switch [aria-current="page"]')).toHaveAttribute('href', `${BASE}${route}`);
  });
}

test.describe('ligações para as duas páginas', () => {
  test('a página do intervalo abre o treino com ele e a quinta justa', async ({ page }) => {
    const link = page.getByRole('link', { name: 'Treinar este intervalo de ouvido' });
    // na quinta justa, com a oitava: é o padrão, sem query
    await page.goto('intervalos/quinta-justa/');
    await expect(link).toHaveAttribute('href', `${BASE}ouvido/`);
    await page.goto('intervalos/terca-menor/');
    await expect(link).toHaveAttribute('href', `${BASE}ouvido/?itens=terca-menor,quinta-justa`);
    await link.click();
    await expect(page).toHaveURL(/\/ouvido\/\?itens=terca-menor,quinta-justa$/);
    await page.getByText('Escolher um por um').click();
    const chosen = page.getByRole('group', { name: 'Escolher um por um' }).locator('[aria-pressed="true"]');
    await expect(chosen).toHaveCount(2);
  });

  test('o afinador, os conceitos e a home levam a elas', async ({ page }) => {
    await page.goto('afinador/');
    await expect(
      page.getByRole('region', { name: 'Veja também' }).getByRole('link', { name: 'Treinador de notas' }),
    ).toHaveAttribute('href', `${BASE}${NOTES}`);
    for (const id of ['notas-nas-cordas-6-e-5', 'notas-naturais-e-semitons']) {
      await page.goto(`conceitos/${id}/`);
      await expect(page.getByRole('link', { name: 'Abrir na ferramenta' })).toHaveAttribute('href', `${BASE}${NOTES}`);
    }
    await page.goto('./');
    const nav = page.getByRole('navigation', { name: 'Atalhos' });
    await expect(nav.getByRole('link', { name: /Treino de ouvido/ })).toHaveAttribute('href', `${BASE}${EAR}`);
    await expect(nav.getByRole('link', { name: /Treinador de notas/ })).toHaveAttribute('href', `${BASE}${NOTES}`);
  });
});

test.describe('a 320 px', () => {
  test.use({ viewport: { width: 320, height: 640 } });

  test('/ouvido/ com os 12 intervalos, na escolha e na pergunta, sem rolagem horizontal', async ({ page }) => {
    await openHydrated(page, EAR);
    await page.getByRole('button', { name: 'Todos', exact: true }).click();
    await page.getByText('Escolher um por um').click();
    await expect(page.getByRole('group', { name: 'Escolher um por um' }).getByRole('button')).toHaveCount(12);
    await expectNoSideScroll(page);
    await page.getByRole('button', { name: 'Começar rodada' }).click();
    await expect(page.getByText('Pergunta 1 de 10')).toBeVisible();
    await expect(page.locator('section.tool ul li button')).toHaveCount(12);
    await expectNoSideScroll(page);
  });

  test('/treinador-de-notas/ sem rolagem horizontal', async ({ page }) => {
    await openHydrated(page, NOTES);
    await expectNoSideScroll(page);
  });
});
