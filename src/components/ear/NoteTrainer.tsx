import { memo, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import {
  DEFAULT_NOTE_TRAINER,
  NOTE_SECONDS,
  noteTrainerSearch,
  readNoteTrainerParams,
  type NoteTrainerOptions,
} from '../../lib/noteTrainerParams';
import { url } from '../../lib/url';
import { replaceSearch } from '../../lib/urlState';
import { FAR_CENTS, buildDeck, createNoteMatcher, type NoteSet } from '../../quiz/noteTrainer';
import { makeRng } from '../../quiz/rng';
import { $settings } from '../../stores/settings';
import { getTuning, notePt, noteSymbol, spellPitchClass, type PitchClass, type Tuning } from '../../theory';
import { Fretboard, type FretboardMarker } from '../fretboard/Fretboard';
import { isMotionReduced } from '../settings/actions';
import { useSettings } from '../settings/useSettings';
import { MIC_MESSAGES } from '../tuner/micMessages';
import { useMicPitch } from '../tuner/useMicPitch';
import ear from './EarTrainer.module.css';
import styles from './NoteTrainer.module.css';

const NOTES_PER_ROUND = 10;
const HIT_MS = 800;
const LATE_MS = 1500;
const TIMER_TICK_MS = 100;
/** Acertos a mais de `FAR_CENTS` na rodada até sugerir o afinador. */
const FAR_HITS = 3;
const MAX_FRET = 12;

const SETS: { id: NoteSet; label: string }[] = [
  { id: 'naturais', label: 'Naturais' },
  { id: 'todas', label: 'Com ♯ e ♭' },
];

const FALLBACK_TUNING = getTuning('padrao') as Tuning;

/**
 * `esperando`: o microfone ainda não ligou; `tocando`: vale acerto e o relógio corre;
 * `certo`/`tarde`: pausa depois da nota; `parado`: o microfone caiu no meio; `fim`: placar.
 */
type Phase = 'esperando' | 'tocando' | 'certo' | 'tarde' | 'parado' | 'fim';

interface Round {
  deck: PitchClass[];
  seconds: number;
  index: number;
  phase: Phase;
  /** Muda a cada vez que uma nota aparece: reinicia o relógio e a queda. */
  take: number;
  /** Última nota errada ouvida nesta nota. */
  heard: PitchClass | null;
  boardOpen: boolean;
  /** O braço foi aberto durante esta nota. */
  helped: boolean;
  hits: number;
  helpedHits: number;
  farHits: number;
  missed: PitchClass[];
}

/** Símbolo e nome por extenso; nas pretas, as duas grafias. */
function noteLabel(pc: PitchClass): { symbol: string; name: string } {
  const sharp = spellPitchClass(pc, 'sharp');
  if (sharp.alt === 0) return { symbol: noteSymbol(sharp), name: notePt(sharp) };
  const flat = spellPitchClass(pc, 'flat');
  return {
    symbol: `${noteSymbol(sharp)}/${noteSymbol(flat)}`,
    name: `${notePt({ ...sharp, alt: 0 })} sustenido ou ${notePt({ ...flat, alt: 0 })} bemol`,
  };
}

/** Todas as posições da nota, da corda solta à casa 12. */
function notePositions(tuning: Tuning, pc: PitchClass): FretboardMarker[] {
  const label = noteSymbol(spellPitchClass(pc, tuning.spelling));
  return tuning.strings.flatMap((open, string) => {
    const first = (((pc - open) % 12) + 12) % 12;
    return (first === 0 ? [0, MAX_FRET] : [first]).map((fret) => ({ string, fret, label }));
  });
}

/** Memorizado: o treinador renderiza a cada quadro do microfone, e o braço só muda com a nota. */
const NoteBoard = memo(function NoteBoard({
  pc,
  tuning,
  leftHanded,
}: {
  pc: PitchClass;
  tuning: Tuning;
  leftHanded: boolean;
}) {
  return (
    <div className={styles.board}>
      <Fretboard
        tuning={tuning}
        orientation="vertical"
        frets={{ from: 1, to: MAX_FRET }}
        markers={notePositions(tuning, pc)}
        leftHanded={leftHanded}
        fretMarkers
        ariaLabel={`${noteLabel(pc).name} no braço até a casa ${MAX_FRET}, afinação ${tuning.name}`}
      />
    </div>
  );
});

/** O elemento está inteiro na tela e nada o cobre (no celular, a barra fixa de baixo). */
function isUncovered(el: HTMLElement): boolean {
  const r = el.getBoundingClientRect();
  const x = r.left + r.width / 2;
  return [r.top + 1, r.bottom - 1].every((y) => el.contains(document.elementFromPoint?.(x, y) ?? null));
}

/** Treinador de notas: a nota aparece, a pessoa toca e o microfone confere. Nunca toca som nem grava nada. */
export function NoteTrainer() {
  const { tuning: tuningId, leftHanded } = useSettings();
  const tuning = getTuning(tuningId) ?? FALLBACK_TUNING;
  const [options, setOptions] = useState<NoteTrainerOptions>(DEFAULT_NOTE_TRAINER);
  const [round, setRound] = useState<Round | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(0);
  /**
   * Cópia síncrona da rodada: leituras do microfone, relógio e cliques podem chegar antes de o
   * React renderizar, e cada nota só pode ser resolvida uma vez.
   */
  const live = useRef<Round | null>(null);
  const matcher = useRef<ReturnType<typeof createNoteMatcher> | null>(null);
  const deadline = useRef(0);
  const pause = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const stageRef = useRef<HTMLDivElement>(null);
  const headRef = useRef<HTMLDivElement>(null);
  const actionsRef = useRef<HTMLDivElement>(null);
  const counterRef = useRef<HTMLParagraphElement>(null);
  const startRef = useRef<HTMLButtonElement>(null);
  const resumeRef = useRef<HTMLButtonElement>(null);

  const { state, start, stop } = useMicPitch({ onReading });

  // a URL manda (antes da pintura); parâmetro inválido cai no padrão e some da URL
  useLayoutEffect(() => {
    const r = readNoteTrainerParams(window.location.search);
    setOptions(r.options);
    if (r.canonicalSearch !== null) replaceSearch(r.canonicalSearch);
  }, []);

  useEffect(() => () => clearTimeout(pause.current), []);

  function commit(next: Round | null) {
    live.current = next;
    setRound(next);
  }

  /** Liga o microfone, direto do clique. Um matcher novo por sessão: nada da anterior segue soando. */
  function listen() {
    matcher.current = createNoteMatcher($settings.get().a4);
    void start();
  }

  function startRound() {
    if (state === 'pedindo') return;
    commit({
      deck: buildDeck(options.set, NOTES_PER_ROUND, makeRng(Date.now())),
      seconds: options.seconds,
      index: 0,
      phase: 'esperando',
      take: 0,
      heard: null,
      boardOpen: false,
      helped: false,
      hits: 0,
      helpedHits: 0,
      farHits: 0,
      missed: [],
    });
    listen();
  }

  function discard() {
    clearTimeout(pause.current);
    commit(null);
    stop();
  }

  /** Mostra a nota atual de `r`, com o prazo cheio. */
  function present(r: Round) {
    matcher.current?.setTarget(r.deck[r.index]!);
    deadline.current = performance.now() + r.seconds * 1000;
    setSecondsLeft(r.seconds);
    commit({ ...r, phase: 'tocando', take: r.take + 1, heard: null });
  }

  /** `r` na nota seguinte, ou `null` se aquela era a última. */
  function following(r: Round): Round | null {
    if (r.index + 1 >= r.deck.length) return null;
    return { ...r, index: r.index + 1, heard: null, boardOpen: false, helped: false };
  }

  function finish(r: Round) {
    commit({ ...r, phase: 'fim' });
    stop();
  }

  function advance() {
    const r = live.current;
    if (!r) return;
    const next = following(r);
    if (next) present(next);
    else finish(r);
  }

  /** Resolve a nota atual, uma vez só: quem chega depois encontra outra fase. */
  function settle(how: { cents: number } | 'tarde' | 'pulou') {
    const r = live.current;
    if (r?.phase !== 'tocando') return;
    const pc = r.deck[r.index]!;
    if (typeof how === 'object') {
      commit({
        ...r,
        phase: 'certo',
        hits: r.hits + 1,
        helpedHits: r.helpedHits + (r.helped ? 1 : 0),
        farHits: r.farHits + (Math.abs(how.cents) > FAR_CENTS ? 1 : 0),
      });
      pause.current = setTimeout(advance, HIT_MS);
      return;
    }
    const missed = r.missed.includes(pc) ? r.missed : [...r.missed, pc];
    commit({ ...r, phase: 'tarde', missed });
    if (how === 'pulou') advance();
    else pause.current = setTimeout(advance, LATE_MS);
  }

  function onReading(freq: number | null, now: number) {
    // fora da vez (pausas) a leitura não pontua, mas o matcher precisa saber se a corda ainda soa
    const out = matcher.current?.push(freq, now);
    const r = live.current;
    if (!out?.heard || r?.phase !== 'tocando') return;
    if (out.matched) settle({ cents: out.heard.cents });
    else if (out.heard.pc !== r.heard) commit({ ...r, heard: out.heard.pc });
  }

  function toggleBoard() {
    const r = live.current;
    if (!r) return;
    commit({ ...r, boardOpen: !r.boardOpen, helped: true });
  }

  function change(patch: Partial<NoteTrainerOptions>) {
    const next = { ...options, ...patch };
    const search = noteTrainerSearch(next);
    if (search === noteTrainerSearch(options)) return;
    discard();
    setOptions(next);
    replaceSearch(search);
  }

  const phase = round?.phase ?? null;

  // o estado do microfone manda: ligou, a nota aparece; caiu, o relógio para
  useEffect(() => {
    const r = live.current;
    if (!r) return;
    if (state === 'ouvindo') {
      if (r.phase === 'esperando' || r.phase === 'parado') present(r);
      return;
    }
    if (r.phase === 'tocando') commit({ ...r, phase: 'parado' });
    else if (r.phase === 'certo' || r.phase === 'tarde') {
      // esta nota já foi resolvida: "Continuar" segue da próxima
      clearTimeout(pause.current);
      const next = following(r);
      if (next) commit({ ...next, phase: 'parado' });
      else finish(r);
    }
  }, [state, phase]);

  // relógio: o prazo é um instante fixo, o intervalo só confere
  const ticking = phase === 'tocando' && round!.seconds > 0;
  const take = round?.take;
  useEffect(() => {
    if (!ticking) return;
    const id = setInterval(() => {
      const left = Math.max(0, deadline.current - performance.now());
      setSecondsLeft(Math.ceil(left / 1000));
      if (left === 0) settle('tarde');
    }, TIMER_TICK_MS);
    return () => clearInterval(id);
  }, [ticking, take]);

  // foco: cada tela troca os botões, então ele vai para o começo da nova (as notas seguintes não mexem nele)
  const active = phase === 'tocando' || phase === 'certo' || phase === 'tarde';
  const screen = active ? 'rodada' : phase === 'parado' || phase === 'fim' ? phase : null;
  // a pessoa está com a guitarra na mão: a nota, o resultado e os botões têm de caber na tela sem
  // ela rolar. Só rola se algo ficou de fora; a suavidade vem do CSS (movimento reduzido: na hora)
  useEffect(() => {
    const parts = [headRef.current, actionsRef.current];
    if (!active || parts.every((el) => !el || isUncovered(el))) return;
    stageRef.current?.scrollIntoView?.({ block: 'start' });
  }, [active, take]);

  const stopClicked = useRef(false);
  useEffect(() => {
    if (screen === 'rodada') counterRef.current?.focus({ preventScroll: true });
    else if (screen === 'parado') resumeRef.current?.focus();
    else if (screen === 'fim' || stopClicked.current) startRef.current?.focus();
    stopClicked.current = false;
  }, [screen]);

  const errorMessage = MIC_MESSAGES[state];
  const asking = state === 'pedindo';
  const inRound = round !== null && (active || phase === 'parado');
  const note = round && noteLabel(round.deck[round.index]!);
  const falls = inRound && round.seconds > 0 && !isMotionReduced();

  const privacy = (
    <p className={styles.privacy}>O som do microfone é analisado no seu aparelho e não sai dele.</p>
  );
  const alert = errorMessage && (
    <p role="alert" className={ear.notice}>
      {errorMessage}
    </p>
  );
  const stopButton = (
    <button
      type="button"
      className={styles.secondary}
      onClick={() => {
        stopClicked.current = true;
        discard();
      }}
    >
      Parar
    </button>
  );

  return (
    <div className={ear.trainer}>
      <div className={ear.group}>
        <p className={ear.title}>Notas</p>
        <div className={ear.options} role="group" aria-label="Notas">
          {SETS.map((s) => (
            <button
              key={s.id}
              type="button"
              className={ear.pickButton}
              aria-pressed={options.set === s.id}
              onClick={() => change({ set: s.id })}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      <div className={ear.group}>
        <p className={ear.title}>Tempo por nota</p>
        <div className={ear.options} role="group" aria-label="Tempo por nota">
          {NOTE_SECONDS.map((s) => (
            <button
              key={s}
              type="button"
              className={ear.pickButton}
              aria-pressed={options.seconds === s}
              onClick={() => change({ seconds: s })}
            >
              {s === 0 ? 'Sem tempo' : `${s} s`}
            </button>
          ))}
        </div>
      </div>

      <div ref={stageRef} className={styles.stage}>
        {inRound && note && (
          <>
            <div ref={headRef} className={styles.head}>
              <p ref={counterRef} tabIndex={-1} className={styles.counter}>
                {`Nota ${round.index + 1} de ${round.deck.length}`}
              </p>
              {active && round.seconds > 0 && (
                <p className={styles.timer} role="timer">
                  {`Tempo: ${secondsLeft} s`}
                </p>
              )}
            </div>
            {falls ? (
              <div
                key={round.take}
                className={styles.track}
                data-track={active ? (phase === 'tocando' ? 'playing' : 'settled') : 'stopped'}
                style={{ '--fall': `${round.seconds}s` } as CSSProperties}
              >
                <div className={styles.faller}>
                  <p className={styles.symbol}>{note.symbol}</p>
                </div>
              </div>
            ) : (
              <p className={styles.symbol}>{note.symbol}</p>
            )}
            <p className={styles.name}>{note.name}</p>
          </>
        )}

        {/* região viva sempre montada: só o texto muda. O segundo a segundo fica fora dela. */}
        <div role="status" className={inRound ? styles.status : undefined}>
          {round && note && (
            <>
              {phase === 'tocando' && (
                <span className="visually-hidden">
                  {`Nota ${round.index + 1} de ${round.deck.length}: ${note.name}`}
                </span>
              )}
              {phase === 'certo' && <p className={styles.verdict}>Certo! ✓</p>}
              {phase === 'tarde' && <p className={styles.verdict}>{`Era ${note.name}`}</p>}
              {phase === 'parado' && <p className={styles.verdict}>Microfone parado.</p>}
              {phase === 'fim' && (
                <p className={styles.score}>{`Você acertou ${round.hits} de ${round.deck.length}`}</p>
              )}
            </>
          )}
        </div>

        {active && (
          <>
            <p className={styles.heard}>
              {phase === 'tocando' && round!.heard !== null && `Você tocou ${noteLabel(round!.heard).name}`}
            </p>
            <div ref={actionsRef} className={styles.actions}>
              <button
                type="button"
                className={styles.secondary}
                aria-expanded={round!.boardOpen}
                onClick={toggleBoard}
              >
                Mostrar no braço
              </button>
              <button
                type="button"
                className={styles.secondary}
                aria-disabled={phase !== 'tocando' || undefined}
                onClick={() => settle('pulou')}
              >
                Pular
              </button>
              {stopButton}
            </div>
            {round!.boardOpen && (
              <NoteBoard pc={round!.deck[round!.index]!} tuning={tuning} leftHanded={leftHanded} />
            )}
          </>
        )}

        {phase === 'parado' && (
          <>
            {alert}
            <div className={styles.actions}>
              <button
                ref={resumeRef}
                type="button"
                className={styles.primary}
                aria-disabled={asking || undefined}
                onClick={() => {
                  if (!asking) listen();
                }}
              >
                Continuar
              </button>
              {stopButton}
            </div>
            {privacy}
          </>
        )}

        {phase === 'fim' && (
          <>
            <p>{`Com ajuda do braço: ${round!.helpedHits}`}</p>
            {round!.missed.length > 0 && (
              <div className={ear.group}>
                <p className={ear.title}>Notas que faltaram:</p>
                <ul className={styles.missed}>
                  {round!.missed.map((pc) => (
                    <li key={pc}>{noteLabel(pc).name}</li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}

        {round && round.farHits >= FAR_HITS && (
          <p className={styles.tuneUp}>
            Sua guitarra parece desafinada.{' '}
            <a className={ear.link} href={url('/afinador/')}>
              Abrir o afinador
            </a>
          </p>
        )}

        {!inRound && (
          <>
            <button
              ref={startRef}
              type="button"
              className={styles.primary}
              aria-disabled={asking || undefined}
              onClick={startRound}
            >
              {errorMessage ? 'Tentar de novo' : phase === 'fim' ? 'Nova rodada' : 'Ativar microfone e começar'}
            </button>
            {privacy}
            {alert}
          </>
        )}
      </div>
    </div>
  );
}
