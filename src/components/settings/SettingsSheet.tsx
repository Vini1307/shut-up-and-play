import { useId, useRef, type ReactNode } from 'react';
import type { Settings } from '../../stores/settings';
import { url } from '../../lib/url';
import { updateSettings } from './actions';
import { InstallHint } from './InstallHint';
import { useSettings } from './useSettings';
import styles from './SettingsSheet.module.css';
import { ThemeSwitcher } from './ThemeSwitcher';

export const LEFTY_HINT = 'espelha os diagramas; notas e nomes não mudam';

/** Interruptor de canhoto (checkbox nativo com papel de switch). */
export function LeftyToggle() {
  const { leftHanded } = useSettings();
  const hint = useId();
  return (
    <label className={styles.switchRow}>
      <span className={styles.switchText}>
        <span className={styles.switchLabel}>Canhoto</span>
        <span id={hint} className={styles.hint}>
          {LEFTY_HINT}
        </span>
      </span>
      <input
        type="checkbox"
        role="switch"
        className={styles.switch}
        checked={leftHanded}
        aria-describedby={hint}
        onChange={(e) => updateSettings({ leftHanded: e.currentTarget.checked })}
      />
    </label>
  );
}

interface Option<T> {
  value: T;
  label: string;
  /** Prévia visual ao lado do rótulo (decorativa). */
  sample?: ReactNode;
}

function Segmented<T extends string | number>({
  legend,
  options,
  value,
  onChange,
}: {
  legend: string;
  options: Option<T>[];
  value: T;
  onChange: (v: T) => void;
}) {
  const name = useId();
  return (
    <fieldset className={styles.fieldset}>
      <legend className={styles.legend}>{legend}</legend>
      <div className={styles.segmented}>
        {options.map((o) => (
          <label key={String(o.value)} className={styles.segment}>
            <input
              type="radio"
              className={styles.segmentInput}
              name={name}
              value={String(o.value)}
              checked={value === o.value}
              onChange={() => onChange(o.value)}
            />
            <span className={styles.segmentFace}>
              {o.sample ? (
                <span className={styles.sample} aria-hidden="true">
                  {o.sample}
                </span>
              ) : null}
              {o.label}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

const MOTION: Option<Settings['reducedMotion']>[] = [
  { value: 'system', label: 'Seguir o sistema' },
  { value: 'on', label: 'Ligado' },
  { value: 'off', label: 'Desligado' },
];

const FONT: Option<Settings['fontScale']>[] = [
  { value: 1, label: 'Padrão' },
  { value: 1.125, label: 'Maior' },
  { value: 1.25, label: 'Ainda maior' },
].map((o) => ({
  ...o,
  value: o.value as Settings['fontScale'],
  sample: <span style={{ fontSize: `${o.value}em` }}>Aa</span>,
}));

/**
 * Botão "Ajustes" + painel de configurações (<dialog> nativo: foco preso, Esc fecha).
 * Abaixo de 48rem (768 px com a letra padrão) é uma folha que sobe de baixo; acima, um painel centralizado.
 */
export function SettingsSheet() {
  const settings = useSettings();
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useId();

  return (
    <>
      <button type="button" className={styles.trigger} onClick={() => dialog.current?.showModal()}>
        <svg className={styles.triggerIcon} viewBox="0 0 24 24" aria-hidden="true">
          {/* três knobs de volume/tom em fila */}
          <path d="M4 7h10M18 7h2M4 17h2M10 17h10" />
          <circle cx="16" cy="7" r="2.25" />
          <circle cx="8" cy="17" r="2.25" />
        </svg>
        Ajustes
      </button>

      <dialog
        ref={dialog}
        className={styles.sheet}
        aria-labelledby={title}
        // clique no fundo (fora do painel) fecha
        onClick={(e) => {
          if (e.target === e.currentTarget) e.currentTarget.close();
        }}
      >
        <div className={styles.panel}>
          <div className={styles.grip} aria-hidden="true" />
          <header className={styles.head}>
            <h2 id={title} className={styles.title}>
              Ajustes
            </h2>
            <button
              type="button"
              className={styles.close}
              onClick={() => dialog.current?.close()}
            >
              Fechar
            </button>
          </header>

          <div className={styles.body}>
            <ThemeSwitcher />
            <LeftyToggle />
            <Segmented
              legend="Reduzir animações"
              options={MOTION}
              value={settings.reducedMotion}
              onChange={(reducedMotion) => updateSettings({ reducedMotion })}
            />
            <Segmented
              legend="Tamanho da fonte"
              options={FONT}
              value={settings.fontScale}
              onChange={(fontScale) => updateSettings({ fontScale })}
            />
            <a className={styles.link} href={url('/trilha/#progresso')}>
              Salvar ou restaurar o progresso
            </a>
            <InstallHint />
          </div>
        </div>
      </dialog>
    </>
  );
}
