/**
 * Convite de instalação do navegador (`beforeinstallprompt`). Ele chega cedo, antes de a ilha dos
 * Ajustes existir: o script de toda página o segura aqui. Segurar também evita o aviso automático
 * do Chrome no Android.
 */

/** Só existe no Chrome e parentes; o TypeScript não o conhece. */
interface InstallPromptEvent extends Event {
  prompt(): Promise<unknown>;
}

let offer: InstallPromptEvent | null = null;
const listeners = new Set<() => void>();

function set(next: InstallPromptEvent | null): void {
  offer = next;
  listeners.forEach((fn) => fn());
}

export function watchInstallPrompt(): void {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    set(e as InstallPromptEvent);
  });
  window.addEventListener('appinstalled', () => set(null));
}

/** Para `useSyncExternalStore`. */
export const installOffer = {
  subscribe(fn: () => void): () => void {
    listeners.add(fn);
    return () => void listeners.delete(fn);
  },
  get: (): boolean => offer !== null,
  getServer: (): boolean => false,
};

/** Abre o convite do navegador, uma vez: o mesmo evento não serve para outra. */
export function install(): void {
  const e = offer;
  set(null);
  void e?.prompt().catch(() => undefined);
}

/** Se a página já abriu como aplicativo (tela cheia, pelo ícone). */
export function isInstalled(): boolean {
  try {
    return window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
  } catch {
    return false;
  }
}
