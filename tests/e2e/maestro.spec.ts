import { expect, test, type Page } from './muted';
import path from 'node:path';

const MJPEG = path.resolve(import.meta.dirname, '../fixtures/maestro/duas-maos.mjpeg');
const URL_DO_MAIOR = 'campo-harmonico/?tom=do&modo=maior&p=ii7-V7-I7M';

// launchOptions não pode ficar dentro de describe. Valem para o arquivo todo; só o Chrome as lê.
test.use({
  launchOptions: {
    args: [
      '--mute-audio',
      '--use-fake-ui-for-media-stream',
      '--use-fake-device-for-media-stream',
      `--use-file-for-fake-video-capture=${MJPEG}`,
    ],
  },
});

/** Erros de console e exceções não tratadas da página. */
function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

function collectRequests(page: Page): string[] {
  const urls: string[] = [];
  page.on('request', (r) => urls.push(r.url()));
  return urls;
}
const HEAVY = /\.(wasm|task)(\?|$)|vision_wasm|vision_bundle/;

const panel = (page: Page) => page.getByTestId('maestro');

async function openPanel(page: Page, route = URL_DO_MAIOR) {
  await page.goto(route);
  await panel(page).locator('summary').click();
  await expect(panel(page).getByRole('button', { name: 'Ativar câmera' })).toBeVisible();
}

const overflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test.describe('Modo Maestro sem câmera', () => {
  test('sem ativar, nenhum pedido ao reconhecedor nem ao modelo', async ({ page }) => {
    const errors = collectErrors(page);
    const urls = collectRequests(page);
    await openPanel(page);
    await expect(panel(page).getByText('A imagem da câmera é analisada no seu aparelho e não sai dele.')).toBeVisible();
    await page.waitForLoadState('networkidle');
    expect(urls.filter((u) => HEAVY.test(u))).toEqual([]);
    expect(errors).toEqual([]);
  });

  test('câmera negada mostra a mensagem, nada é baixado e o montador segue tocando', async ({ page }) => {
    const urls = collectRequests(page);
    await page.addInitScript(() => {
      navigator.mediaDevices.getUserMedia = () =>
        Promise.reject(new DOMException('Permission denied', 'NotAllowedError'));
    });
    await openPanel(page);
    await panel(page).getByRole('button', { name: 'Ativar câmera' }).click();
    await expect(panel(page).getByRole('status')).toContainText('O navegador bloqueou a câmera');
    await expect(panel(page).getByRole('button', { name: 'Tentar de novo' })).toBeVisible();
    expect(urls.filter((u) => HEAVY.test(u))).toEqual([]);

    const play = page.getByRole('button', { name: 'Tocar', exact: true });
    await play.click();
    await expect(play).toHaveAttribute('aria-pressed', 'true');
    await page.waitForTimeout(500);
    await expect(play).toHaveAttribute('aria-pressed', 'true');
  });

  test('a 320 px: sem rolagem lateral, toque de 44 px, e os desenhos têm o CSS no build', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await openPanel(page);
    await page.evaluate(() => document.fonts.ready);
    expect(await overflow(page)).toBeLessThanOrEqual(0);
    for (const target of [panel(page).locator('summary'), panel(page).getByRole('button', { name: 'Ativar câmera' })]) {
      const box = (await target.boundingBox())!;
      expect(box.height).toBeGreaterThanOrEqual(44);
      expect(box.width).toBeGreaterThanOrEqual(44);
    }
    const hand = panel(page).locator('li svg').first();
    expect((await hand.boundingBox())!.width).toBeLessThan(100);
    const fills = await hand.locator('rect').evaluateAll((rs) => rs.map((r) => getComputedStyle(r).fill));
    expect(new Set(fills).size).toBeGreaterThan(1); // dedo levantado × dobrado
  });
});

test('a licença do MediaPipe está no site e nos créditos', async ({ page }) => {
  await page.goto('creditos/');
  for (const name of ['MediaPipe Tasks Vision', 'Hand Landmarker']) {
    const row = page.locator('.row').filter({ hasText: name });
    const href = (await row.getByRole('link', { name: 'Apache 2.0' }).getAttribute('href'))!;
    const res = await page.request.get(href);
    expect(res.ok()).toBe(true);
    expect(await res.text()).toContain('Apache License');
  }
});

test.describe('Modo Maestro com câmera falsa e o modelo de verdade (Chrome)', () => {
  test.beforeEach(({}, info) => {
    test.skip(info.project.name !== 'chromium', 'vídeo falso só no Chrome');
    // sem placa de vídeo o navegador a imita no processador: cada detecção é lenta
    test.setTimeout(120_000);
  });

  /** Guarda as faixas de câmera que a página pegou, para conferir se foram soltas. */
  const spyTracks = (page: Page) =>
    page.addInitScript(() => {
      const w = window as unknown as { tracks: MediaStreamTrack[] };
      w.tracks = [];
      const original = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
      navigator.mediaDevices.getUserMedia = async (c) => {
        const s = await original(c);
        w.tracks.push(...s.getTracks());
        return s;
      };
    });
  const trackStates = (page: Page) =>
    page.evaluate(() => (window as unknown as { tracks: MediaStreamTrack[] }).tracks.map((t) => t.readyState));

  test('ativar toca Dm7 em Dó maior, nada sai do domínio, e parar solta a câmera', async ({ page, baseURL }) => {
    const urls = collectRequests(page);
    const crashes: string[] = [];
    page.on('pageerror', (e) => crashes.push(e.message));
    await spyTracks(page);
    await openPanel(page);
    await panel(page).getByRole('button', { name: 'Ativar câmera' }).click();
    const chord = panel(page).getByTestId('maestro-acorde');
    await expect(chord).toHaveText('Dm7', { timeout: 90_000 });
    await expect(panel(page).getByText('tétrade (4 notas)')).toBeVisible();
    await expect(panel(page).getByRole('img', { name: /^Diagrama de Dm7/ })).toBeVisible();
    await expect(panel(page).getByTestId('maestro-guia')).toContainText('Próximo: G7');
    await expect(panel(page).getByRole('status')).toContainText('Câmera ligada');
    expect(await trackStates(page)).toEqual(['live']);
    await expect(panel(page).getByRole('alert')).toHaveCount(0); // o áudio carregou

    // o reconhecedor e o modelo vieram do próprio site, uma vez cada, e nada foi a outro domínio
    const origin = new URL(baseURL!).origin;
    expect(urls.filter((u) => !u.startsWith(origin) && !u.startsWith('blob:') && !u.startsWith('data:'))).toEqual([]);
    for (const file of [/\.wasm$/, /\.task$/]) {
      expect(urls.filter((u) => u.startsWith(origin) && file.test(new URL(u).pathname))).toHaveLength(1);
    }

    await page.setViewportSize({ width: 320, height: 640 });
    expect(await overflow(page)).toBeLessThanOrEqual(0);

    await panel(page).getByRole('button', { name: 'Parar câmera' }).click();
    await expect(panel(page).getByRole('button', { name: 'Ativar câmera' })).toBeVisible();
    expect(await trackStates(page)).toEqual(['ended']);
    expect(crashes).toEqual([]);
  });

  test('placa de vídeo sem textura de 32 bits: o reconhecedor usa o processador e toca Dm7', async ({ page }) => {
    // com essa falta, a versão de GPU ligaria e nunca acharia mãos; tocar Dm7 prova a de processador
    await page.addInitScript(() => {
      const proto = WebGL2RenderingContext.prototype;
      const original = proto.getExtension as (name: string) => unknown;
      proto.getExtension = function (this: WebGL2RenderingContext, name: string) {
        return name === 'EXT_color_buffer_float' ? null : original.call(this, name);
      } as typeof proto.getExtension;
    });
    const logs: string[] = [];
    page.on('console', (m) => logs.push(m.text()));
    await openPanel(page);
    await panel(page).getByRole('button', { name: 'Ativar câmera' }).click();
    await expect(panel(page).getByTestId('maestro-acorde')).toHaveText('Dm7', { timeout: 90_000 });
    // a biblioteca avisa ao ligar o TensorFlow Lite no processador
    expect(logs.join('\n')).toContain('delegate for CPU');
  });

  test('a placa de vídeo reinicia no meio: câmera solta, mensagem, e "Tentar de novo" volta a tocar', async ({ page }) => {
    await spyTracks(page);
    await page.addInitScript(() => {
      const w = window as unknown as { gls: Set<WebGL2RenderingContext> };
      w.gls = new Set();
      const proto = HTMLCanvasElement.prototype;
      const original = proto.getContext as (...a: unknown[]) => unknown;
      proto.getContext = function (this: HTMLCanvasElement, ...a: unknown[]) {
        const ctx = original.apply(this, a);
        if (ctx instanceof WebGL2RenderingContext) w.gls.add(ctx);
        return ctx;
      } as typeof proto.getContext;
    });
    await openPanel(page);
    await panel(page).getByRole('button', { name: 'Ativar câmera' }).click();
    const chord = panel(page).getByTestId('maestro-acorde');
    await expect(chord).toHaveText('Dm7', { timeout: 90_000 });
    await page.evaluate(() => {
      for (const gl of (window as unknown as { gls: Set<WebGL2RenderingContext> }).gls) {
        if (!gl.isContextLost()) gl.getExtension('WEBGL_lose_context')?.loseContext();
      }
    });
    await expect(panel(page).getByRole('status')).toContainText('Tente de novo');
    expect(await trackStates(page)).toEqual(['ended']);
    await panel(page).getByRole('button', { name: 'Tentar de novo' }).click();
    await expect(chord).toHaveText('Dm7', { timeout: 90_000 });
  });

  test('cancelar durante o download: a câmera é solta e nada liga depois', async ({ page }) => {
    await spyTracks(page);
    let release!: () => void;
    const held = new Promise<void>((r) => (release = r));
    await page.route(/\.task$/, async (route) => {
      await held;
      await route.continue().catch(() => undefined);
    });
    await openPanel(page);
    await panel(page).getByRole('button', { name: 'Ativar câmera' }).click();
    await expect(panel(page).getByRole('status')).toContainText('Baixando');
    expect(await trackStates(page)).toEqual(['live']);
    await panel(page).getByRole('button', { name: 'Cancelar' }).click();
    expect(await trackStates(page)).toEqual(['ended']);
    release();
    await page.waitForTimeout(2000);
    await expect(panel(page).getByRole('button', { name: 'Ativar câmera' })).toBeVisible();
    await expect(panel(page).getByTestId('maestro-acorde')).toHaveCount(0);
  });

  test('download que falha: mensagem, câmera solta e "Tentar de novo" funciona', async ({ page }) => {
    await spyTracks(page);
    await page.route(/\.task$/, (route) => route.abort(), { times: 1 });
    await openPanel(page);
    await panel(page).getByRole('button', { name: 'Ativar câmera' }).click();
    await expect(panel(page).getByRole('status')).toContainText('O download falhou');
    expect(await trackStates(page)).toEqual(['ended']);
    await panel(page).getByRole('button', { name: 'Tentar de novo' }).click();
    await expect(panel(page).getByTestId('maestro-acorde')).toHaveText('Dm7', { timeout: 90_000 });
  });
});
