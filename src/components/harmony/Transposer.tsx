import { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  TUNINGS,
  capoSuggestions,
  chordSymbol,
  getTuning,
  parseChordLine,
  toPitchClass,
  tokenSymbol,
  transposeTokens,
  uniformOffset,
  type TuningId,
} from '../../theory';
import { $settings, type Settings } from '../../stores/settings';
import { updateSettings } from '../settings/actions';
import { useSettings } from '../settings/useSettings';
import { ChordPopover } from '../chord/ChordPopover';
import styles from './Transposer.module.css';

const DEFAULT_TEXT = 'G D Em C';
const MAX_SHIFT = 11;
const UNRECOGNIZED = 'não reconhecido';

const SPELLINGS: { id: Settings['accidentals']; label: string }[] = [
  { id: 'auto', label: 'Automática' },
  { id: 'sharp', label: '♯' },
  { id: 'flat', label: '♭' },
];

/** Só tons com afinação uniforme entram no guia: o capotraste sobe todas as cordas por igual. */
const UNIFORM_TUNINGS = TUNINGS.filter((t) => uniformOffset(t) !== null);

/** "sobe 1 tom", "sobe ½ tom", "desce 2 tons e ½": 1 tom = 2 semitons. */
export function describeShift(semitones: number): string {
  if (semitones === 0) return 'no tom original';
  const abs = Math.abs(semitones);
  const whole = Math.floor(abs / 2);
  const half = abs % 2 === 1;
  const amount =
    whole === 0 ? '½ tom' : `${whole} ${whole === 1 ? 'tom' : 'tons'}${half ? ' e ½' : ''}`;
  return `${semitones > 0 ? 'sobe' : 'desce'} ${amount}`;
}

function parseShift(raw: string | null): number {
  if (raw === null || !/^-?\d+$/.test(raw)) return 0;
  const n = Number(raw);
  return n >= -MAX_SHIFT && n <= MAX_SHIFT ? n : 0;
}

function readUrl(): { text: string; semitones: number } {
  const p = new URLSearchParams(location.search);
  return { text: p.get('acordes') ?? DEFAULT_TEXT, semitones: parseShift(p.get('semitons')) };
}

export function Transposer() {
  const settings = useSettings();
  const [initial] = useState(readUrl);
  const [text, setText] = useState(initial.text);
  const [semitones, setSemitones] = useState(initial.semitones);
  const [copyStatus, setCopyStatus] = useState<'copied' | 'failed' | null>(null);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [shiftDraft, setShiftDraft] = useState<string | null>(null);
  const [guideTuning, setGuideTuning] = useState<TuningId>(() => {
    const cur = getTuning($settings.get().tuning);
    return cur && uniformOffset(cur) !== null ? cur.id : 'padrao';
  });
  const ids = { text: useId(), shift: useId(), tuning: useId() };

  // URL sempre na forma canônica (também reescreve um `semitons` inválido).
  useEffect(() => {
    history.replaceState(
      history.state,
      '',
      `${location.pathname}?acordes=${encodeURIComponent(text)}&semitons=${semitones}${location.hash}`,
    );
  }, [text, semitones]);

  // Texto inteiro de uma vez: as quebras de linha ficam como separadores e a grafia automática
  // usa o mesmo tom em todas as linhas.
  const tokens = useMemo(
    () => transposeTokens(parseChordLine(text), semitones, settings.accidentals),
    [text, semitones, settings.accidentals],
  );
  const transposedText = tokens.map(tokenSymbol).join('');

  const tuningOptions = useMemo(() => {
    const cur = getTuning(settings.tuning);
    return cur && uniformOffset(cur) !== null
      ? [cur, ...UNIFORM_TUNINGS.filter((t) => t.id !== cur.id)]
      : UNIFORM_TUNINGS;
  }, [settings.tuning]);
  const currentIsUniform = (() => {
    const cur = getTuning(settings.tuning);
    return !!cur && uniformOffset(cur) !== null;
  })();

  const options = useMemo(() => {
    const seen = new Set<string>();
    const chords = tokens.flatMap((t) => {
      if (t.kind !== 'chord') return [];
      const key = `${toPitchClass(t.root)}-${t.quality}`;
      if (seen.has(key)) return [];
      seen.add(key);
      return [{ root: t.root, quality: t.quality }];
    });
    if (chords.length === 0) return [];
    const offset = uniformOffset(getTuning(guideTuning)!) ?? 0;
    return capoSuggestions(chords, { tuningOffset: offset });
  }, [tokens, guideTuning]);
  const best = options[0];
  const total = options[0] ? options[0].shapes.length : 0;

  useEffect(() => () => clearTimeout(copyTimer.current), []);

  const hasUnknown = tokens.some((t) => t.kind !== 'chord' && !/^(\s+|\|)$/.test(t.original));

  function shiftBy(d: number) {
    setShiftDraft(null);
    setSemitones((s) => Math.min(MAX_SHIFT, Math.max(-MAX_SHIFT, s + d)));
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(transposedText);
      setCopyStatus('copied');
    } catch {
      setCopyStatus('failed');
    }
    clearTimeout(copyTimer.current);
    copyTimer.current = setTimeout(() => setCopyStatus(null), 2000);
  }

  return (
    <div className={styles.tool}>
      <div className={styles.field}>
        <label htmlFor={ids.text} className={styles.label}>
          Cole os acordes da música
        </label>
        <textarea
          id={ids.text}
          className={styles.textarea}
          rows={4}
          value={text}
          spellCheck={false}
          onChange={(e) => setText(e.target.value)}
        />
      </div>

      <div className={styles.row}>
        <div className={styles.field}>
          <label htmlFor={ids.shift} className={styles.label}>
            Semitons
          </label>
          <div className={styles.group}>
            <button type="button" className={styles.button} onClick={() => shiftBy(-1)}>
              −½ tom
            </button>
            <input
              id={ids.shift}
              className={styles.number}
              type="number"
              inputMode="numeric"
              min={-MAX_SHIFT}
              max={MAX_SHIFT}
              step={1}
              value={shiftDraft ?? semitones}
              onChange={(e) => {
                const raw = e.target.value;
                setShiftDraft(raw);
                if (/^-?\d+$/.test(raw)) {
                  const n = Number(raw);
                  if (n >= -MAX_SHIFT && n <= MAX_SHIFT) setSemitones(n);
                }
              }}
              onBlur={() => setShiftDraft(null)}
            />
            <button type="button" className={styles.button} onClick={() => shiftBy(1)}>
              +½ tom
            </button>
          </div>
          <p className={styles.hint} aria-live="polite">
            {describeShift(semitones)}
          </p>
        </div>

        <div className={styles.field} role="group" aria-label="Grafia dos acidentes">
          <span className={styles.label}>Grafia</span>
          <div className={styles.group}>
            {SPELLINGS.map((s) => (
              <button
                key={s.id}
                type="button"
                className={styles.button}
                aria-pressed={settings.accidentals === s.id}
                onClick={() => updateSettings({ accidentals: s.id })}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <section className={styles.field} aria-labelledby="transposto">
        <h3 id="transposto" className={styles.heading}>
          Resultado
        </h3>
        <div className={styles.result} data-testid="resultado">
          {tokens.map((t, i) => {
            if (t.kind === 'chord') {
              return (
                <ChordPopover key={i} symbol={chordSymbol(t.root, t.quality)} label={tokenSymbol(t)} />
              );
            }
            const plain = /^(\s+|\|)$/.test(t.original);
            return plain ? (
              <span key={i}>{t.original}</span>
            ) : (
              <span key={i} className={styles.unknown} title={UNRECOGNIZED}>
                {t.original}
              </span>
            );
          })}
        </div>
        {hasUnknown && <p className={styles.hint}>Sublinhado pontilhado = {UNRECOGNIZED}.</p>}
        <div className={styles.group}>
          <button type="button" className={styles.button} onClick={copy}>
            Copiar
          </button>
          <span className={styles.hint} role="status">
            {copyStatus === 'copied' ? 'Copiado' : copyStatus === 'failed' ? 'Não deu para copiar' : ''}
          </span>
        </div>
      </section>

      <section className={styles.field} aria-labelledby="capo">
        <h3 id="capo" className={styles.heading}>
          Guia de capotraste
        </h3>
        <div className={styles.field}>
          <label htmlFor={ids.tuning} className={styles.label}>
            Em qual afinação está a sua guitarra?
          </label>
          <select
            id={ids.tuning}
            className={styles.select}
            value={guideTuning}
            onChange={(e) => setGuideTuning(e.target.value as TuningId)}
          >
            {tuningOptions.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
          {!currentIsUniform && guideTuning === 'padrao' && (
            <p className={styles.hint}>
              Drop e afinações abertas mudam cordas diferentes, então o guia usa a afinação padrão.
            </p>
          )}
        </div>

        {best ? (
          <>
            <p className={styles.summary}>
              {best.capo === 0 ? 'Sem capotraste' : `Capotraste na casa ${best.capo}`}
            </p>
            <div
              className={styles.tableScroll}
              role="region"
              tabIndex={0}
              aria-label="Tabela de capotraste, role para o lado se não couber"
            >
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th scope="col">Capotraste (casa)</th>
                    <th scope="col">Formas que você toca</th>
                    <th scope="col">Formas fáceis</th>
                  </tr>
                </thead>
                <tbody>
                  {options.map((o) => (
                    <tr key={o.capo}>
                      <td>{o.capo}</td>
                      <td className="chord-name">{o.shapes.join(' ')}</td>
                      <td>
                        {o.easy} de {total}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <p className={styles.hint}>Cole acordes acima para ver onde colocar o capotraste.</p>
        )}
      </section>
    </div>
  );
}
