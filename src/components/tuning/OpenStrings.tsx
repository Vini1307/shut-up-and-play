import { useStore } from '@nanostores/react';
import { useEffect, useRef, useState } from 'react';
import { playStrum, preloadSamples } from '../../audio/engine';
import { dismissIosNotice, shouldShowIosNotice } from '../../audio/iosNotice';
import { OPEN_STRINGS_AUDIO_FAILED_MESSAGE } from '../../audio/messages';
import { useIdleAudioPreload } from '../../audio/useIdleAudioPreload';
import { $settings } from '../../stores/settings';
import { getTuning, midiToNote, notePt, noteSymbol, type TuningId } from '../../theory';
import styles from './OpenStrings.module.css';

export interface OpenStringsProps {
  tuningId: TuningId;
}

/** Corda 1 (mais aguda) até a última, com a nota de cada uma e um botão para ouvir. */
export function OpenStrings({ tuningId }: OpenStringsProps) {
  const { leftHanded } = useStore($settings);
  const tuning = getTuning(tuningId) ?? getTuning('padrao')!;
  const count = tuning.strings.length;
  const [audioFailed, setAudioFailed] = useState(false);
  const [iosNotice, setIosNotice] = useState(false);
  const mounted = useRef(true);

  // só no cliente: o servidor não sabe se é iPhone
  useEffect(() => setIosNotice(shouldShowIosNotice()), []);
  useIdleAudioPreload();
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  async function play(stringIndex: number) {
    const midi = tuning.strings[stringIndex]!;
    const result = await playStrum([{ midi, stringIndex, offsetMs: 0 }]);
    if (mounted.current) setAudioFailed(!result.ok);
  }

  // stringIndex 0 = mais grave; a corda número n é strings[count - n]
  const rows = Array.from({ length: count }, (_, i) => {
    const n = i + 1;
    const stringIndex = count - n;
    const note = midiToNote(tuning.strings[stringIndex]!, tuning.spelling).note;
    return { n, stringIndex, pt: notePt(note), symbol: noteSymbol(note) };
  });

  return (
    <div className={styles.wrap}>
      <ol
        className={styles.list}
        data-lefty={leftHanded ? 'true' : undefined}
        onPointerDown={() => void preloadSamples()}
        onFocus={() => void preloadSamples()}
      >
        {rows.map((r) => (
          <li key={r.n} className={styles.item}>
            <span className={styles.number}>Corda {r.n}</span>
            <span className={styles.note}>
              {r.pt} <span className={styles.symbol}>({r.symbol})</span>
            </span>
            <button
              type="button"
              className={styles.button}
              aria-label={`Ouvir corda ${r.n}`}
              onClick={() => void play(r.stringIndex)}
            >
              <span aria-hidden="true">▶</span> Ouvir
            </button>
          </li>
        ))}
      </ol>

      <div role="status" className={styles.status}>
        {audioFailed && OPEN_STRINGS_AUDIO_FAILED_MESSAGE}
      </div>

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
    </div>
  );
}
