import { useLayoutEffect, useMemo, useState } from 'react';
import {
  BLUES_SHUFFLE_HREF,
  DEFAULT_BLUES,
  bluesBars,
  bluesBuilderHref,
  bluesSearch,
  bluesView,
  readBluesParams,
  type BluesChords,
  type BluesEnding,
  type BluesOptions,
} from '../../lib/bluesForm';
import { replaceSearch } from '../../lib/urlState';
import { ROOTS, formatDegree, notePt } from '../../theory';
import { ChordPopover } from '../chord/ChordPopover';
import styles from './BluesForm.module.css';

const CHORDS: { id: BluesChords; label: string }[] = [
  { id: 'setima', label: 'Com sétima' },
  { id: 'power', label: 'Power chords' },
  { id: 'menor', label: 'Blues menor' },
];

const ENDINGS: { id: BluesEnding; label: string }[] = [
  { id: 'turnaround', label: 'Com turnaround' },
  { id: 'resolve', label: 'Resolve na tônica' },
];

/** Frase curta que acompanha as opções escolhidas. */
export function bluesSentence(o: BluesOptions): string {
  const parts: string[] = [];
  if (o.chords === 'menor') {
    parts.push('Blues menor: i7 e iv7 menores, e o VI7–V7 nos compassos 9 e 10.');
  } else if (o.chords === 'power') {
    parts.push('Power chords: só a tônica e a quinta, sem a terça e sem a sétima. Os graus são os mesmos do blues de sétima.');
  } else {
    parts.push('Blues de 12 compassos: o I7, o IV7 e o V7 se revezam, um acorde por compasso.');
  }
  if (o.quick) {
    // os graus da própria forma: IV7/I7, IV5/I5 ou, no menor, iv7/i7
    const bars = bluesBars(o);
    const iv = formatDegree(bars[1]![0]);
    const i = formatDegree(bars[0]![0]);
    parts.push(`Quick change: o ${iv} aparece já no compasso 2 e volta para o ${i} no 3.`);
  }
  parts.push(
    o.ending === 'resolve'
      ? 'Final resolvido: o compasso 12 fica na tônica, para a última volta.'
      : 'Turnaround: o compasso 12 termina no V e leva de volta ao começo.',
  );
  return parts.join(' ');
}

/** Forma do blues de 12 compassos: tom, tipo de acorde, quick change e final; estado em `?tom=…`. */
export function BluesForm() {
  const [options, setOptions] = useState<BluesOptions>(DEFAULT_BLUES);

  // a URL manda (antes da pintura); parâmetro inválido cai no padrão e some da URL
  useLayoutEffect(() => {
    const r = readBluesParams(window.location.search);
    setOptions(r.options);
    if (r.canonicalSearch !== null) replaceSearch(r.canonicalSearch);
  }, []);

  function change(patch: Partial<BluesOptions>) {
    const next = { ...options, ...patch };
    setOptions(next);
    replaceSearch(bluesSearch(next));
  }

  const view = useMemo(() => bluesView(options), [options]);
  const builderHref = bluesBuilderHref(options);

  return (
    <div className={styles.form}>
      <div className={styles.group}>
        <p className={styles.title}>Tom</p>
        <div className={styles.roots} role="group" aria-label="Tom">
          {ROOTS.map((r) => (
            <button
              key={r.slug}
              type="button"
              className={styles.pickButton}
              aria-pressed={r.slug === options.tonic}
              onClick={() => change({ tonic: r.slug })}
            >
              {notePt(r.note)}
            </button>
          ))}
        </div>
      </div>

      <div className={styles.group}>
        <p className={styles.title}>Acordes</p>
        <div className={styles.options} role="group" aria-label="Acordes">
          {CHORDS.map((c) => (
            <button
              key={c.id}
              type="button"
              className={styles.pickButton}
              aria-pressed={options.chords === c.id}
              onClick={() => change({ chords: c.id })}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      <div className={styles.group}>
        <p className={styles.title}>Variações</p>
        <div className={styles.options} role="group" aria-label="Variações">
          <button
            type="button"
            className={styles.pickButton}
            aria-pressed={options.quick}
            onClick={() => change({ quick: !options.quick })}
          >
            Quick change
          </button>
          {ENDINGS.map((e) => (
            <button
              key={e.id}
              type="button"
              className={styles.pickButton}
              aria-pressed={options.ending === e.id}
              onClick={() => change({ ending: e.id })}
            >
              {e.label}
            </button>
          ))}
        </div>
      </div>

      <ol className={styles.grid} role="list" aria-label="Os 12 compassos">
        {view.map((bar) => (
          <li key={bar.index} className={styles.cell}>
            <span className={styles.bar}>Compasso {bar.index + 1}</span>
            <span className={styles.degree}>{bar.degreeLabel}</span>
            <span className={styles.chip}>
              <ChordPopover symbol={bar.symbol} />
            </span>
          </li>
        ))}
      </ol>
      {options.ending === 'turnaround' && (
        <p className={styles.caption}>Compassos 11–12: turnaround, volta para o começo.</p>
      )}

      <p className={styles.sentence}>{bluesSentence(options)}</p>

      <div className={styles.links}>
        <a className={styles.link} href={builderHref}>
          Tocar em loop no montador
        </a>
        <a className={styles.link} href={BLUES_SHUFFLE_HREF}>
          Treinar o shuffle no metrônomo
        </a>
      </div>
    </div>
  );
}
