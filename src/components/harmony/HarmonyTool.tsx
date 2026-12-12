import { useEffect, useState } from 'react';
import {
  readProgressionState,
  writeProgressionState,
  type ProgressionState,
} from '../../lib/progressionState';
import { parseNote, type Mode, type SpelledNote } from '../../theory';
import { HarmonicField } from './HarmonicField';
import { KeyPicker } from './KeyPicker';
import styles from './harmony.module.css';

/** Estado sem parâmetros na URL: a progressão pronta `pop-i-v-vi-iv` em Dó maior, 80 BPM. */
const FALLBACK: ProgressionState = {
  tonic: parseNote('C')!,
  mode: 'maior',
  bars: [['I'], ['V'], ['vi'], ['IV']],
  bpm: 80,
};

type Kind = 'triades' | 'tetrades';
const KINDS: { id: Kind; label: string }[] = [
  { id: 'triades', label: 'Tríades' },
  { id: 'tetrades', label: 'Tétrades' },
];

export function HarmonyTool() {
  const [state, setState] = useState<ProgressionState>(FALLBACK);
  const [kind, setKind] = useState<Kind>('triades');

  // Estado inicial a partir da URL (só no cliente) e, se ela precisava de ajuste, forma canônica.
  useEffect(() => {
    const { state: initial, canonicalSearch } = readProgressionState(location.search, FALLBACK);
    setState(initial);
    if (canonicalSearch !== null) {
      history.replaceState(history.state, '', `${location.pathname}${canonicalSearch}${location.hash}`);
    }
  }, []);

  function commit(next: ProgressionState) {
    setState(next);
    history.replaceState(history.state, '', `${location.pathname}${writeProgressionState(next)}${location.hash}`);
  }

  function changeKey(tonic: SpelledNote, mode: Mode) {
    commit({ ...state, tonic, mode });
  }

  return (
    <div className={styles.tool}>
      <KeyPicker tonic={state.tonic} mode={state.mode} onChange={changeKey} />
      <div className={styles.group} role="group" aria-label="Tipo de acorde">
        {KINDS.map((k) => (
          <button
            key={k.id}
            type="button"
            className={styles.keyButton}
            aria-pressed={k.id === kind}
            onClick={() => setKind(k.id)}
          >
            {k.label}
          </button>
        ))}
      </div>
      <HarmonicField tonic={state.tonic} mode={state.mode} kind={kind} />
    </div>
  );
}
