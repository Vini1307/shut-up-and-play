import { url } from '../lib/url';

const HOUR_MS = 3_600_000;

function whenIdle(fn: () => void): void {
  if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(() => fn(), { timeout: 10_000 });
  else setTimeout(fn, 3000);
}

async function register(container: ServiceWorkerContainer): Promise<void> {
  // quem abriu a página sem service worker precisa pedir para ela ser guardada
  const uncontrolled = !container.controller;
  // sem o tipo `undefined` do DOM: navegador com o registro bloqueado pode devolver nada
  const reg = (await container.register(url('sw.js'), { scope: url('/'), updateViaCache: 'none' })) as
    | ServiceWorkerRegistration
    | undefined;
  if (!reg) return;
  // O navegador já procura versão nova a cada página aberta. Isto é para o aplicativo que fica dias aberto.
  let checked = Date.now();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || Date.now() - checked < HOUR_MS) return;
    checked = Date.now();
    reg.update().catch(() => undefined);
  });
  if (uncontrolled) (await container.ready).active?.postMessage('sup:save-page');
}

/**
 * Registra o service worker depois de a página carregar e ficar ociosa: o pré-carregamento não
 * disputa a rede com ela. Com economia de dados ligada, não registra.
 */
export function registerServiceWorker(): void {
  const container = navigator.serviceWorker as ServiceWorkerContainer | undefined;
  const { connection } = navigator as { connection?: { saveData?: boolean } };
  if (!container || connection?.saveData) return;
  const start = () => whenIdle(() => void register(container).catch(() => undefined));
  if (document.readyState === 'complete') start();
  else window.addEventListener('load', start, { once: true });
}
