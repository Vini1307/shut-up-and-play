import { useEffect, useMemo, useState } from 'react';
import {
  DEFAULT_PROGRESSION_ID,
  presetToState,
  readProgressionState,
  writeProgressionState,
  type ProgressionPreset,
  type ProgressionState,
} from '../../lib/progressionState';
import { keyNamePt, type Mode, type SpelledNote } from '../../theory';
import { KeyPicker } from './KeyPicker';
import { MaestroPanel } from './MaestroPanel';
import { ProgressionBuilder } from './ProgressionBuilder';
import styles from './harmony.module.css';

export type HarmonyPreset = ProgressionPreset;

export interface HarmonyToolProps {
  /** Progressões prontas da coleção `progressions`, na ordem da página. */
  presets: HarmonyPreset[];
}

type Kind = 'triades' | 'tetrades';
const KINDS: { id: Kind; label: string }[] = [
  { id: 'triades', label: 'Tríades' },
  { id: 'tetrades', label: 'Tétrades' },
];

/** Estado sem parâmetros na URL: a progressão pronta padrão no seu tom. */
function fallbackState(presets: HarmonyPreset[]): ProgressionState {
  const preset = presets.find((p) => p.id === DEFAULT_PROGRESSION_ID) ?? presets[0];
  if (!preset) throw new Error('HarmonyTool precisa de pelo menos uma progressão pronta');
  return presetToState(preset);
}

export function HarmonyTool({ presets }: HarmonyToolProps) {
  const fallback = useMemo(() => fallbackState(presets), [presets]);
  const [state, setState] = useState<ProgressionState>(fallback);
  const [kind, setKind] = useState<Kind>('triades');
  // o loop do montador e o Modo Maestro não tocam juntos: ligar um para o outro
  const [maestroOn, setMaestroOn] = useState(false);

  // Estado inicial a partir da URL (só no cliente) e, se ela precisava de ajuste, forma canônica.
  useEffect(() => {
    const { state: initial, canonicalSearch } = readProgressionState(location.search, fallback);
    setState(initial);
    if (canonicalSearch !== null) {
      history.replaceState(history.state, '', `${location.pathname}${canonicalSearch}${location.hash}`);
    }
  }, [fallback]);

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
      <p className={styles.keyName} role="status" data-testid="tom">
        {keyNamePt(state.tonic, state.mode)}
      </p>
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
      <ProgressionBuilder
        state={state}
        kind={kind}
        presets={presets}
        onChange={commit}
        maestroOn={maestroOn}
        onPlay={() => setMaestroOn(false)}
      />
      <MaestroPanel state={state} kind={kind} on={maestroOn} onChange={setMaestroOn} />
    </div>
  );
}
