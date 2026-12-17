import type { ThemeId } from '../../stores/settings';
import { applyTheme, isMotionReduced } from './actions';

type ViewTransitionDoc = Document & {
  startViewTransition?: (update: () => void) => {
    ready: Promise<void>;
    finished: Promise<void>;
  };
};

const IRIS_MS = 560;

/**
 * Troca o tema com uma íris que se abre em `point` quando o navegador suporta e o movimento não
 * está reduzido; senão troca na hora. Devolve o fim da íris (nunca rejeita), ou null sem íris:
 * quem chama trava o próprio controle enquanto espera.
 */
export function switchTheme(id: ThemeId, { x, y }: { x: number; y: number }, apply = () => applyTheme(id)): Promise<void> | null {
  const doc = document as ViewTransitionDoc;
  if (typeof doc.startViewTransition !== 'function' || isMotionReduced()) {
    apply();
    return null;
  }
  const t = doc.startViewTransition(apply);
  t.ready
    .then(() => {
      const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
      document.documentElement.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        {
          duration: IRIS_MS,
          easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
          pseudoElement: '::view-transition-new(root)',
        },
      );
    })
    .catch(() => {
      /* transição pulada: o tema já foi aplicado no callback */
    });
  return t.finished.then(
    () => undefined,
    () => undefined,
  );
}
