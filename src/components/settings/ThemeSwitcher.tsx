import { useStore } from '@nanostores/react';
import { useId, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { FINISHES, THEMES } from '../../design/themes';
import { $theme, THEME_IDS, type ThemeId } from '../../stores/settings';
import { applyTheme, isMotionReduced } from './actions';
import styles from './ThemeSwitcher.module.css';

type ViewTransitionDoc = Document & {
  startViewTransition?: (update: () => void) => {
    ready: Promise<void>;
    finished: Promise<void>;
  };
};

const IRIS_MS = 560;

/**
 * Seis acabamentos como amostras de pintura. Troca com View Transition em íris a partir do
 * ponto do clique (ou do centro da amostra, pelo teclado) quando o navegador suporta e o
 * movimento não está reduzido; senão troca na hora. Travado (disabled) durante a íris.
 */
export function ThemeSwitcher({ legend = 'Tema' }: { legend?: string }) {
  const current = useStore($theme);
  const name = useId();
  const [busy, setBusy] = useState(false);
  const point = useRef<{ x: number; y: number } | null>(null);
  const fieldset = useRef<HTMLFieldSetElement>(null);

  function choose(id: ThemeId, input: HTMLInputElement) {
    if (busy || id === current) return;
    const doc = document as ViewTransitionDoc;
    if (typeof doc.startViewTransition !== 'function' || isMotionReduced()) {
      applyTheme(id);
      return;
    }

    const r = input.closest('label')?.getBoundingClientRect() ?? input.getBoundingClientRect();
    const { x, y } = point.current ?? { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    point.current = null;
    const hadFocus = fieldset.current?.contains(document.activeElement) ?? false;

    setBusy(true);
    const t = doc.startViewTransition(() => {
      flushSync(() => applyTheme(id));
    });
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
    const done = () => {
      setBusy(false);
      if (hadFocus) {
        // o disabled tirou o foco do rádio; devolve para o que ficou marcado
        requestAnimationFrame(() =>
          fieldset.current?.querySelector<HTMLInputElement>('input:checked')?.focus(),
        );
      }
    };
    t.finished.then(done, done);
  }

  return (
    <fieldset
      ref={fieldset}
      className={styles.group}
      aria-busy={busy || undefined}
      onPointerDown={(e) => {
        point.current = { x: e.clientX, y: e.clientY };
      }}
      onKeyDown={() => {
        point.current = null;
      }}
    >
      <legend className={styles.legend}>{legend}</legend>
      <div className={styles.grid}>
        {THEME_IDS.map((id) => {
          const t = THEMES[id];
          const f = FINISHES[id];
          return (
            <label key={id} className={styles.option}>
              <input
                type="radio"
                className={styles.input}
                name={name}
                value={id}
                checked={current === id}
                disabled={busy}
                onChange={(e) => choose(id, e.currentTarget)}
              />
              <span
                className={styles.swatch}
                aria-hidden="true"
                style={{
                  backgroundImage: f.grain ? `var(--grain), ${f.gradient}` : f.gradient,
                  backgroundSize: f.grain ? '180px 180px, cover' : 'cover',
                  backgroundColor: t.bg,
                }}
              />
              <span className={styles.text}>
                <span className={styles.name}>{t.label}</span>
                <span className={styles.kind}>{t.kind}</span>
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
