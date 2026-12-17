import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { InstallHint } from '../../../src/components/settings/InstallHint';
import { watchInstallPrompt } from '../../../src/pwa/install';
import { registerServiceWorker } from '../../../src/pwa/register';

const HOUR = 3_600_000;

function fakeContainer(controller: object | null = null) {
  const reg = { update: vi.fn(() => Promise.resolve()), active: { postMessage: vi.fn() } };
  const sw = { controller, register: vi.fn((..._: unknown[]) => Promise.resolve<typeof reg | undefined>(reg)), ready: Promise.resolve(reg) };
  return { reg, sw };
}
const nav = (props: Record<string, unknown>) => {
  for (const [k, value] of Object.entries(props)) Object.defineProperty(navigator, k, { value, configurable: true });
};
const standalone = (matches: boolean) => vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('standalone') && matches }));

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('requestIdleCallback', (fn: () => void) => fn());
  standalone(false);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  for (const k of ['serviceWorker', 'connection', 'userAgent']) delete (navigator as unknown as Record<string, unknown>)[k];
});

describe('registerServiceWorker', () => {
  it('registra com a base no escopo e sem cache do sw.js', async () => {
    const { sw } = fakeContainer();
    nav({ serviceWorker: sw });
    registerServiceWorker();
    await vi.advanceTimersByTimeAsync(0);
    expect(sw.register).toHaveBeenCalledWith('/shut-up-and-play/sw.js', { scope: '/shut-up-and-play/', updateViaCache: 'none' });
  });

  it('espera a página carregar', async () => {
    const { sw } = fakeContainer();
    nav({ serviceWorker: sw });
    const state = vi.spyOn(document, 'readyState', 'get').mockReturnValue('interactive');
    registerServiceWorker();
    await vi.advanceTimersByTimeAsync(0);
    expect(sw.register).not.toHaveBeenCalled();
    window.dispatchEvent(new Event('load'));
    await vi.advanceTimersByTimeAsync(0);
    expect(sw.register).toHaveBeenCalledOnce();
    state.mockRestore();
  });

  it('não registra com economia de dados, nem quebra sem suporte', async () => {
    const { sw } = fakeContainer();
    nav({ serviceWorker: sw, connection: { saveData: true } });
    registerServiceWorker();
    await vi.advanceTimersByTimeAsync(0);
    expect(sw.register).not.toHaveBeenCalled();
    nav({ serviceWorker: undefined, connection: undefined });
    expect(() => registerServiceWorker()).not.toThrow();
  });

  it('registro recusado ou bloqueado não vira erro', async () => {
    const { sw } = fakeContainer();
    nav({ serviceWorker: sw });
    sw.register.mockRejectedValueOnce(new Error('não'));
    registerServiceWorker();
    await vi.advanceTimersByTimeAsync(0);
    sw.register.mockResolvedValueOnce(undefined);
    registerServiceWorker();
    await vi.advanceTimersByTimeAsync(0);
  });

  it('pede para guardar a página só se ela abriu sem service worker', async () => {
    for (const [controller, times] of [[null, 1], [{}, 0]] as const) {
      const { sw, reg } = fakeContainer(controller);
      nav({ serviceWorker: sw });
      registerServiceWorker();
      await vi.advanceTimersByTimeAsync(0);
      expect(reg.active.postMessage.mock.calls).toEqual(times ? [['sup:save-page']] : []);
    }
  });

  it('ao voltar para a aba, procura versão nova no máximo uma vez por hora', async () => {
    const { sw, reg } = fakeContainer();
    nav({ serviceWorker: sw });
    registerServiceWorker();
    await vi.advanceTimersByTimeAsync(0);
    const back = () => document.dispatchEvent(new Event('visibilitychange'));
    back();
    expect(reg.update).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(HOUR + 1);
    back();
    back();
    expect(reg.update).toHaveBeenCalledOnce();
  });
});

describe('convite de instalação', () => {
  watchInstallPrompt();
  const offer = (outcome = 'accepted') => {
    const e = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
      prompt: vi.fn(() => Promise.resolve()),
      userChoice: Promise.resolve({ outcome }),
    });
    act(() => void window.dispatchEvent(e));
    return e;
  };
  const button = () => screen.queryByRole('button', { name: 'Instalar no aparelho' });

  it('nada quando o navegador não oferece', () => {
    const { container } = render(<InstallHint />);
    expect(container.innerHTML).toBe('');
  });

  it('botão só quando o navegador oferece, sem o aviso automático; some depois de usado', async () => {
    render(<InstallHint />);
    const e = offer();
    expect(e.defaultPrevented).toBe(true);
    expect(e.prompt).not.toHaveBeenCalled();
    await act(async () => void fireEvent.click(button()!));
    expect(e.prompt).toHaveBeenCalledOnce();
    expect(button()).toBeNull();
  });

  it('a oferta que chega antes do painel também vale; instalar pelo menu do navegador tira o botão', () => {
    offer();
    render(<InstallHint />);
    expect(button()).not.toBeNull();
    act(() => void window.dispatchEvent(new Event('appinstalled')));
    expect(button()).toBeNull();
  });

  it('iPhone: uma linha de texto, que some no app instalado', () => {
    nav({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)' });
    const { container, unmount } = render(<InstallHint />);
    expect(container.textContent).toContain('Compartilhar → Adicionar à Tela de Início');
    expect(button()).toBeNull();
    unmount();
    standalone(true);
    expect(render(<InstallHint />).container.innerHTML).toBe('');
  });
});
