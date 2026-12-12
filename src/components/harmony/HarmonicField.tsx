import {
  chordNamePt,
  chordSymbol,
  diatonicChords,
  formatDegree,
  type HarmonicFunction,
  type Mode,
  type SpelledNote,
} from '../../theory';
import { ChordPopover } from '../chord/ChordPopover';
import styles from './harmony.module.css';

export interface HarmonicFieldProps {
  tonic: SpelledNote;
  mode: Mode;
  kind: 'triades' | 'tetrades';
  /** Com `onPick`, cada coluna ganha um botão "Adicionar" que devolve o grau (ex.: "IV7M"). */
  onPick?: (token: string) => void;
  /** Verbo do rótulo do botão (padrão "Adicionar"; o montador usa "Trocar por" ao editar). */
  pickVerb?: string;
  pickDisabled?: boolean;
}

const FN_CLASS: Record<HarmonicFunction, string> = {
  T: styles.fnT!,
  SD: styles.fnSd!,
  D: styles.fnD!,
};

export function HarmonicField({
  tonic,
  mode,
  kind,
  onPick,
  pickVerb = 'Adicionar',
  pickDisabled = false,
}: HarmonicFieldProps) {
  const chords = diatonicChords(tonic, mode, kind);
  return (
    <div className={styles.field}>
      <ol className={styles.columns}>
        {chords.map((c) => {
          const degree = formatDegree(c.token);
          return (
            <li key={c.step} className={styles.column}>
              <span className={styles.degree} data-role="degree">
                {degree}
              </span>
              <ChordPopover symbol={chordSymbol(c.root, c.quality)} />
              <span className={`${styles.fn} ${FN_CLASS[c.fn]}`} data-role="fn">
                {c.fn}
              </span>
              <span className={styles.chordName}>{chordNamePt(c.root, c.quality)}</span>
              {onPick && (
                <button
                  type="button"
                  className={styles.addButton}
                  aria-label={`${pickVerb} ${degree}`}
                  disabled={pickDisabled}
                  onClick={() => onPick(c.token)}
                >
                  +
                </button>
              )}
            </li>
          );
        })}
      </ol>
      <p className={styles.legend}>
        <span className={FN_CLASS.T}>T = tônica (repouso)</span>
        {', '}
        <span className={FN_CLASS.SD}>SD = subdominante (afasta)</span>
        {', '}
        <span className={FN_CLASS.D}>D = dominante (pede a volta)</span>
      </p>
    </div>
  );
}
