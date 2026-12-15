import { useEffect, useId, useLayoutEffect, useState } from 'react';
import { dismissIosNotice, shouldShowIosNotice } from '../../audio/iosNotice';
import { chordPath } from '../../lib/chordRoutes';
import {
  DEFAULT_EAR,
  DEFAULT_ITEMS,
  EAR_PRESETS,
  earItemIds,
  earSearch,
  readEarParams,
  type EarMode,
  type EarOptions,
  type EarSound,
} from '../../lib/earTraining';
import { intervalPath } from '../../lib/intervalRoutes';
import { replaceSearch } from '../../lib/urlState';
import { buildEarQuiz, earOptionLabel } from '../../quiz/ear';
import type { ChordQualityId, IntervalId } from '../../theory';
import { QuizRunner, type RoundResult } from '../quiz/QuizRunner';
import styles from './EarTrainer.module.css';

const QUESTIONS = 10;
const MIN_ITEMS = 2;

const MODES: { id: EarMode; label: string }[] = [
  { id: 'intervalos', label: 'Intervalos' },
  { id: 'acordes', label: 'Acordes' },
];

const SOUNDS: { id: EarSound; label: string }[] = [
  { id: 'subindo', label: 'Subindo' },
  { id: 'descendo', label: 'Descendo' },
  { id: 'juntas', label: 'Juntas' },
];

/** Página do site que explica o item. */
const itemPath = (mode: EarMode, id: string) =>
  mode === 'acordes' ? chordPath('la', id as ChordQualityId) : intervalPath(id as IntervalId);

/** Itens errados, cada um uma vez, do mais errado para o menos. */
function Review({ mode, wrong }: { mode: EarMode; wrong: RoundResult['wrong'] }) {
  if (wrong.length === 0) return null;
  const counts = new Map<string, number>();
  for (const { question } of wrong) counts.set(question.answer, (counts.get(question.answer) ?? 0) + 1);
  return (
    <div className={styles.group}>
      <p className={styles.title}>Para treinar mais:</p>
      <ul className={styles.review}>
        {[...counts]
          .sort((a, b) => b[1] - a[1])
          .map(([id, n]) => (
            <li key={id}>
              <a className={styles.link} href={itemPath(mode, id)}>
                {earOptionLabel(mode, id)}
              </a>{' '}
              <span>(errou {n === 1 ? '1 vez' : `${n} vezes`})</span>
            </li>
          ))}
      </ul>
    </div>
  );
}

/** Treino de ouvido livre: escolha do que treinar (estado na URL) e rodadas de 10. Não grava nada. */
export function EarTrainer() {
  const [options, setOptions] = useState<EarOptions>(DEFAULT_EAR);
  const [iosNotice, setIosNotice] = useState(false);
  const hintId = useId();

  // a URL manda (antes da pintura); parâmetro inválido cai no padrão e some da URL
  useLayoutEffect(() => {
    const r = readEarParams(window.location.search);
    setOptions(r.options);
    if (r.canonicalSearch !== null) replaceSearch(r.canonicalSearch);
  }, []);

  // só no cliente: o servidor não sabe se é iPhone
  useEffect(() => setIosNotice(shouldShowIosNotice()), []);

  function change(patch: Partial<EarOptions>) {
    const next = { ...options, ...patch };
    setOptions(next);
    replaceSearch(earSearch(next));
  }

  function changeMode(mode: EarMode) {
    if (mode === options.mode) return;
    change({ mode, items: [...DEFAULT_ITEMS[mode]], sound: DEFAULT_EAR.sound });
  }

  const { mode, items, sound } = options;
  const ids = earItemIds(mode);
  const atMinimum = items.length <= MIN_ITEMS;

  function toggle(id: string) {
    const on = items.includes(id);
    if (on && atMinimum) return;
    // na ordem canônica, a mesma da URL e dos conjuntos
    change({ items: ids.filter((x) => (x === id ? !on : items.includes(x))) });
  }

  return (
    <div className={styles.trainer}>
      <div className={styles.group}>
        <p className={styles.title}>O que treinar</p>
        <div className={styles.options} role="group" aria-label="O que treinar">
          {MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              className={styles.pickButton}
              aria-pressed={mode === m.id}
              onClick={() => changeMode(m.id)}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      <div className={styles.group}>
        <p className={styles.title}>Conjuntos</p>
        <div className={styles.options} role="group" aria-label="Conjuntos">
          {EAR_PRESETS[mode].map((p) => (
            <button
              key={p.id}
              type="button"
              className={styles.pickButton}
              aria-pressed={p.items.join() === items.join()}
              onClick={() => change({ items: [...p.items] })}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <details className={styles.details}>
        <summary className={styles.summary}>Escolher um por um</summary>
        <div className={styles.options} role="group" aria-label="Escolher um por um">
          {ids.map((id) => {
            const on = items.includes(id);
            const locked = on && atMinimum;
            return (
              <button
                key={id}
                type="button"
                className={styles.pickButton}
                aria-pressed={on}
                aria-disabled={locked || undefined}
                aria-describedby={locked ? hintId : undefined}
                onClick={() => toggle(id)}
              >
                {earOptionLabel(mode, id)}
              </button>
            );
          })}
        </div>
        {atMinimum && (
          <p id={hintId} className={styles.hint}>
            Escolha pelo menos 2.
          </p>
        )}
      </details>

      {mode === 'intervalos' && (
        <div className={styles.group}>
          <p className={styles.title}>Como tocar</p>
          <div className={styles.options} role="group" aria-label="Como tocar">
            {SOUNDS.map((s) => (
              <button
                key={s.id}
                type="button"
                className={styles.pickButton}
                aria-pressed={sound === s.id}
                onClick={() => change({ sound: s.id })}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {iosNotice && (
        <div className={styles.notice}>
          <p>No iPhone, desligue o modo silencioso para ouvir.</p>
          <button
            type="button"
            className={styles.textButton}
            onClick={() => {
              dismissIosNotice();
              setIosNotice(false);
            }}
          >
            Entendi
          </button>
        </div>
      )}

      {/* a chave muda com a seleção: a rodada em andamento é descartada, com o som pendente dela */}
      <QuizRunner
        key={earSearch(options)}
        build={(rng) => buildEarQuiz(options, QUESTIONS, rng)}
        preloadAudio
        renderResult={(r) => <Review mode={mode} wrong={r.wrong} />}
      />
    </div>
  );
}
