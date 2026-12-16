import { useLayoutEffect, useState } from 'react';
import { DEFAULT_CIRCLE, circleSearch, readCircleParams } from '../../lib/circleParams';
import { parseBars, writeProgressionState } from '../../lib/progressionState';
import { scalePath, scaleTitle } from '../../lib/scaleRoutes';
import { url } from '../../lib/url';
import { replaceSearch } from '../../lib/urlState';
import {
  ROOTS,
  alternateTonic,
  chordNamePt,
  chordSymbol,
  circlePosition,
  diatonicChords,
  formatDegree,
  keyNamePt,
  keySignature,
  nextAngle,
  notePt,
  relativeKey,
  toPitchClass,
  type KeyRef,
  type Mode,
} from '../../theory';
import { HarmonicField } from '../harmony/HarmonicField';
import { CircleOfFifths, accidentalCountPt } from './CircleOfFifths';
import styles from './circle.module.css';

const BPM = 80;

/** Progressões para o montador; `why` liga cada uma ao desenho do ciclo. */
const PROGRESSIONS: Record<Mode, { bars: string; why: string }[]> = {
  maior: [
    { bars: 'I-IV-V-I', why: 'A tônica e os dois vizinhos dela no anel de fora.' },
    { bars: 'I-V-vi-IV', why: 'Os mesmos três, mais a relativa menor.' },
    {
      bars: 'ii7-V7-I7M-I7M',
      why: 'Do ii ao I, cada raiz fica uma quinta abaixo da anterior: é o ciclo no sentido anti-horário.',
    },
  ],
  menor: [
    { bars: 'i-iv-v-i', why: 'A tônica e os dois vizinhos dela no anel de dentro.' },
    {
      bars: 'i-VI-III-VII',
      why: 'A tônica e os três acordes maiores ao lado dela: VI, III e VII andam no sentido horário.',
    },
    { bars: 'i-VII-VI-VII', why: 'Os dois acordes maiores ao lado da relativa, com a tônica.' },
  ],
};

/** "3 sustenidos: Fá♯, Dó♯ e Sol♯" ou "Nenhum sustenido nem bemol". */
function signatureText(key: KeyRef): string {
  const notes = keySignature(key).map(notePt);
  if (notes.length === 0) return 'Nenhum sustenido nem bemol';
  const list = notes.length === 1 ? notes[0] : `${notes.slice(0, -1).join(', ')} e ${notes.at(-1)}`;
  return `${accidentalCountPt(key)}: ${list}`;
}

const keyLabel = ({ tonic, mode }: KeyRef) => chordNamePt(tonic, mode);

/** Ciclo das quintas e o painel do tom escolhido; estado em `?tom=…&modo=…`. */
export function CircleTool() {
  const [{ key, angle, animate }, setState] = useState({ key: DEFAULT_CIRCLE, angle: 0, animate: false });

  // a URL manda (antes da pintura, sem girar); parâmetro inválido cai no padrão e some da URL
  useLayoutEffect(() => {
    const r = readCircleParams(window.location.search);
    setState({ key: r.key, angle: nextAngle(0, circlePosition(r.key)), animate: false });
    if (r.canonicalSearch !== null) replaceSearch(r.canonicalSearch);
  }, []);

  function select(next: KeyRef) {
    setState((s) => ({ key: next, angle: nextAngle(s.angle, circlePosition(next)), animate: true }));
    replaceSearch(circleSearch(next, window.location.search));
  }

  const { tonic, mode } = key;
  const relative = relativeKey(key);
  const alternate = alternateTonic(tonic, mode);
  const diminished = diatonicChords(tonic, mode, 'triades').find((c) => c.quality === 'dim')!;
  // a página de escala só existe na grafia de ROOTS
  const scaleRoot = ROOTS.find((r) => toPitchClass(r.note) === toPitchClass(tonic))!;

  return (
    <div className={styles.tool}>
      <CircleOfFifths selected={key} angle={angle} animate={animate} onSelect={select} />

      <div className={styles.panel}>
        <p className={styles.keyName} role="status" data-testid="tom">
          {keyNamePt(tonic, mode)}
        </p>

        <div className={styles.group}>
          <p className={styles.title}>Armadura</p>
          <p>{signatureText(key)}</p>
        </div>

        <div className={styles.group}>
          <p className={styles.title}>Relativa</p>
          <p>{`A relativa ${relative.mode} é ${keyLabel(relative)}: as mesmas notas, com outra tônica.`}</p>
          <div className={styles.buttons}>
            <button type="button" className={styles.button} onClick={() => select(relative)}>
              {`Ir para ${keyLabel(relative)}`}
            </button>
            {alternate && (
              <button
                type="button"
                className={styles.button}
                onClick={() => select({ tonic: alternate, mode })}
              >
                {`Escrever como ${keyLabel({ tonic: alternate, mode })}`}
              </button>
            )}
          </div>
        </div>

        <div className={styles.group}>
          <h3>Acordes deste tom</h3>
          <HarmonicField tonic={tonic} mode={mode} kind="triades" />
          <p>
            {`Seis desses acordes ficam lado a lado no ciclo. O ${formatDegree(diminished.token)} (${chordSymbol(diminished.root, diminished.quality)}) fica de fora: acorde diminuto não dá nome a um tom.`}
          </p>
        </div>

        <div className={styles.group}>
          <h3>Monte uma progressão</h3>
          <ul className={styles.progressions} role="list">
            {PROGRESSIONS[mode].map(({ bars, why }) => (
              <li key={bars}>
                <a
                  className={styles.link}
                  href={
                    url('/campo-harmonico/') +
                    writeProgressionState({ tonic, mode, bars: parseBars(bars), bpm: BPM })
                  }
                >
                  {bars.split('-').map(formatDegree).join(' – ')}
                </a>
                <p className={styles.why}>{why}</p>
              </li>
            ))}
          </ul>
        </div>

        <a className={styles.link} href={scalePath(scaleRoot.slug, mode)}>
          {`Ver a escala de ${scaleTitle(scaleRoot.note, mode)}`}
        </a>
      </div>
    </div>
  );
}
